export const EXECUTION_LANGUAGES = [
  "node",
  "python",
  "c",
  "cpp",
  "java",
] as const

export type ExecutionLanguage = (typeof EXECUTION_LANGUAGES)[number]

export type MonacoEditorLanguage =
  | "javascript"
  | "python"
  | "c"
  | "cpp"
  | "java"

export const LANGUAGE_LABELS: Record<ExecutionLanguage, string> = {
  node: "Node.js",
  python: "Python",
  c: "C",
  cpp: "C++",
  java: "Java",
}

export function getMonacoLanguage(
  language: ExecutionLanguage
): MonacoEditorLanguage {
  switch (language) {
    case "python":
      return "python"
    case "c":
      return "c"
    case "cpp":
      return "cpp"
    case "java":
      return "java"
    case "node":
    default:
      return "javascript"
  }
}

export function supportsGlobalVariables(language: ExecutionLanguage) {
  return language === "node" || language === "python"
}

export function supportsManualParameterTypes(language: ExecutionLanguage) {
  return language === "node" || language === "python"
}

export function supportsArrays(language: ExecutionLanguage) {
  return language === "node" || language === "python"
}

export function isCompiledLanguage(language: ExecutionLanguage) {
  return language === "c" || language === "cpp" || language === "java"
}
