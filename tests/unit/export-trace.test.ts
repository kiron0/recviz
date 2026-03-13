import { buildExecutionTree, buildStructuredTraceExport } from "@/utils"
import { describe, expect, it } from "vitest"

describe("buildStructuredTraceExport", () => {
  it("exports a structured trace with summary, graph, and node metadata", () => {
    const trace = buildExecutionTree([
      { type: "call", functionName: "fib", arguments: [3] },
      { type: "call", functionName: "fib", arguments: [2] },
      { type: "return", functionName: "fib", returnValue: 1 },
      { type: "return", functionName: "fib", returnValue: 2 },
    ])

    const result = buildStructuredTraceExport({
      trace,
      currentStep: trace.totalSteps - 1,
      exportedAt: "2026-03-13T00:00:00.000Z",
    })

    expect(result).toMatchObject({
      version: 1,
      exportedAt: "2026-03-13T00:00:00.000Z",
      currentStep: trace.totalSteps - 1,
      summary: {
        totalSteps: trace.totalSteps,
        totalCalls: trace.totalCalls,
        maxDepth: trace.maxDepth,
        memoHits: trace.memoHits,
      },
    })
    expect(result.trace.executionSequence).toHaveLength(trace.totalSteps)
    expect(result.trace.nodes[0]).toMatchObject({
      functionName: "fib",
      arguments: [3],
      argumentsDisplay: "[3]",
    })
    expect(result.graph.bounds.width).toBeGreaterThan(0)
    expect(result.graph.bounds.height).toBeGreaterThan(0)
    expect(result.graph.nodes.length).toBe(trace.nodes.length)
    expect(result.graph.edges.length).toBeGreaterThan(0)
    expect(result.graph.edges[0]).toMatchObject({
      fromId: expect.any(String),
      toId: expect.any(String),
      visible: true,
    })
  })
})
