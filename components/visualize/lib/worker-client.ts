"use client"

import {
  executeRecursiveFunction,
  formatRecursiveCode,
  type ExecutionResult,
  type GlobalVariableInput,
} from "@/utils"

type WorkerTaskMap = {
  execute: {
    request: {
      code: string
      functionName: string
      args: unknown[]
      globalVariables: GlobalVariableInput[]
      enableMemoization: boolean
      maxSteps: number
    }
    response: ExecutionResult
  }
  format: {
    request: {
      code: string
    }
    response: string
  }
}

type PendingResolver = {
  resolve: (value: unknown) => void
  reject: (error: Error) => void
  timeout: ReturnType<typeof setTimeout> | number
}

let workerInstance: Worker | null = null
const pendingTasks = new Map<string, PendingResolver>()

function createTaskId() {
  return `recviz-worker-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`
}

function getWorker() {
  if (typeof window === "undefined" || typeof Worker === "undefined") {
    return null
  }

  if (workerInstance) {
    return workerInstance
  }

  const worker = new Worker(
    new URL("../../../workers/recviz.worker.ts", import.meta.url),
    { type: "module" }
  )

  worker.onmessage = (event: MessageEvent) => {
    const { id, success, data, error } = event.data as {
      id: string
      success: boolean
      data?: unknown
      error?: string
    }
    const task = pendingTasks.get(id)
    if (!task) return

    clearTimeout(task.timeout)
    pendingTasks.delete(id)

    if (success) {
      task.resolve(data)
      return
    }

    task.reject(new Error(error || "Worker task failed"))
  }

  worker.onerror = (event) => {
    for (const [taskId, task] of pendingTasks.entries()) {
      clearTimeout(task.timeout)
      task.reject(
        new Error(event.message || "Worker execution failed unexpectedly")
      )
      pendingTasks.delete(taskId)
    }
  }

  workerInstance = worker
  return workerInstance
}

async function runWorkerTask<K extends keyof WorkerTaskMap>(
  type: K,
  payload: WorkerTaskMap[K]["request"]
): Promise<WorkerTaskMap[K]["response"] | null> {
  const worker = getWorker()
  if (!worker) {
    return null
  }

  const id = createTaskId()

  return new Promise<WorkerTaskMap[K]["response"]>((resolve, reject) => {
    const timeout = setTimeout(() => {
      pendingTasks.delete(id)
      reject(new Error("Worker task timed out"))
    }, 10_000)

    pendingTasks.set(id, {
      resolve: resolve as (value: unknown) => void,
      reject,
      timeout,
    })
    worker.postMessage({ id, type, payload })
  })
}

export async function executeRecursiveFunctionWithWorker(
  payload: WorkerTaskMap["execute"]["request"]
) {
  const workerResult = await runWorkerTask("execute", payload).catch(() => null)
  if (workerResult) {
    return workerResult
  }

  return executeRecursiveFunction(
    payload.code,
    payload.functionName,
    payload.args,
    payload.globalVariables,
    payload.enableMemoization,
    payload.maxSteps
  )
}

export async function formatRecursiveCodeWithWorker(code: string) {
  const workerResult = await runWorkerTask("format", { code }).catch(() => null)
  return workerResult ?? formatRecursiveCode(code)
}
