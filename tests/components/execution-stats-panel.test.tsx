// @vitest-environment jsdom

import { render, screen } from "@testing-library/react"
import { describe, expect, it } from "vitest"

import { ExecutionStatsPanel } from "@/components/visualize/execution-stats-panel"

describe("ExecutionStatsPanel", () => {
  it("renders execution stats and formatted result", () => {
    render(
      <ExecutionStatsPanel
        totalSteps={18}
        result="done"
        executionTime={12.345}
        memoHits={4}
        totalCalls={10}
        maxDepth={5}
      />
    )

    expect(screen.getByText("Execution Stats")).toBeInTheDocument()
    expect(screen.getByText("10")).toBeInTheDocument()
    expect(screen.getByText("4")).toBeInTheDocument()
    expect(screen.getByText("5")).toBeInTheDocument()
    expect(screen.getByText("12.35ms")).toBeInTheDocument()
    expect(screen.getByText("18")).toBeInTheDocument()
    expect(screen.getByText('"done"')).toBeInTheDocument()
    expect(
      screen.getByRole("region", { name: "Execution Stats" })
    ).toBeInTheDocument()
  })

  it("renders nothing when there is no execution trace yet", () => {
    const { container } = render(
      <ExecutionStatsPanel
        totalSteps={0}
        result={null}
        executionTime={0}
        memoHits={0}
        totalCalls={0}
        maxDepth={0}
      />
    )

    expect(container).toBeEmptyDOMElement()
  })
})
