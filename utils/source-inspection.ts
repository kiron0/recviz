import type { ExecutionLanguage } from "@/utils/languages"

import type { RecursionTemplateValueType } from "./templates"

export interface ExtractedFunctionParameter {
  name: string
  type: RecursionTemplateValueType
  nativeType?: string
}

export interface ExtractedFunctionSignature {
  functionName: string
  parameters: ExtractedFunctionParameter[]
  className?: string
  returnType?: string
}

const COMPILED_IDENTIFIER = /^[A-Za-z_][A-Za-z0-9_]*$/

function splitParameterList(source: string) {
  return source
    .split(",")
    .map((value) => value.trim())
    .filter(Boolean)
}

function inferCompiledValueType(nativeType: string): RecursionTemplateValueType {
  const normalized = nativeType.replace(/\s+/g, " ").trim().toLowerCase()

  if (
    normalized.includes("char*") ||
    normalized.includes("char *") ||
    normalized.includes("std::string") ||
    normalized === "string" ||
    normalized.includes("&str")
  ) {
    return "string"
  }

  return "number"
}

function parseJavaScriptSignature(code: string): ExtractedFunctionSignature {
  const match = code.match(/function\s+([A-Za-z_$][A-Za-z0-9_$]*)\s*\(([^)]*)\)/)
  if (!match) {
    throw new Error("Could not extract function name from code")
  }

  return {
    functionName: match[1],
    parameters: splitParameterList(match[2]).map((name) => ({
      name,
      type: "number",
    })),
  }
}

function parsePythonSignature(code: string): ExtractedFunctionSignature {
  const match = code.match(/^\s*def\s+([A-Za-z_][A-Za-z0-9_]*)\s*\(([^)]*)\)\s*:/m)
  if (!match) {
    throw new Error("Could not extract function name from code")
  }

  return {
    functionName: match[1],
    parameters: splitParameterList(match[2]).map((rawParam) => ({
      name: rawParam.split("=")[0]!.trim(),
      type: "number",
    })),
  }
}

function parseCompiledParameter(rawValue: string): ExtractedFunctionParameter {
  const cleaned = rawValue.replace(/\s*=\s*.+$/, "").trim()
  const match = cleaned.match(/(.+?)([A-Za-z_][A-Za-z0-9_]*)$/)

  if (!match) {
    throw new Error(`Unsupported parameter declaration "${rawValue}"`)
  }

  const nativeType = match[1]!.trim()
  const name = match[2]!.trim()

  if (!COMPILED_IDENTIFIER.test(name)) {
    throw new Error(`Unsupported parameter declaration "${rawValue}"`)
  }

  return {
    name,
    type: inferCompiledValueType(nativeType),
    nativeType,
  }
}

function parseCStyleSignature(code: string): ExtractedFunctionSignature {
  const match = code.match(
    /^\s*([A-Za-z_][\w\s:*&<>]*?)\s+([A-Za-z_][A-Za-z0-9_]*)\s*\(([^)]*)\)\s*\{/m
  )
  if (!match) {
    throw new Error("Could not extract function name from code")
  }

  return {
    returnType: match[1]!.trim(),
    functionName: match[2]!,
    parameters:
      match[3]!.trim() && match[3]!.trim() !== "void"
        ? splitParameterList(match[3]!).map(parseCompiledParameter)
        : [],
  }
}

function parseGoParameter(rawValue: string): ExtractedFunctionParameter[] {
  const cleaned = rawValue.replace(/\s*=\s*.+$/, "").trim()
  const match = cleaned.match(/^([A-Za-z_][A-Za-z0-9_,\s]*)\s+(.+)$/)

  if (!match) {
    throw new Error(`Unsupported parameter declaration "${rawValue}"`)
  }

  const names = match[1]!
    .split(",")
    .map((name) => name.trim())
    .filter(Boolean)
  const nativeType = match[2]!.trim()

  return names.map((name) => {
    if (!COMPILED_IDENTIFIER.test(name)) {
      throw new Error(`Unsupported parameter declaration "${rawValue}"`)
    }

    return {
      name,
      type: inferCompiledValueType(nativeType),
      nativeType,
    }
  })
}

function parseGoSignature(code: string): ExtractedFunctionSignature {
  const match = code.match(
    /^\s*func\s+([A-Za-z_][A-Za-z0-9_]*)\s*\(([^)]*)\)\s*(?:([A-Za-z_][\w\[\]*]*)|(\([^)]*\)))?\s*\{/m
  )
  if (!match) {
    throw new Error("Could not extract function name from code")
  }

  return {
    functionName: match[1]!,
    returnType: (match[3] ?? match[4] ?? "").trim() || undefined,
    parameters:
      match[2]!.trim() && match[2]!.trim() !== "void"
        ? splitParameterList(match[2]!).flatMap(parseGoParameter)
        : [],
  }
}

function parseRustParameter(rawValue: string): ExtractedFunctionParameter {
  const cleaned = rawValue.replace(/\s*=\s*.+$/, "").trim()
  const match = cleaned.match(/^([A-Za-z_][A-Za-z0-9_]*)\s*:\s*(.+)$/)

  if (!match) {
    throw new Error(`Unsupported parameter declaration "${rawValue}"`)
  }

  return {
    name: match[1]!,
    type: inferCompiledValueType(match[2]!),
    nativeType: match[2]!.trim(),
  }
}

function parseRustSignature(code: string): ExtractedFunctionSignature {
  const match = code.match(
    /^\s*(?:pub\s+)?fn\s+([A-Za-z_][A-Za-z0-9_]*)\s*\(([^)]*)\)\s*(?:->\s*([^{]+))?\s*\{/m
  )
  if (!match) {
    throw new Error("Could not extract function name from code")
  }

  return {
    functionName: match[1]!,
    returnType: match[3]?.trim(),
    parameters:
      match[2]!.trim() && match[2]!.trim() !== "void"
        ? splitParameterList(match[2]!).map(parseRustParameter)
        : [],
  }
}

function parseJavaSignature(code: string): ExtractedFunctionSignature {
  const classMatch = code.match(/\bclass\s+([A-Za-z_][A-Za-z0-9_]*)\b/)
  const methodMatch = code.match(
    /\b(?:public|private|protected)?\s*static\s+([A-Za-z_][\w.<>\[\]]*)\s+([A-Za-z_][A-Za-z0-9_]*)\s*\(([^)]*)\)\s*\{/m
  )

  if (!classMatch || !methodMatch) {
    throw new Error("Could not extract function name from code")
  }

  return {
    className: classMatch[1],
    returnType: methodMatch[1]!.trim(),
    functionName: methodMatch[2]!,
    parameters:
      methodMatch[3]!.trim() && methodMatch[3]!.trim() !== "void"
        ? splitParameterList(methodMatch[3]!).map(parseCompiledParameter)
        : [],
  }
}

function parseCSharpSignature(code: string): ExtractedFunctionSignature {
  const classMatch = code.match(/\bclass\s+([A-Za-z_][A-Za-z0-9_]*)\b/)
  const methodMatch = code.match(
    /\b(?:public|private|protected|internal)?\s*static\s+([A-Za-z_][\w.<>\[\]?]*)\s+([A-Za-z_][A-Za-z0-9_]*)\s*\(([^)]*)\)\s*\{/m
  )

  if (!classMatch || !methodMatch) {
    throw new Error("Could not extract function name from code")
  }

  return {
    className: classMatch[1],
    returnType: methodMatch[1]!.trim(),
    functionName: methodMatch[2]!,
    parameters:
      methodMatch[3]!.trim() && methodMatch[3]!.trim() !== "void"
        ? splitParameterList(methodMatch[3]!).map(parseCompiledParameter)
        : [],
  }
}

export function extractFunctionSignature(
  code: string,
  language: ExecutionLanguage = "node"
): ExtractedFunctionSignature {
  switch (language) {
    case "python":
      return parsePythonSignature(code)
    case "cpp":
      return parseCStyleSignature(code)
    case "java":
      return parseJavaSignature(code)
    case "csharp":
      return parseCSharpSignature(code)
    case "go":
      return parseGoSignature(code)
    case "rust":
      return parseRustSignature(code)
    case "node":
    default:
      return parseJavaScriptSignature(code)
  }
}

export function extractFunctionName(
  code: string,
  language: ExecutionLanguage = "node"
) {
  return extractFunctionSignature(code, language).functionName
}

export function validateCode(
  code: string,
  language: ExecutionLanguage = "node"
): { valid: boolean; error?: string } {
  try {
    extractFunctionSignature(code, language)

    if (language === "node") {
      new Function(code)
    }

    return { valid: true }
  } catch (error) {
    return {
      valid: false,
      error: error instanceof Error ? error.message : "Invalid code",
    }
  }
}
