import {
  DEFAULT_MAX_STEPS,
  executeRecursiveFunction,
  extractFunctionName,
  parseArguments,
  parseGlobalVariables,
  validateCode,
} from "@/utils"
import { describe, expect, it } from "vitest"

const FACTORIAL_CODE = `function factorial(n) {
  if (n <= 1) return 1
  return n * factorial(n - 1)
}`

const FIBONACCI_CODE = `function fibonacci(n) {
  if (n <= 1) return n
  return fibonacci(n - 1) + fibonacci(n - 2)
}`

describe("executeRecursiveFunction", () => {
  it("executes recursive code and captures a complete call/return trace", async () => {
    const result = await executeRecursiveFunction(
      FACTORIAL_CODE,
      "factorial",
      [4]
    )

    expect(result.success).toBe(true)
    expect(result.result).toBe(24)
    expect(result.trace).toHaveLength(8)
    expect(result.trace[0]).toMatchObject({
      type: "call",
      functionName: "factorial",
      arguments: [4],
    })
    expect(result.trace.at(-1)).toMatchObject({
      type: "return",
      functionName: "factorial",
      returnValue: 24,
    })
    expect(result.executionTime).toBeGreaterThanOrEqual(0)
  })

  it("injects global variables into the executed function", async () => {
    const code = `function climb(n) {
      if (n <= 0) return base
      return climb(n - 1) + step
    }`

    const result = await executeRecursiveFunction(
      code,
      "climb",
      [3],
      [
        { name: "base", value: 5 },
        { name: "step", value: 2 },
      ]
    )

    expect(result.success).toBe(true)
    expect(result.result).toBe(11)
  })

  it("honors the max step safeguard for runaway recursion", async () => {
    const result = await executeRecursiveFunction(
      "function loop(n) { return loop(n + 1) }",
      "loop",
      [0],
      [],
      false,
      5
    )

    expect(result.success).toBe(false)
    if (result.success) {
      throw new Error("Expected execution to fail")
    }
    expect(result.error).toContain("Maximum execution steps exceeded")
  })

  it("records memoized calls and preserves the final result", async () => {
    const withoutMemo = await executeRecursiveFunction(
      FIBONACCI_CODE,
      "fibonacci",
      [7],
      [],
      false,
      DEFAULT_MAX_STEPS
    )
    const withMemo = await executeRecursiveFunction(
      FIBONACCI_CODE,
      "fibonacci",
      [7],
      [],
      true,
      DEFAULT_MAX_STEPS
    )

    expect(withoutMemo.success).toBe(true)
    expect(withMemo.success).toBe(true)
    expect(withMemo.result).toBe(withoutMemo.result)
    expect(withMemo.trace.some((event) => event.isMemoized)).toBe(true)
    expect(withMemo.trace.length).toBeLessThan(withoutMemo.trace.length)
  })

  it("executes code that contains template literals", async () => {
    const code = [
      "function countdownLabel(n) {",
      "  if (n <= 0) return `done:${n}`",
      "  return countdownLabel(n - 1)",
      "}",
    ].join("\n")

    const result = await executeRecursiveFunction(code, "countdownLabel", [2])

    expect(result.success).toBe(true)
    expect(result.result).toBe("done:0")
  })

  it("reports browser globals as unsafe sandbox usage", async () => {
    const code = [
      "function readWindow(n) {",
      "  if (n <= 0) return `${window.location}`",
      "  return readWindow(n - 1)",
      "}",
    ].join("\n")

    const result = await executeRecursiveFunction(code, "readWindow", [1])

    expect(result.success).toBe(false)
    if (result.success) {
      throw new Error("Expected execution to fail")
    }
    expect(result.diagnostic.code).toBe("unsafe_source")
    expect(result.diagnostic.details).toContain(
      "Browser and storage APIs are not available in the execution sandbox."
    )
  })
})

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
