import { describe, expect, it } from "vitest"

import { executeRecursiveFunctionInDocker } from "@/utils/server/execution-service"

describe("docker execution service", () => {
  it("executes a Rust recursive function", async () => {
    const result = await executeRecursiveFunctionInDocker({
      language: "rust",
      code: `fn factorial(n: i32) -> i32 {
    if n <= 1 {
        return 1;
    }

    n * factorial(n - 1)
}`,
      functionName: "factorial",
      args: [5],
      globalVariables: [],
      enableMemoization: false,
      maxSteps: 177,
    })

    expect(result.success, JSON.stringify(result)).toBe(true)
    if (!result.success) return
    expect(result.result).toBe(120)
    expect(result.trace.length).toBeGreaterThan(1)
  })

  it("executes a C# recursive function", async () => {
    const result = await executeRecursiveFunctionInDocker({
      language: "csharp",
      code: `public static class RecursionProgram {
  public static int Factorial(int n) {
    if (n <= 1) {
      return 1;
    }

    return n * Factorial(n - 1);
  }
}`,
      functionName: "Factorial",
      args: [5],
      globalVariables: [],
      enableMemoization: false,
      maxSteps: 177,
    })

    expect(result.success, JSON.stringify(result)).toBe(true)
    if (!result.success) return
    expect(result.result).toBe(120)
    expect(result.trace.length).toBeGreaterThan(1)
  }, 15000)

  it("executes a Java recursive function", async () => {
    const result = await executeRecursiveFunctionInDocker({
      language: "java",
      code: `public final class RecursionProgram {
  public static int factorial(int n) {
    if (n <= 1) {
      return 1;
    }

    return n * factorial(n - 1);
  }
}`,
      functionName: "factorial",
      args: [5],
      globalVariables: [],
      enableMemoization: false,
      maxSteps: 177,
    })

    expect(result.success, JSON.stringify(result)).toBe(true)
    if (!result.success) return
    expect(result.result).toBe(120)
    expect(result.trace.length).toBeGreaterThan(1)
  })

  it("executes a Go recursive function", async () => {
    const result = await executeRecursiveFunctionInDocker({
      language: "go",
      code: `func factorial(n int) int {
	if n <= 1 {
		return 1
	}

	return n * factorial(n-1)
}`,
      functionName: "factorial",
      args: [5],
      globalVariables: [],
      enableMemoization: false,
      maxSteps: 177,
    })

    expect(result.success, JSON.stringify(result)).toBe(true)
    if (!result.success) return
    expect(result.result).toBe(120)
    expect(result.trace.length).toBeGreaterThan(1)
  }, 25000)
})
