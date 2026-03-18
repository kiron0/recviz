import { Config } from "@/config"
import type { ExecutionLanguage } from "@/utils/languages"
import { supportsGlobalVariables } from "@/utils/languages"
import {
  extractFunctionName as extractSourceFunctionName,
  validateCode as validateSourceCode,
} from "@/utils/source-inspection"

export type ExecutionEvent = {
  type: "call" | "return"
  functionName: string
  arguments?: unknown[]
  returnValue?: unknown
  isBaseCase?: boolean
  isMemoized?: boolean
}

export interface GlobalVariableInput {
  name: string
  value: unknown
}

export type ExecutionFailureCode =
  | "invalid_trace"
  | "runtime_error"
  | "step_limit"
  | "syntax_error"
  | "timeout"
  | "unsafe_source"
  | "validation_error"

export interface ExecutionDiagnostic {
  code: ExecutionFailureCode
  title: string
  message: string
  suggestions: string[]
  details?: string
}

interface ExecutionSuccessResult {
  success: true
  trace: ExecutionEvent[]
  result: unknown
  executionTime: number
  diagnostic?: undefined
}

interface ExecutionFailureResult {
  success: false
  trace: ExecutionEvent[]
  result: undefined
  error: string
  executionTime: number
  diagnostic: ExecutionDiagnostic
}

export type ExecutionResult = ExecutionSuccessResult | ExecutionFailureResult

const JS_IDENTIFIER_PATTERN = /^[A-Za-z_$][A-Za-z0-9_$]*$/
const STANDARD_IDENTIFIER_PATTERN = /^[A-Za-z_][A-Za-z0-9_]*$/
const STRING_LITERAL_PATTERN = /^(["']).*\1$/

const UNSAFE_SOURCE_RULES = [
  {
    pattern:
      /\b(?:window|document|localStorage|sessionStorage|indexedDB|caches|navigator|location|history)\b/,
    message:
      "Browser and storage APIs are not available in the execution sandbox.",
  },
  {
    pattern:
      /\b(?:fetch|XMLHttpRequest|WebSocket|EventSource|Worker|SharedWorker|BroadcastChannel|importScripts)\b/,
    message: "Network and worker APIs are disabled in the execution sandbox.",
  },
  {
    pattern: /\b(?:eval|Function)\b/,
    message: "Dynamic code generation is disabled in the execution sandbox.",
  },
  {
    pattern: /\bimport\s*\(/,
    message: "Dynamic imports are disabled in the execution sandbox.",
  },
  {
    pattern: /\bwhile\s*\(\s*true\s*\)|\bfor\s*\(\s*;\s*;\s*\)/,
    message: "Unbounded loops are disabled in the execution sandbox.",
  },
] as const

const UNSAFE_LITERAL_RULES = [
  {
    pattern:
      /\b(?:function|class|new|this|globalThis|window|document|fetch|XMLHttpRequest|WebSocket|Worker|import|eval|Function|localStorage|sessionStorage|indexedDB|caches|navigator|location|history)\b/,
    message:
      "Only literal values are allowed here. Use numbers, strings, booleans, null, arrays, or plain objects.",
  },
  {
    pattern: /=>/,
    message:
      "Only literal values are allowed here. Remove functions or executable expressions.",
  },
] as const

export const DEFAULT_MAX_STEPS = 177

function findUnsafeSource(source: string, label: string): string | null {
  for (const rule of UNSAFE_SOURCE_RULES) {
    if (rule.pattern.test(source)) {
      return `${label}: ${rule.message}`
    }
  }

  return null
}

function assertSafeLiteral(source: string, label: string) {
  for (const rule of UNSAFE_LITERAL_RULES) {
    if (rule.pattern.test(source)) {
      throw new Error(`${label}: ${rule.message}`)
    }
  }
}

function parseStringLiteral(rawValue: string) {
  if (!STRING_LITERAL_PATTERN.test(rawValue)) {
    return rawValue
  }

  try {
    if (rawValue.startsWith("'")) {
      const jsonReady = `"${rawValue
        .slice(1, -1)
        .replace(/\\/g, "\\\\")
        .replace(/"/g, '\\"')}"`
      return JSON.parse(jsonReady)
    }

    return JSON.parse(rawValue)
  } catch {
    return rawValue.slice(1, -1)
  }
}

function evaluateLiteral(rawValue: string, label: string) {
  assertSafeLiteral(rawValue, label)

  return new Function(`"use strict"; return (${rawValue});`)()
}

function inferDiagnosticCode(message: string): ExecutionFailureCode {
  if (message.includes("Maximum execution steps exceeded")) {
    return "step_limit"
  }
  if (message.includes("Execution timed out")) {
    return "timeout"
  }
  if (message.includes("sandbox") || message.includes("Only literal values")) {
    return "unsafe_source"
  }
  if (message.includes("trace")) {
    return "invalid_trace"
  }
  if (
    message.includes("Code must contain") ||
    message.includes("Could not extract function name") ||
    message.includes("Failed to parse")
  ) {
    return "validation_error"
  }
  if (
    message.includes("Syntax error") ||
    message.includes("Unexpected") ||
    message.includes("missing") ||
    message.includes("Unexpected token")
  ) {
    return "syntax_error"
  }

  return "runtime_error"
}

export function createExecutionDiagnostic(
  error: string | Error,
  fallbackCode?: ExecutionFailureCode
): ExecutionDiagnostic {
  const message = typeof error === "string" ? error : error.message
  const code = fallbackCode ?? inferDiagnosticCode(message)

  switch (code) {
    case "step_limit":
      return {
        code,
        title: "Execution hit the step limit",
        message:
          "The recursion trace exceeded the current safety limit before finishing.",
        suggestions: [
          "Add or verify the base case.",
          "Try a smaller input to confirm the recursive structure.",
          "Enable memoization if the function recomputes overlapping subproblems.",
        ],
        details: message,
      }
    case "timeout":
      return {
        code,
        title: "Execution timed out",
        message:
          "The sandbox stopped the run because it was taking too long to finish safely.",
        suggestions: [
          "Look for an infinite loop or recursion that never reaches a base case.",
          "Reduce the input size and try again.",
          "Keep custom code focused on pure recursive logic instead of heavy side work.",
        ],
        details: message,
      }
    case "unsafe_source":
      return {
        code,
        title: "Unsupported code in sandbox",
        message: `${Config.title} only runs pure recursive logic and literal inputs inside its execution sandbox.`,
        suggestions: [
          "Remove browser, storage, network, or dynamic-eval APIs.",
          "Pass read-only data through the global variables section instead of external state.",
          "Keep custom code deterministic so the visualizer can trace it safely.",
        ],
        details: message,
      }
    case "syntax_error":
      return {
        code,
        title: "Syntax error in function",
        message:
          "The function could not be parsed. Fix the JavaScript syntax before executing.",
        suggestions: [
          "Check parentheses, braces, commas, and missing keywords.",
          "Use the Format action after fixing the function body.",
          "Make sure the code contains a named function declaration.",
        ],
        details: message,
      }
    case "validation_error":
      return {
        code,
        title: "Invalid inputs",
        message: `${Config.title} could not parse the current function or input values into a safe execution state.`,
        suggestions: [
          "Check parameter values and global variable literals.",
          "Use only numbers, strings, arrays, booleans, null, or plain objects for globals.",
          "Make sure the function starts with a named declaration such as function solve(...) { ... }.",
        ],
        details: message,
      }
    case "invalid_trace":
      return {
        code,
        title: "Trace build failed",
        message:
          "The execution finished, but the returned trace was incomplete or malformed.",
        suggestions: [
          "Re-run the function after simplifying the recursive logic.",
          "Check that every recursive path returns a value.",
          "If the issue persists, try a built-in template to confirm the environment is healthy.",
        ],
        details: message,
      }
    case "runtime_error":
    default:
      return {
        code: "runtime_error",
        title: "Execution failed at runtime",
        message:
          "The function threw an error while the sandbox was building the recursion trace.",
        suggestions: [
          "Inspect variable names and return paths inside the function.",
          "Verify that every recursive branch moves toward a base case.",
          "Check global variables and parameters for unsupported shapes or values.",
        ],
        details: message,
      }
  }
}

export function parseArguments(
  rawValues: string[],
  types: Array<"number" | "string" | "array">
): unknown[] {
  try {
    return rawValues.map((rawValue, index) => {
      const type = types[index]
      const trimmed = rawValue.trim()

      if (type === "number") {
        const numericValue = Number(trimmed)
        if (Number.isNaN(numericValue)) {
          throw new Error(`Argument ${index + 1} must be a number`)
        }
        return numericValue
      }

      if (type === "string") {
        return parseStringLiteral(trimmed)
      }

      const parsedValue = evaluateLiteral(trimmed, `Argument ${index + 1}`)
      if (!Array.isArray(parsedValue)) {
        throw new Error(`Argument ${index + 1} must be an array`)
      }

      return parsedValue
    })
  } catch (error) {
    throw new Error(
      `Failed to parse arguments: ${error instanceof Error ? error.message : "Unknown error"}`
    )
  }
}

export function parseGlobalVariables(
  rawValues: Array<{ name: string; value: string }>,
  functionName: string,
  language: ExecutionLanguage = "node"
): GlobalVariableInput[] {
  try {
    if (!supportsGlobalVariables(language)) {
      const hasAnyValues = rawValues.some(
        (row) => row.name.trim() || row.value.trim()
      )

      if (hasAnyValues) {
        throw new Error(
          "Global variables are only supported for Node.js and Python in this version"
        )
      }

      return []
    }

    const identifierPattern =
      language === "node" ? JS_IDENTIFIER_PATTERN : STANDARD_IDENTIFIER_PATTERN
    const seenNames = new Set<string>()

    return rawValues.flatMap((rawValue, index) => {
      const name = rawValue.name.trim()
      const value = rawValue.value.trim()

      if (!name && !value) {
        return []
      }

      if (!name || !value) {
        throw new Error(
          `Global variable ${index + 1} must include both a name and a value`
        )
      }

      if (!identifierPattern.test(name)) {
        throw new Error(
          `Global variable "${name}" is not a valid ${language === "node" ? "JavaScript" : "identifier"}`
        )
      }

      if (name.startsWith("__recviz")) {
        throw new Error(`Global variable "${name}" uses a reserved prefix`)
      }

      if (name === functionName) {
        throw new Error(
          `Global variable "${name}" cannot use the function name`
        )
      }

      if (seenNames.has(name)) {
        throw new Error(`Global variable "${name}" is defined more than once`)
      }
      seenNames.add(name)

      let parsedValue: unknown
      try {
        parsedValue = evaluateLiteral(value, `Global variable "${name}"`)
      } catch (error) {
        throw new Error(
          error instanceof Error
            ? error.message
            : `Global variable "${name}" must be a literal value`
        )
      }

      if (typeof parsedValue === "function" || parsedValue === undefined) {
        throw new Error(`Global variable "${name}" must be a literal value`)
      }

      return [{ name, value: parsedValue }]
    })
  } catch (error) {
    throw new Error(
      `Failed to parse global variables: ${error instanceof Error ? error.message : "Unknown error"}`
    )
  }
}

export function extractFunctionName(
  code: string,
  language: ExecutionLanguage = "node"
): string {
  return extractSourceFunctionName(code, language)
}

export function validateCode(
  code: string,
  language: ExecutionLanguage = "node"
): { valid: boolean; error?: string } {
  if (language === "node" && !code.includes("function")) {
    return { valid: false, error: "Code must contain a function declaration" }
  }

  if (language === "node") {
    const codeIssue = findUnsafeSource(code, "Function code")
    if (codeIssue) {
      return { valid: false, error: codeIssue }
    }
  }

  try {
    return validateSourceCode(code, language)
  } catch (error) {
    return {
      valid: false,
      error: error instanceof Error ? error.message : "Invalid code",
    }
  }
}
