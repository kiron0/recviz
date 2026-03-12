// @vitest-environment jsdom

import { render, screen } from "@testing-library/react"
import { describe, expect, it } from "vitest"

import type { ExecutionEvent } from "@/lib/executor"
import { StateAnalysisPanel } from "@/components/visualize/state-analysis-panel"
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

describe("StateAnalysisPanel", () => {
  it("renders the active call stack and memo table for the current step", () => {
    const trace = buildExecutionTree(MEMO_TRACE)

    render(
      <StateAnalysisPanel
        trace={trace}
        currentStep={7}
        enableMemoization
      />
    )

    expect(screen.getByText("State Analysis")).toBeInTheDocument()
    expect(screen.getByText("Call Stack")).toBeInTheDocument()
    expect(screen.getByText("Memo Table")).toBeInTheDocument()
    expect(screen.getByText("Step 8 / 10")).toBeInTheDocument()
    expect(screen.getByText("Call event")).toBeInTheDocument()
    expect(screen.getAllByText("fib(1)")).toHaveLength(2)
    expect(screen.getByText("fib(3)")).toBeInTheDocument()
    expect(screen.getByText("Top")).toBeInTheDocument()
    expect(screen.getByText("1 hit")).toBeInTheDocument()
    expect(screen.getAllByText("Stored at step").length).toBeGreaterThan(0)
  })

  it("shows the memoization-off empty state when the run has no cache", () => {
    const trace = buildExecutionTree(MEMO_TRACE)

    render(
      <StateAnalysisPanel
        trace={trace}
        currentStep={0}
        enableMemoization={false}
      />
    )

    expect(
      screen.getByText(/Memoization was off for this run/i)
    ).toBeInTheDocument()
  })

  it("renders nothing when there is no trace", () => {
    const { container } = render(
      <StateAnalysisPanel
        trace={null}
        currentStep={0}
        enableMemoization
      />
    )

    expect(container).toBeEmptyDOMElement()
  })
})
