import {
  executeRecursiveFunction,
  formatRecursiveCode,
  type ExecutionResult,
  type GlobalVariableInput,
} from "../utils"

type ExecuteMessage = {
  id: string
  type: "execute"
  payload: {
    code: string
    functionName: string
    args: unknown[]
    globalVariables: GlobalVariableInput[]
    enableMemoization: boolean
    maxSteps: number
  }
}

type FormatMessage = {
  id: string
  type: "format"
  payload: {
    code: string
  }
}

type WorkerMessage = ExecuteMessage | FormatMessage

self.onmessage = async (event: MessageEvent<WorkerMessage>) => {
  const message = event.data

  try {
    if (message.type === "execute") {
      const result: ExecutionResult = await executeRecursiveFunction(
        message.payload.code,
        message.payload.functionName,
        message.payload.args,
        message.payload.globalVariables,
        message.payload.enableMemoization,
        message.payload.maxSteps
      )

      self.postMessage({
        id: message.id,
        success: true,
        data: result,
      })
      return
    }

    const formatted = formatRecursiveCode(message.payload.code)
    self.postMessage({
      id: message.id,
      success: true,
      data: formatted,
    })
  } catch (error) {
    self.postMessage({
      id: message.id,
      success: false,
      error: error instanceof Error ? error.message : "Worker task failed",
    })
  }
}
