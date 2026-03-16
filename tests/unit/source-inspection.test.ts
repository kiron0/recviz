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
    const cSignature = extractFunctionSignature(
      "int factorial(int n) { return n; }",
      "c"
    )
    const cppSignature = extractFunctionSignature(
      "std::string echo(std::string value) { return value; }",
      "cpp"
    )
    const javaSignature = extractFunctionSignature(
      "public final class RecursionProgram { public static int solve(int n) { return n; } }",
      "java"
    )

    expect(cSignature.parameters[0]?.type).toBe("number")
    expect(cppSignature.parameters[0]?.type).toBe("string")
    expect(javaSignature.className).toBe("RecursionProgram")
    expect(extractFunctionName("int solve(int n) { return n; }", "c")).toBe(
      "solve"
    )
  })

  it("rejects globals for compiled languages", () => {
    expect(() =>
      parseGlobalVariables([{ name: "memo", value: "[1,2,3]" }], "solve", "c")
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
