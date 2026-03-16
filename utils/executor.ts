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

interface ExecutionPayload {
  code: string
  functionName: string
  args: unknown[]
  globalVariables: GlobalVariableInput[]
  enableMemoization: boolean
  maxSteps: number
}

interface CoreExecutionResult {
  trace: ExecutionEvent[]
  result: unknown
}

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
export const EXECUTION_TIMEOUT_MS = 3000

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

function runInstrumentedExecution(
  payload: ExecutionPayload
): CoreExecutionResult {
  const injectedGlobals = payload.globalVariables
    .map(({ name }, index) => `const ${name} = __globalValues[${index}];`)
    .join("\n")

  const wrappedCode = `
    "use strict";
    const __trace = [];
    let __stepCount = 0;
    const __memoStore = Object.create(null);
    const __globalValues = __globals.map(({ value }) => value);

    return (() => {
      const window = undefined;
      const document = undefined;
      const globalThis = undefined;
      const self = undefined;
      const fetch = undefined;
      const XMLHttpRequest = undefined;
      const WebSocket = undefined;
      const EventSource = undefined;
      const Worker = undefined;
      const SharedWorker = undefined;
      const BroadcastChannel = undefined;
      const importScripts = undefined;
      const localStorage = undefined;
      const sessionStorage = undefined;
      const indexedDB = undefined;
      const caches = undefined;
      const navigator = undefined;
      const location = undefined;
      const history = undefined;
      const postMessage = undefined;
      const Function = undefined;
      const setTimeout = undefined;
      const setInterval = undefined;

      ${injectedGlobals}
      ${payload.code}

      const __recvizOriginalFunc = ${payload.functionName};

      const __recvizInstrumentedFunc = function __instrumented(...args) {
        if (__stepCount >= ${payload.maxSteps}) {
          throw new Error("Maximum execution steps exceeded");
        }

        __stepCount++;

        const memoKey = JSON.stringify(args);
        const isMemoized = ${payload.enableMemoization} &&
          Object.prototype.hasOwnProperty.call(__memoStore, memoKey);

        __trace.push({
          type: "call",
          functionName: "${payload.functionName}",
          arguments: args,
          isMemoized,
        });

        let result;
        try {
          if (isMemoized) {
            result = __memoStore[memoKey];
          } else {
            result = __recvizOriginalFunc.apply(this, args);
            if (${payload.enableMemoization}) {
              __memoStore[memoKey] = result;
            }
          }
        } catch (error) {
          __trace.push({
            type: "return",
            functionName: "${payload.functionName}",
            returnValue: undefined,
          });
          throw error;
        }

        __trace.push({
          type: "return",
          functionName: "${payload.functionName}",
          returnValue: result,
        });

        return result;
      };

      ${payload.functionName} = __recvizInstrumentedFunc;

      return {
        result: __recvizInstrumentedFunc(...__args),
        trace: __trace,
      };
    })();
  `

  const func = new Function("__args", "__globals", wrappedCode)
  return func(payload.args, payload.globalVariables) as CoreExecutionResult
}

function getWorkerSource() {
  return `
    const runInstrumentedExecution = ${runInstrumentedExecution.toString()};

    self.onmessage = (event) => {
      try {
        const result = runInstrumentedExecution(event.data);
        self.postMessage({ ok: true, result });
      } catch (error) {
        self.postMessage({
          ok: false,
          error: error instanceof Error ? error.message : "Execution failed",
        });
      }
    };
  `
}

function canUseWorkerRuntime() {
  return (
    typeof window !== "undefined" &&
    typeof Worker !== "undefined" &&
    typeof Blob !== "undefined" &&
    typeof URL !== "undefined" &&
    typeof URL.createObjectURL === "function"
  )
}

async function executeWithWorker(
  payload: ExecutionPayload,
  timeoutMs: number
): Promise<CoreExecutionResult> {
  const blob = new Blob([getWorkerSource()], {
    type: "application/javascript",
  })
  const workerUrl = URL.createObjectURL(blob)
  const worker = new Worker(workerUrl, { name: "recviz-executor" })

  return await new Promise<CoreExecutionResult>((resolve, reject) => {
    const timer = window.setTimeout(() => {
      worker.terminate()
      URL.revokeObjectURL(workerUrl)
      reject(new Error(`Execution timed out after ${timeoutMs}ms`))
    }, timeoutMs)

    const cleanup = () => {
      window.clearTimeout(timer)
      worker.terminate()
      URL.revokeObjectURL(workerUrl)
    }

    worker.onmessage = (event: MessageEvent) => {
      cleanup()

      if (event.data?.ok) {
        resolve(event.data.result as CoreExecutionResult)
        return
      }

      reject(new Error(event.data?.error ?? "Execution failed"))
    }

    worker.onerror = (event) => {
      cleanup()
      reject(new Error(event.message || "Execution worker failed"))
    }

    worker.postMessage(payload)
  })
}

function assertSafeExecutionSource(payload: ExecutionPayload) {
  const codeIssue = findUnsafeSource(payload.code, "Function code")
  if (codeIssue) {
    throw new Error(codeIssue)
  }

  for (const argument of payload.args) {
    if (typeof argument === "function") {
      throw new Error(
        "Function arguments are not supported in the execution sandbox."
      )
    }
  }

  for (const globalVariable of payload.globalVariables) {
    if (typeof globalVariable.value === "function") {
      throw new Error(
        `Global variable "${globalVariable.name}" must be a literal value.`
      )
    }
  }
}

export async function executeRecursiveFunction(
  code: string,
  functionName: string,
  args: unknown[],
  globalVariables: GlobalVariableInput[] = [],
  enableMemoization: boolean = false,
  maxSteps: number = DEFAULT_MAX_STEPS
): Promise<ExecutionResult> {
  const startTime = performance.now()
  const payload: ExecutionPayload = {
    code,
    functionName,
    args,
    globalVariables,
    enableMemoization,
    maxSteps,
  }

  try {
    assertSafeExecutionSource(payload)

    const execution = canUseWorkerRuntime()
      ? await executeWithWorker(payload, EXECUTION_TIMEOUT_MS)
      : runInstrumentedExecution(payload)

    if (!Array.isArray(execution.trace)) {
      throw new Error("Execution did not produce a valid trace")
    }

    return {
      success: true,
      trace: execution.trace,
      result: execution.result,
      executionTime: performance.now() - startTime,
    }
  } catch (error) {
    const diagnostic = createExecutionDiagnostic(error as Error)

    return {
      success: false,
      trace: [],
      result: undefined,
      error:
        error instanceof Error && error.message
          ? error.message
          : "Unknown execution error",
      executionTime: performance.now() - startTime,
      diagnostic,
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
