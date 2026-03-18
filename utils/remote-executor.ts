import type { ExecutionLanguage } from "@/utils/languages"

import type { ExecutionResult, GlobalVariableInput } from "./executor"

interface RemoteExecutionRequest {
  language: ExecutionLanguage
  code: string
  functionName: string
  args: unknown[]
  globalVariables?: GlobalVariableInput[]
  enableMemoization?: boolean
  maxSteps?: number
}

function getExecuteApiUrl() {
  const baseUrl = process.env.NEXT_PUBLIC_API_BASE_URL

  if (!baseUrl) {
    throw new Error(
      "NEXT_PUBLIC_API_BASE_URL is not configured. Point the client to the standalone RecViz server."
    )
  }

  try {
    return new URL("/execute", baseUrl).toString()
  } catch {
    throw new Error(
      "NEXT_PUBLIC_API_BASE_URL must be an absolute URL, for example http://localhost:8000."
    )
  }
}

export async function executeRecursiveFunctionRemotely(
  payload: RemoteExecutionRequest
): Promise<ExecutionResult> {
  const response = await fetch(getExecuteApiUrl(), {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
    },
    body: JSON.stringify(payload),
  })

  const result = (await response.json()) as ExecutionResult
  return result
}
