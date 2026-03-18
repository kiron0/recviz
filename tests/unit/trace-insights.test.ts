import {
  buildExecutionTree,
  summarizeTraceInsights,
  type ExecutionEvent,
} from "@/utils"
import { describe, expect, it } from "vitest"

const fibonacciLikeTrace: ExecutionEvent[] = [
  { type: "call", functionName: "fibonacci", arguments: [4] },
  { type: "call", functionName: "fibonacci", arguments: [3] },
  { type: "call", functionName: "fibonacci", arguments: [2] },
  {
    type: "call",
    functionName: "fibonacci",
    arguments: [1],
    isBaseCase: true,
  },
  { type: "return", functionName: "fibonacci", returnValue: 1 },
  {
    type: "call",
    functionName: "fibonacci",
    arguments: [0],
    isBaseCase: true,
  },
  { type: "return", functionName: "fibonacci", returnValue: 0 },
  { type: "return", functionName: "fibonacci", returnValue: 1 },
  {
    type: "call",
    functionName: "fibonacci",
    arguments: [1],
    isBaseCase: true,
  },
  { type: "return", functionName: "fibonacci", returnValue: 1 },
  { type: "return", functionName: "fibonacci", returnValue: 2 },
  { type: "call", functionName: "fibonacci", arguments: [2] },
  {
    type: "call",
    functionName: "fibonacci",
    arguments: [1],
    isBaseCase: true,
  },
  { type: "return", functionName: "fibonacci", returnValue: 1 },
  {
    type: "call",
    functionName: "fibonacci",
    arguments: [0],
    isBaseCase: true,
  },
  { type: "return", functionName: "fibonacci", returnValue: 0 },
  { type: "return", functionName: "fibonacci", returnValue: 1 },
  { type: "return", functionName: "fibonacci", returnValue: 3 },
]

describe("summarizeTraceInsights", () => {
  it("derives branching, repeated subproblems, and memoization savings", () => {
    const trace = buildExecutionTree(fibonacciLikeTrace)
    const insights = summarizeTraceInsights(trace, {
      plainTotalCalls: 9,
      memoizedTotalCalls: 5,
    })

    expect(insights).not.toBeNull()
    expect(insights?.averageBranchingFactor).toBe(2)
    expect(insights?.maxBranchingFactor).toBe(2)
    expect(insights?.repeatedSubproblemCount).toBe(4)
    expect(insights?.overlappingSignatureCount).toBe(3)
    expect(insights?.uniqueSubproblemCount).toBe(5)
    expect(insights?.savedCalls).toBe(4)
    expect(insights?.memoizationSavingsPercent).toBeCloseTo(44.44, 1)
  })

  it("returns null for an empty trace", () => {
    expect(summarizeTraceInsights(null)).toBeNull()
  })
})
