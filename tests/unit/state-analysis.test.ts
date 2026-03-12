import { describe, expect, it } from "vitest"

import type { ExecutionEvent } from "@/lib/executor"
import { buildExecutionStepStates } from "@/lib/state-analysis"
import { buildExecutionTree } from "@/lib/tree-builder"

const MEMO_TRACE: ExecutionEvent[] = [
  { type: "call", functionName: "fib", arguments: [3] },
  { type: "call", functionName: "fib", arguments: [2] },
  { type: "call", functionName: "fib", arguments: [1] },
  { type: "return", functionName: "fib", returnValue: 1 },
  { type: "call", functionName: "fib", arguments: [0] },
  { type: "return", functionName: "fib", returnValue: 0 },
  { type: "return", functionName: "fib", returnValue: 1 },
  { type: "call", functionName: "fib", arguments: [1], isMemoized: true },
  { type: "return", functionName: "fib", returnValue: 1 },
  { type: "return", functionName: "fib", returnValue: 2 },
]

describe("state-analysis", () => {
  it("derives per-step call stack and memo table snapshots", () => {
    const trace = buildExecutionTree(MEMO_TRACE)
    const states = buildExecutionStepStates(trace, true)

    expect(states).toHaveLength(trace.totalSteps)
    expect(states[0]?.callStack.map((frame) => frame.arguments)).toEqual([[3]])
    expect(states[0]?.memoTable).toEqual([])

    expect(states[3]?.callStack.map((frame) => frame.arguments)).toEqual([
      [3],
      [2],
    ])
    expect(states[3]?.memoTable).toEqual([
      expect.objectContaining({
        functionName: "fib",
        arguments: [1],
        value: 1,
        hits: 0,
        storedAtStep: 3,
      }),
    ])

    expect(states[7]?.callStack.map((frame) => frame.arguments)).toEqual([
      [3],
      [1],
    ])
    expect(states[7]?.memoTable).toEqual(
      expect.arrayContaining([
        expect.objectContaining({
          arguments: [1],
          value: 1,
          hits: 1,
        }),
      ])
    )

    expect(states[9]?.callStack).toEqual([])
    expect(states[9]?.memoTable).toEqual(
      expect.arrayContaining([
        expect.objectContaining({ arguments: [0], value: 0 }),
        expect.objectContaining({ arguments: [1], value: 1, hits: 1 }),
        expect.objectContaining({ arguments: [2], value: 1 }),
        expect.objectContaining({ arguments: [3], value: 2 }),
      ])
    )
  })

  it("keeps the memo table empty when memoization is disabled", () => {
    const trace = buildExecutionTree(MEMO_TRACE)
    const states = buildExecutionStepStates(trace, false)

    expect(states.every((state) => state.memoTable.length === 0)).toBe(true)
  })
})
