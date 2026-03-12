// @vitest-environment jsdom

import { render, screen } from "@testing-library/react"
import userEvent from "@testing-library/user-event"
import { beforeEach, describe, expect, it, vi } from "vitest"

import type { ExecutionTrace, RecursionNode } from "@/lib/tree-builder"
import { RecursionVisualizer } from "@/components/recviz"

const componentMocks = (() => {
  const selectedNode: RecursionNode = {
    id: "node-1",
    functionName: "fibonacci",
    arguments: [5],
    returnValue: 5,
    isMemoized: false,
    isBaseCase: false,
    children: [],
    depth: 1,
    executionOrder: 1,
    status: "completed",
    timestamp: 0,
  }

  const trace: ExecutionTrace = {
    nodes: [
      {
        ...selectedNode,
        id: "node-0",
        depth: 0,
        executionOrder: 0,
        arguments: [6],
        children: [selectedNode],
      },
      selectedNode,
    ],
    totalSteps: 4,
    maxDepth: 1,
    executionSequence: [
      "call-node-0",
      "call-node-1",
      "return-node-1",
      "return-node-0",
    ],
    memoHits: 0,
    totalCalls: 2,
  }

  return {
    selectedNode,
    state: {
      trace,
      executionId: 1,
      currentStep: 3,
      isLoading: false,
      error: null as string | null,
      executionSpeed: 1,
      result: 8,
      executionTime: 1.23,
      executeWithArgs: vi.fn(),
      clearExecution: vi.fn(),
      setCurrentStep: vi.fn(),
      setExecutionSpeed: vi.fn(),
      getTreeRoot: vi.fn(() => trace.nodes[0]),
    },
  }
})()

vi.mock("next/image", () => ({
  default: (props: React.ImgHTMLAttributes<HTMLImageElement>) => (
    // eslint-disable-next-line @next/next/no-img-element
    <img alt={props.alt} />
  ),
}))

vi.mock("@/hooks/useRecursionExecution", () => ({
  useRecursionExecution: () => componentMocks.state,
}))

vi.mock("@/components/recursion-visualizer/template-selector", () => ({
  TemplateSelector: ({
    selectedTemplate,
    onTemplateSelect,
  }: {
    selectedTemplate: string
    onTemplateSelect: (templateName: string) => void
  }) => (
    <div>
      <div data-testid="selected-template">{selectedTemplate}</div>
      <button type="button" onClick={() => onTemplateSelect("custom")}>
        Choose Custom
      </button>
      <button type="button" onClick={() => onTemplateSelect("factorial")}>
        Choose Factorial
      </button>
    </div>
  ),
}))

vi.mock("@/components/recursion-visualizer/code-editor", () => ({
  CodeEditor: ({
    code,
    isCustomMode,
    parameters,
    onClear,
  }: {
    code: string
    isCustomMode: boolean
    parameters: Array<{ name: string }>
    onClear: () => void
  }) => (
    <div>
      <div data-testid="editor-code">{code}</div>
      <div data-testid="editor-mode">
        {isCustomMode ? "custom" : "built-in"}
      </div>
      <div data-testid="editor-params">
        {parameters.map((parameter) => parameter.name).join(",")}
      </div>
      <button type="button" onClick={onClear}>
        Clear Execution
      </button>
    </div>
  ),
}))

vi.mock("@/components/recursion-visualizer/visualization-canvas", () => ({
  VisualizationCanvas: ({
    onNodeClick,
  }: {
    onNodeClick: (node: RecursionNode) => void
  }) => (
    <button
      type="button"
      onClick={() => onNodeClick(componentMocks.selectedNode)}
    >
      Pick Node
    </button>
  ),
}))

vi.mock("@/components/recursion-visualizer/control-panel", () => ({
  ControlPanel: () => <div>Mock Control Panel</div>,
}))

vi.mock("@/components/recursion-visualizer/node-details-panel", () => ({
  NodeDetailsPanel: ({ node }: { node: RecursionNode }) => (
    <div>Selected Node: {node.functionName}</div>
  ),
}))

describe("RecursionVisualizer", () => {
  beforeEach(() => {
    localStorage.clear()
    componentMocks.state.clearExecution.mockReset()
    componentMocks.state.executeWithArgs.mockReset()
    componentMocks.state.setCurrentStep.mockReset()
    componentMocks.state.setExecutionSpeed.mockReset()
    componentMocks.state.error = null
    componentMocks.state.isLoading = false
  })

  it("loads saved custom code and parameters when switching to custom mode", async () => {
    const user = userEvent.setup()

    localStorage.setItem(
      "recviz_custom_code",
      "function customSolve(n) { return n }"
    )
    localStorage.setItem(
      "recviz_custom_params",
      JSON.stringify([{ name: "n", type: "number", defaultValue: 3 }])
    )

    render(<RecursionVisualizer />)

    expect(screen.getByRole("main")).toHaveAttribute("id", "main-content")
    expect(
      screen.getByRole("heading", {
        level: 1,
        name: /recviz recursion visualizer/i,
      })
    ).toBeInTheDocument()

    await user.click(screen.getByRole("button", { name: "Choose Custom" }))

    expect(screen.getByTestId("selected-template")).toHaveTextContent("custom")
    expect(screen.getByTestId("editor-mode")).toHaveTextContent("custom")
    expect(screen.getByTestId("editor-code")).toHaveTextContent(
      "function customSolve(n) { return n }"
    )
    expect(screen.getByTestId("editor-params")).toHaveTextContent("n")
  })

  it("clears the selected node when the template changes or execution is cleared", async () => {
    const user = userEvent.setup()

    render(<RecursionVisualizer />)

    await user.click(screen.getByRole("button", { name: "Pick Node" }))
    expect(screen.getByText("Selected Node: fibonacci")).toBeInTheDocument()

    await user.click(screen.getByRole("button", { name: "Choose Factorial" }))
    expect(
      screen.queryByText("Selected Node: fibonacci")
    ).not.toBeInTheDocument()
    expect(
      screen.getByText(
        /Select a node from the graph after running the visualization/i
      )
    ).toBeInTheDocument()

    await user.click(screen.getByRole("button", { name: "Pick Node" }))
    await user.click(screen.getByRole("button", { name: "Clear Execution" }))

    expect(componentMocks.state.clearExecution).toHaveBeenCalled()
    expect(
      screen.queryByText("Selected Node: fibonacci")
    ).not.toBeInTheDocument()
  })
})
