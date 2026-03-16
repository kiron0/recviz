import { describe, expect, it } from "vitest"

import {
  extractFunctionName,
  extractFunctionSignature,
  parseGlobalVariables,
  validateCode,
} from "@/utils"

describe("language-aware source inspection", () => {
  it("extracts a python function signature", () => {
    const signature = extractFunctionSignature(
      "def fib(n, text='x'):\n    return n",
      "python"
    )

    expect(signature.functionName).toBe("fib")
    expect(signature.parameters.map((parameter) => parameter.name)).toEqual([
      "n",
      "text",
    ])
  })

  it("extracts compiled signatures and inferred scalar types", () => {
    const cppSignature = extractFunctionSignature(
      "std::string echo(std::string value) { return value; }",
      "cpp"
    )
    const javaSignature = extractFunctionSignature(
      "public final class RecursionProgram { public static int solve(int n) { return n; } }",
      "java"
    )
    const csharpSignature = extractFunctionSignature(
      "public static class RecursionProgram { public static string Echo(string value) { return value; } }",
      "csharp"
    )
    const goSignature = extractFunctionSignature(
      "func solve(n int, value string) int { return n }",
      "go"
    )
    const rustSignature = extractFunctionSignature(
      "fn solve(n: i32, value: String) -> i32 { n }",
      "rust"
    )

    expect(cppSignature.parameters[0]?.type).toBe("string")
    expect(javaSignature.className).toBe("RecursionProgram")
    expect(csharpSignature.parameters[0]?.type).toBe("string")
    expect(goSignature.parameters[1]?.type).toBe("string")
    expect(rustSignature.parameters[0]?.type).toBe("number")
    expect(
      extractFunctionName(
        "public static class Demo { public static int Solve(int n) { return n; } }",
        "csharp"
      )
    ).toBe("Solve")
  })

  it("rejects globals for compiled languages", () => {
    expect(() =>
      parseGlobalVariables(
        [{ name: "memo", value: "[1,2,3]" }],
        "solve",
        "csharp"
      )
    ).toThrow(/only supported for Node\.js and Python/i)
  })

  it("validates non-node code shapes without requiring JavaScript syntax", () => {
    expect(validateCode("def solve(n):\n    return n", "python")).toEqual({
      valid: true,
    })
    expect(
      validateCode(
        "public final class Demo { public static int solve(int n) { return n; } }",
        "java"
      )
    ).toEqual({ valid: true })
  })
})
