import { describe, expect, it } from "vitest"

import type { ExecutionEvent } from "@/lib/executor"
import {
  buildViewerGraph,
  formatNodeValue,
  getNodeTone,
  summarizeNodeValue,
} from "@/lib/recursion-visualizer"
import { buildExecutionTree } from "@/lib/tree-builder"

describe("recursion-visualizer helpers", () => {
  it("derives node tones from base/memoized state", () => {
    expect(getNodeTone({ isBaseCase: false, isMemoized: true })).toBe(
      "memoized"
    )
    expect(getNodeTone({ isBaseCase: true, isMemoized: false })).toBe("base")
    expect(getNodeTone({ isBaseCase: false, isMemoized: false })).toBe(
      "recursive"
    )
  })

  it("formats primitive and special values for display", () => {
    expect(formatNodeValue(undefined)).toBe("pending")
    expect(formatNodeValue(NaN)).toBe("NaN")
    expect(formatNodeValue(Infinity)).toBe("∞")
    expect(formatNodeValue(-Infinity)).toBe("-∞")
    expect(formatNodeValue("hello")).toBe('"hello"')
    expect(formatNodeValue({ ok: true })).toBe('{"ok":true}')
  })

  it("does not truncate arrays when summarizing node values", () => {
    expect(summarizeNodeValue([1, 2, 3], 4)).toBe("[1,2,3]")
  })

  it("truncates long non-array values", () => {
    expect(summarizeNodeValue("abcdefghijklmnop", 10)).toBe('"abcdef...')
  })
})

describe("buildViewerGraph", () => {
  it("returns null for empty input", () => {
    expect(buildViewerGraph(null)).toBeNull()
    expect(
      buildViewerGraph({
        nodes: [],
        totalSteps: 0,
        maxDepth: 0,
        executionSequence: [],
        memoHits: 0,
        totalCalls: 0,
      })
    ).toBeNull()
  })

  it("builds graph nodes, edges, logs, and timings from an execution trace", () => {
    const trace = buildExecutionTree([
      { type: "call", functionName: "fact", arguments: [3] },
      { type: "call", functionName: "fact", arguments: [2] },
      { type: "call", functionName: "fact", arguments: [1] },
      { type: "return", functionName: "fact", returnValue: 1 },
      { type: "return", functionName: "fact", returnValue: 2 },
      { type: "return", functionName: "fact", returnValue: 6 },
    ])

    const graph = buildViewerGraph(trace)

    expect(graph).not.toBeNull()
    expect(Object.keys(graph!.nodes)).toHaveLength(3)
    expect(graph!.edges).toHaveLength(2)
    expect(graph!.logs).toHaveLength(trace.totalSteps)
    expect(graph!.maxTime).toBe(trace.totalSteps - 1)
    expect(graph!.logs[0]).toBe("fact(3) starts running")
    expect(graph!.logs.at(-1)).toBe("fact(3) returns 6")
  })

  it("gives linear recursion extra vertical spacing", () => {
    const trace = buildExecutionTree([
      { type: "call", functionName: "count", arguments: [4] },
      { type: "call", functionName: "count", arguments: [3] },
      { type: "call", functionName: "count", arguments: [2] },
      { type: "call", functionName: "count", arguments: [1] },
      { type: "call", functionName: "count", arguments: [0] },
      { type: "return", functionName: "count", returnValue: 0 },
      { type: "return", functionName: "count", returnValue: 1 },
      { type: "return", functionName: "count", returnValue: 2 },
      { type: "return", functionName: "count", returnValue: 3 },
      { type: "return", functionName: "count", returnValue: 4 },
    ])

    const graph = buildViewerGraph(trace)
    const root = trace.nodes.find((node) => node.depth === 0)
    const child = root?.children[0]

    expect(graph).not.toBeNull()
    expect(root).toBeTruthy()
    expect(child).toBeTruthy()
    expect(
      graph!.nodes[child!.id]!.coord[1] - graph!.nodes[root!.id]!.coord[1]
    ).toBeGreaterThan(180)
  })

  it("expands layout when node values are long arrays", () => {
    const shortTrace = buildExecutionTree([
      { type: "call", functionName: "pack", arguments: [[1, 2, 3, 4]] },
      { type: "call", functionName: "pack", arguments: [[1, 2]] },
      { type: "return", functionName: "pack", returnValue: [1, 2] },
      { type: "call", functionName: "pack", arguments: [[3, 4]] },
      { type: "return", functionName: "pack", returnValue: [3, 4] },
      { type: "return", functionName: "pack", returnValue: [1, 2, 3, 4] },
    ])
    const longTrace = buildExecutionTree([
      {
        type: "call",
        functionName: "pack",
        arguments: [
          [
            1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13, 14, 15, 16, 17, 18, 19,
            20,
          ],
        ],
      },
      {
        type: "call",
        functionName: "pack",
        arguments: [[1, 2, 3, 4, 5, 6, 7, 8, 9, 10]],
      },
      {
        type: "return",
        functionName: "pack",
        returnValue: [1, 2, 3, 4, 5, 6, 7, 8, 9, 10],
      },
      {
        type: "call",
        functionName: "pack",
        arguments: [[11, 12, 13, 14, 15, 16, 17, 18, 19, 20]],
      },
      {
        type: "return",
        functionName: "pack",
        returnValue: [11, 12, 13, 14, 15, 16, 17, 18, 19, 20],
      },
      {
        type: "return",
        functionName: "pack",
        returnValue: [
          1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13, 14, 15, 16, 17, 18, 19, 20,
        ],
      },
    ])

    const shortGraph = buildViewerGraph(shortTrace)
    const longGraph = buildViewerGraph(longTrace)

    expect(shortGraph).not.toBeNull()
    expect(longGraph).not.toBeNull()
    expect(longGraph!.bottomRight[1]).toBeGreaterThan(
      shortGraph!.bottomRight[1]
    )
    expect(
      longGraph!.nodes[longTrace.nodes[0]!.id]!.argsLabel.length
    ).toBeGreaterThan(
      shortGraph!.nodes[shortTrace.nodes[0]!.id]!.argsLabel.length
    )
  })

  it("records graph times for every call and return event", () => {
    const sourceTrace: ExecutionEvent[] = [
      { type: "call", functionName: "fib", arguments: [2] },
      { type: "call", functionName: "fib", arguments: [1] },
      { type: "return", functionName: "fib", returnValue: 1 },
      { type: "call", functionName: "fib", arguments: [0] },
      { type: "return", functionName: "fib", returnValue: 0 },
      { type: "return", functionName: "fib", returnValue: 1 },
    ]
    const trace = buildExecutionTree(sourceTrace)
    const graph = buildViewerGraph(trace)

    expect(graph).not.toBeNull()
    expect(graph!.nodes[trace.nodes[0]!.id]!.times).toEqual([0, 5])
    expect(graph!.nodes[trace.nodes[1]!.id]!.times).toEqual([1, 2])
    expect(graph!.nodes[trace.nodes[2]!.id]!.times).toEqual([3, 4])
  })
})
