// @vitest-environment jsdom

import { buildExecutionTree, type ExecutionEvent } from "@/utils"
import { render, screen } from "@testing-library/react"
import { describe, expect, it } from "vitest"

import { DerivedInsightsPanel } from "@/components/visualize/derived-insights-panel"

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

describe("DerivedInsightsPanel", () => {
  it("renders derived trace metrics and comparison savings", () => {
    render(
      <DerivedInsightsPanel
        trace={buildExecutionTree(fibonacciLikeTrace)}
        comparison={{
          plain: {
            memoizationEnabled: false,
            totalCalls: 9,
            totalSteps: 18,
            maxDepth: 3,
            memoHits: 0,
            executionTime: 4.2,
            result: 3,
          },
          memoized: {
            memoizationEnabled: true,
            totalCalls: 5,
            totalSteps: 10,
            maxDepth: 3,
            memoHits: 2,
            executionTime: 2.1,
            result: 3,
          },
        }}
      />
    )

    expect(
      screen.getByRole("region", { name: "Derived Insights" })
    ).toBeInTheDocument()
    expect(screen.getByText("Average Branching")).toBeInTheDocument()
    expect(screen.getByText("Repeated Subproblems")).toBeInTheDocument()
    expect(screen.getByText("Memoization Savings")).toBeInTheDocument()
    expect(screen.getByText("2")).toBeInTheDocument()
    expect(screen.getByText("4")).toBeInTheDocument()
    expect(screen.getByText("44.4%")).toBeInTheDocument()
    expect(
      screen.getByText(/Saved 4 calls out of 9 total plain calls/i)
    ).toBeInTheDocument()
  })

  it("prompts for comparison when savings are not available yet", () => {
    render(
      <DerivedInsightsPanel
        trace={buildExecutionTree(fibonacciLikeTrace)}
        comparison={null}
      />
    )

    expect(screen.getByText("Run comparison")).toBeInTheDocument()
    expect(
      screen.getByText(/Compare memoized vs plain execution/i)
    ).toBeInTheDocument()
  })
})
