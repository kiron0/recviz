// @vitest-environment jsdom

import { render, screen } from "@testing-library/react"
import { describe, expect, it } from "vitest"

import { NodeDetailsPanel } from "@/components/recursion-visualizer/node-details-panel"
import type { RecursionNode } from "@/lib/tree-builder"

function createNode(overrides: Partial<RecursionNode> = {}): RecursionNode {
  return {
    id: "node-1",
    functionName: "fibonacci",
    arguments: [5],
    returnValue: 5,
    isMemoized: false,
    isBaseCase: false,
    children: [],
    depth: 2,
    executionOrder: 3,
    status: "completed",
    timestamp: 0,
    ...overrides,
  }
}

describe("NodeDetailsPanel", () => {
  it("renders the selected node details and derived tone", () => {
    render(
      <NodeDetailsPanel
        node={createNode({
          isMemoized: true,
          arguments: [8],
          returnValue: 21,
          children: [createNode({ id: "child-1" })],
        })}
      />
    )

    expect(screen.getByText("Node Details")).toBeInTheDocument()
    expect(screen.getByText("fibonacci")).toBeInTheDocument()
    expect(screen.getByText("Memoized")).toBeInTheDocument()
    expect(screen.getByText("[8]")).toBeInTheDocument()
    expect(screen.getByText("21")).toBeInTheDocument()
    expect(screen.getByText("2")).toBeInTheDocument()
    expect(screen.getByText("4")).toBeInTheDocument()
    expect(screen.getByText("1")).toBeInTheDocument()
  })

  it("falls back to pending when the return value is not available", () => {
    render(
      <NodeDetailsPanel
        node={createNode({
          functionName: "factorial",
          isBaseCase: true,
          returnValue: null,
          executionOrder: 0,
          depth: 0,
        })}
      />
    )

    expect(screen.getByText("Base case")).toBeInTheDocument()
    expect(screen.getByText("pending")).toBeInTheDocument()
  })
})
