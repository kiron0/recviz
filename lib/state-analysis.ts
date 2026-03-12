import type { ExecutionTrace, RecursionNode } from "@/lib/tree-builder"

export interface CallStackFrameState {
  nodeId: string
  functionName: string
  arguments: unknown[]
  returnValue: unknown
  depth: number
  executionOrder: number
  isMemoized: boolean
  isBaseCase: boolean
}

export interface MemoTableEntryState {
  key: string
  functionName: string
  arguments: unknown[]
  value: unknown
  sourceNodeId: string
  storedAtStep: number
  hits: number
}

export interface ExecutionStepState {
  step: number
  eventType: "call" | "return"
  activeNodeId: string
  callStack: CallStackFrameState[]
  memoTable: MemoTableEntryState[]
}

export function buildExecutionStepStates(
  trace: ExecutionTrace | null,
  enableMemoization: boolean
): ExecutionStepState[] {
  if (!trace || trace.totalSteps === 0) {
    return []
  }

  const nodesById = new Map(trace.nodes.map((node) => [node.id, node]))
  const stack: RecursionNode[] = []
  const memoTable = new Map<string, MemoTableEntryState>()
  const states: ExecutionStepState[] = []

  trace.executionSequence.forEach((event, step) => {
    const eventType = event.startsWith("call-") ? "call" : "return"
    const nodeId = event.replace(/^(call|return)-/, "")
    const node = nodesById.get(nodeId)

    if (!node) {
      return
    }

    if (eventType === "call") {
      stack.push(node)

      if (enableMemoization && node.isMemoized) {
        const key = createMemoKey(node.arguments)
        const existing = memoTable.get(key)
        if (existing) {
          existing.hits += 1
        }
      }
    } else {
      if (enableMemoization && !node.isMemoized) {
        const key = createMemoKey(node.arguments)
        memoTable.set(key, {
          key,
          functionName: node.functionName,
          arguments: node.arguments,
          value: node.returnValue,
          sourceNodeId: node.id,
          storedAtStep: step,
          hits: memoTable.get(key)?.hits ?? 0,
        })
      }

      popNodeFromStack(stack, nodeId)
    }

    states.push({
      step,
      eventType,
      activeNodeId: nodeId,
      callStack: stack.map(toCallStackFrameState),
      memoTable: Array.from(memoTable.values()).map((entry) => ({ ...entry })),
    })
  })

  return states
}

function toCallStackFrameState(node: RecursionNode): CallStackFrameState {
  return {
    nodeId: node.id,
    functionName: node.functionName,
    arguments: node.arguments,
    returnValue: node.returnValue,
    depth: node.depth,
    executionOrder: node.executionOrder,
    isMemoized: node.isMemoized,
    isBaseCase: node.isBaseCase,
  }
}

function createMemoKey(argumentsList: unknown[]) {
  try {
    return JSON.stringify(argumentsList)
  } catch {
    return String(argumentsList)
  }
}

function popNodeFromStack(stack: RecursionNode[], nodeId: string) {
  const lastNode = stack[stack.length - 1]
  if (lastNode?.id === nodeId) {
    stack.pop()
    return
  }

  const index = stack.findLastIndex((node) => node.id === nodeId)
  if (index !== -1) {
    stack.splice(index, 1)
  }
}
