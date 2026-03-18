import { afterEach, describe, expect, it, vi } from "vitest"

import { executeRecursiveFunctionRemotely } from "@/utils/remote-executor"

const REQUEST = {
  language: "node" as const,
  code: "function factorial(n) { return n; }",
  functionName: "factorial",
  args: [5],
}

describe("executeRecursiveFunctionRemotely", () => {
  afterEach(() => {
    vi.unstubAllEnvs()
    vi.unstubAllGlobals()
  })

  it("fails clearly when the API base URL is missing", async () => {
    await expect(executeRecursiveFunctionRemotely(REQUEST)).rejects.toThrow(
      "NEXT_PUBLIC_API_BASE_URL is not configured"
    )
  })

  it("fails clearly when the API base URL is invalid", async () => {
    vi.stubEnv("NEXT_PUBLIC_API_BASE_URL", "/api")

    await expect(executeRecursiveFunctionRemotely(REQUEST)).rejects.toThrow(
      "NEXT_PUBLIC_API_BASE_URL must be an absolute URL"
    )
  })

  it("posts to the standalone server URL", async () => {
    vi.stubEnv("NEXT_PUBLIC_API_BASE_URL", "http://localhost:8000")
    const fetchMock = vi.fn().mockResolvedValue({
      json: async () => ({
        success: true,
        trace: [],
        result: 120,
        executionTime: 1,
      }),
    })

    vi.stubGlobal("fetch", fetchMock)

    const result = await executeRecursiveFunctionRemotely(REQUEST)

    expect(fetchMock).toHaveBeenCalledWith("http://localhost:8000/execute", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
      },
      body: JSON.stringify(REQUEST),
    })
    expect(result).toMatchObject({
      success: true,
      result: 120,
    })
  })
})
