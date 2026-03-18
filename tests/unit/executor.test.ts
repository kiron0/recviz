import { describe, expect, it } from "vitest"

import {
  extractFunctionName,
  parseArguments,
  parseGlobalVariables,
  validateCode,
} from "@/utils"

const FACTORIAL_CODE = `function factorial(n) {
  if (n <= 1) return 1
  return n * factorial(n - 1)
}`

describe("parseArguments", () => {
  it("parses number, string, and array arguments", () => {
    expect(
      parseArguments(
        ["42", "'hello'", "[1, 2, 3]"],
        ["number", "string", "array"]
      )
    ).toEqual([42, "hello", [1, 2, 3]])
  })

  it("rejects invalid numbers", () => {
    expect(() => parseArguments(["nope"], ["number"])).toThrow(
      "Failed to parse arguments: Argument 1 must be a number"
    )
  })

  it("rejects non-array array inputs", () => {
    expect(() => parseArguments(["123"], ["array"])).toThrow(
      "Failed to parse arguments: Argument 1 must be an array"
    )
  })
})

describe("parseGlobalVariables", () => {
  it("parses valid globals and skips empty rows", () => {
    const globals = parseGlobalVariables(
      [
        { name: "values", value: "[1, 2, 3]" },
        { name: "label", value: "'fib'" },
        { name: "", value: "" },
      ],
      "solve"
    )

    expect(globals).toEqual([
      { name: "values", value: [1, 2, 3] },
      { name: "label", value: "fib" },
    ])
  })

  it("rejects duplicate global names", () => {
    expect(() =>
      parseGlobalVariables(
        [
          { name: "cache", value: "1" },
          { name: "cache", value: "2" },
        ],
        "solve"
      )
    ).toThrow(
      'Failed to parse global variables: Global variable "cache" is defined more than once'
    )
  })

  it("rejects reserved prefixes and function-name collisions", () => {
    expect(() =>
      parseGlobalVariables([{ name: "__recvizFoo", value: "1" }], "solve")
    ).toThrow(
      'Failed to parse global variables: Global variable "__recvizFoo" uses a reserved prefix'
    )

    expect(() =>
      parseGlobalVariables([{ name: "solve", value: "1" }], "solve")
    ).toThrow(
      'Failed to parse global variables: Global variable "solve" cannot use the function name'
    )
  })

  it("rejects incomplete global definitions", () => {
    expect(() =>
      parseGlobalVariables([{ name: "items", value: "" }], "solve")
    ).toThrow(
      "Failed to parse global variables: Global variable 1 must include both a name and a value"
    )
  })
})

describe("code inspection helpers", () => {
  it("extracts the function name from code", () => {
    expect(extractFunctionName(FACTORIAL_CODE)).toBe("factorial")
  })

  it("rejects code without a function declaration", () => {
    expect(() => extractFunctionName("const x = 1")).toThrow(
      "Could not extract function name from code"
    )
  })

  it("validates well-formed code", () => {
    expect(validateCode(FACTORIAL_CODE)).toEqual({ valid: true })
  })

  it("rejects code without a function declaration", () => {
    expect(validateCode("const x = 1")).toEqual({
      valid: false,
      error: "Code must contain a function declaration",
    })
  })

  it("rejects syntactically invalid functions", () => {
    const validation = validateCode("function broken( {")

    expect(validation.valid).toBe(false)
    expect(validation.error).toBeTruthy()
  })
})
