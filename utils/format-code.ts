const INDENT = "  "

export function formatRecursiveCode(code: string) {
  let normalized = code.replace(/\r\n/g, "\n").trim()

  if (!normalized.includes("\n")) {
    normalized = normalized
      .replace(/\{/g, "{\n")
      .replace(/\}/g, "\n}\n")
      .replace(/;/g, ";\n")
  }

  const lines = normalized.split("\n")
  const formatted: string[] = []
  let indentLevel = 0
  let lastLineBlank = false

  for (const line of lines) {
    const trimmed = line.trim()

    if (!trimmed) {
      if (!lastLineBlank && formatted.length > 0) {
        formatted.push("")
      }
      lastLineBlank = true
      continue
    }

    lastLineBlank = false

    const leadingClosers = trimmed.match(/^}+/)?.[0].length ?? 0
    const currentIndent = Math.max(indentLevel - leadingClosers, 0)
    formatted.push(`${INDENT.repeat(currentIndent)}${trimmed}`)

    const openCount = (trimmed.match(/\{/g) ?? []).length
    const closeCount = (trimmed.match(/\}/g) ?? []).length
    indentLevel = Math.max(
      currentIndent + openCount - Math.max(closeCount - leadingClosers, 0),
      0
    )
  }

  return formatted.join("\n").trim()
}
