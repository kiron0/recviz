export const EXECUTION_LANGUAGES = [
  "node",
  "python",
  "cpp",
  "java",
  "csharp",
  "go",
  "rust",
] as const

export type ExecutionLanguage = (typeof EXECUTION_LANGUAGES)[number]

export type MonacoEditorLanguage =
  | "javascript"
  | "python"
  | "cpp"
  | "java"
  | "csharp"
  | "go"
  | "rust"

export const LANGUAGE_LABELS: Record<ExecutionLanguage, string> = {
  node: "Node.js",
  python: "Python",
  cpp: "C++",
  java: "Java",
  csharp: "C#",
  go: "Go",
  rust: "Rust",
}

export function getMonacoLanguage(
  language: ExecutionLanguage
): MonacoEditorLanguage {
  switch (language) {
    case "python":
      return "python"
    case "cpp":
      return "cpp"
    case "java":
      return "java"
    case "csharp":
      return "csharp"
    case "go":
      return "go"
    case "rust":
      return "rust"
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
  return (
    language === "cpp" ||
    language === "java" ||
    language === "csharp" ||
    language === "go" ||
    language === "rust"
  )
}
