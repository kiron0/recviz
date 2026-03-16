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

export async function executeRecursiveFunctionRemotely(
  payload: RemoteExecutionRequest
): Promise<ExecutionResult> {
  const response = await fetch("/api/execute", {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
    },
    body: JSON.stringify(payload),
  })

  const result = (await response.json()) as ExecutionResult
  return result
}
