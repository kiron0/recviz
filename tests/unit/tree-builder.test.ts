import { describe, expect, it } from "vitest"

import {
  buildExecutionTree,
  createRecursionNode,
  flattenTree,
  getNodeAtStep,
  getTreeRoot,
  resetCounters,
} from "@/lib/tree-builder"
import type { ExecutionEvent } from "@/lib/executor"

const SAMPLE_TRACE: ExecutionEvent[] = [
  { type: "call", functionName: "fib", arguments: [3] },
  { type: "call", functionName: "fib", arguments: [2] },
  { type: "call", functionName: "fib", arguments: [1], isMemoized: true },
  { type: "return", functionName: "fib", returnValue: 1 },
  { type: "call", functionName: "fib", arguments: [0] },
  { type: "return", functionName: "fib", returnValue: 0 },
  { type: "return", functionName: "fib", returnValue: 1 },
  { type: "call", functionName: "fib", arguments: [1] },
  { type: "return", functionName: "fib", returnValue: 1 },
  { type: "return", functionName: "fib", returnValue: 2 },
]

describe("tree-builder", () => {
  it("creates nodes with stable ids and execution ordering", () => {
    resetCounters()

    const first = createRecursionNode("fact", [4], 0)
    const second = createRecursionNode("fact", [3], 1)

    expect(first.id).toBe("node-0")
    expect(second.id).toBe("node-1")
    expect(first.executionOrder).toBe(0)
    expect(second.executionOrder).toBe(1)
  })

  it("builds a recursion tree with memo hits, steps, and parent-child links", () => {
    const executionTrace = buildExecutionTree(SAMPLE_TRACE)
    const root = getTreeRoot(executionTrace.nodes)

    expect(executionTrace.totalCalls).toBe(5)
    expect(executionTrace.totalSteps).toBe(10)
    expect(executionTrace.memoHits).toBe(1)
    expect(executionTrace.maxDepth).toBe(2)
    expect(root?.arguments).toEqual([3])
    expect(root?.children).toHaveLength(2)
    expect(root?.children[0]?.children).toHaveLength(2)
    expect(root?.children[1]?.isBaseCase).toBe(true)
  })

  it("marks leaf non-memoized calls as base cases", () => {
    const executionTrace = buildExecutionTree([
      { type: "call", functionName: "fact", arguments: [1] },
      { type: "return", functionName: "fact", returnValue: 1 },
    ])

    expect(executionTrace.nodes[0]?.isBaseCase).toBe(true)
  })

  it("flattens the tree in depth-first order", () => {
    const executionTrace = buildExecutionTree(SAMPLE_TRACE)
    const root = getTreeRoot(executionTrace.nodes)

    expect(root).not.toBeNull()
    expect(flattenTree(root! as NonNullable<typeof root>).map((node) => node.id)).toEqual([
      "node-0",
      "node-1",
      "node-2",
      "node-3",
      "node-4",
    ])
  })

  it("returns nodes by execution step and null for invalid steps", () => {
    const executionTrace = buildExecutionTree(SAMPLE_TRACE)

    expect(getNodeAtStep(executionTrace.nodes, 0)?.arguments).toEqual([3])
    expect(getNodeAtStep(executionTrace.nodes, 2)?.arguments).toEqual([1])
    expect(getNodeAtStep(executionTrace.nodes, -1)).toBeNull()
    expect(getNodeAtStep(executionTrace.nodes, 99)).toBeNull()
  })

  it("finds the tree root by depth", () => {
    const executionTrace = buildExecutionTree(SAMPLE_TRACE)

    expect(getTreeRoot(executionTrace.nodes)?.depth).toBe(0)
  })
})
