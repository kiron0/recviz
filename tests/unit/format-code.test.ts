import { describe, expect, it } from "vitest"

import { formatRecursiveCode } from "@/lib/format-code"

describe("formatRecursiveCode", () => {
  it("formats one-line recursive code into readable blocks", () => {
    const input =
      "function fact(n){if(n<=1){return 1;}return n*fact(n-1);}"
    const formatted = formatRecursiveCode(input)

    expect(formatted).toContain("function fact(n){")
    expect(formatted).toContain("  if(n<=1){")
    expect(formatted).toContain("    return 1;")
    expect(formatted).toContain("  }")
    expect(formatted).toContain("  return n*fact(n-1);")
    expect(formatted.endsWith("}")).toBe(true)
  })

  it("preserves indentation for already multiline code", () => {
    const input = `
      function fib(n) {
      if (n <= 1) {
      return n
      }
      return fib(n - 1) + fib(n - 2)
      }
    `

    expect(formatRecursiveCode(input)).toBe(
      [
        "function fib(n) {",
        "  if (n <= 1) {",
        "    return n",
        "  }",
        "  return fib(n - 1) + fib(n - 2)",
        "}",
      ].join("\n")
    )
  })

  it("normalizes windows newlines and collapses repeated blank lines", () => {
    const input = "function x() {\r\n\r\n\r\nreturn 1\r\n}\r\n"

    expect(formatRecursiveCode(input)).toBe(
      ["function x() {", "", "  return 1", "}"].join("\n")
    )
  })

  it("never produces negative indentation when lines start with closing braces", () => {
    const input = `
      function x() {
        if (true) {
          return 1
        }
      }
    `

    const formatted = formatRecursiveCode(input)
    const lines = formatted.split("\n")

    expect(lines.at(-1)).toBe("}")
    expect(lines.every((line) => !line.startsWith("      }"))).toBe(true)
  })
})
