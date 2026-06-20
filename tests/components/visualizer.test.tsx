// @vitest-environment jsdom

import * as React from "react"
import { Config } from "@/config"
import type {
  ExecutionDiagnostic,
  ExecutionTrace,
  RecursionNode,
} from "@/utils"
import { buildVisualizationSession, encodeVisualizationSession } from "@/utils"
import { fireEvent, render, screen, waitFor } from "@testing-library/react"
import userEvent from "@testing-library/user-event"
import { beforeEach, describe, expect, it, vi } from "vitest"

import { Visualizer } from "@/components/visualize"

function mockViewport({
  isMobile = false,
  isDesktop = true,
}: {
  isMobile?: boolean
  isDesktop?: boolean
}) {
  window.matchMedia = vi.fn().mockImplementation((query: string) => ({
    matches:
      query === "(max-width: 767px)"
        ? isMobile
        : query === "(min-width: 1280px)"
          ? isDesktop
          : query === "(hover: hover) and (pointer: fine)"
            ? !isMobile
            : false,
    media: query,
    onchange: null,
    addListener: vi.fn(),
    removeListener: vi.fn(),
    addEventListener: vi.fn(),
    removeEventListener: vi.fn(),
    dispatchEvent: vi.fn(),
  }))
}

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
    trace,
    state: {
      trace,
      executionId: 1,
      currentStep: 3,
      isLoading: false,
      error: null as string | null,
      diagnostic: null as ExecutionDiagnostic | null,
      executionSpeed: 1,
      result: 8,
      executionTime: 1.23,
      executeWithArgs: vi.fn(),
      clearExecution: vi.fn(),
      clearExecutionFeedback: vi.fn(),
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

vi.mock("@/hooks/use-recursion-execution", () => ({
  useRecursionExecution: () => componentMocks.state,
}))

vi.mock("@/components/visualize/template-selector", () => ({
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

vi.mock("@/components/visualize/code-editor", () => ({
  CodeEditor: ({
    code,
    isCustomMode,
    parameters,
    onExecute,
    onClear,
    onCodeChange,
    onEditorStateChange,
    error,
    diagnostic,
  }: {
    code: string
    isCustomMode: boolean
    parameters: Array<{ name: string }>
    onExecute: (
      args: string[],
      globals: Array<{ name: string; value: string }>
    ) => void
    onClear: () => void
    onCodeChange: (code: string) => void
    onEditorStateChange?: (state: {
      parameters: Array<{ name: string; value: string }>
      globals: Array<{ name: string; value: string }>
    }) => void
    error?: string | null
    diagnostic?: { title: string; message: string } | null
  }) => (
    <div>
      <div data-testid="editor-code">{code}</div>
      <div data-testid="editor-mode">
        {isCustomMode ? "custom" : "built-in"}
      </div>
      <div data-testid="editor-params">
        {parameters.map((parameter) => parameter.name).join(",")}
      </div>
      {diagnostic ? (
        <div>
          <div>{diagnostic.title}</div>
          <div>{diagnostic.message}</div>
        </div>
      ) : error ? (
        <div>{error}</div>
      ) : null}
      <button type="button" onClick={onClear}>
        Clear Execution
      </button>
      <button
        type="button"
        onClick={() => onExecute(["10"], [{ name: "", value: "" }])}
      >
        Execute
      </button>
      <button
        type="button"
        onClick={() => onCodeChange("function edited(n) { return n }")}
      >
        Edit Code
      </button>
      <button
        type="button"
        onClick={() =>
          onEditorStateChange?.({
            parameters: [{ name: "n", value: "10" }],
            globals: [{ name: "", value: "" }],
          })
        }
      >
        Edit Inputs
      </button>
    </div>
  ),
}))

vi.mock("@/components/visualize/canvas", () => ({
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

vi.mock("@/components/visualize/control-panel", () => ({
  ControlPanel: ({
    onRightSidebarCollapsedChange,
    rightSidebarCollapsed,
    showCanvasViewControls = true,
  }: {
    onRightSidebarCollapsedChange?: (collapsed: boolean) => void
    rightSidebarCollapsed?: boolean
    showCanvasViewControls?: boolean
  }) => (
    <div>
      <div>Mock Control Panel</div>
      <div data-testid="control-panel-canvas-view">
        {showCanvasViewControls ? "shown" : "hidden"}
      </div>
      {typeof onRightSidebarCollapsedChange === "function" &&
      rightSidebarCollapsed === false ? (
        <button
          type="button"
          onClick={() => onRightSidebarCollapsedChange(true)}
        >
          Collapse Right Sidebar
        </button>
      ) : null}
    </div>
  ),
}))

vi.mock("@/components/visualize/onboarding-panel", () => ({
  OnboardingPanel: ({
    open,
    onOpenChange,
    onStepChange,
    onBeforeStepChange,
  }: {
    open: boolean
    onOpenChange: (open: boolean) => void
    onComplete: () => void
    onStepChange?: (step: number) => void
    onBeforeStepChange?: (
      nextStep: number,
      currentStep: number
    ) => void | Promise<void>
  }) =>
    open ? (
      <div>
        <div>Mock Onboarding Panel</div>
        <button
          type="button"
          onClick={async () => {
            await onBeforeStepChange?.(6, 5)
            onStepChange?.(6)
          }}
        >
          Advance Onboarding To Step 7
        </button>
        <button
          type="button"
          onClick={async () => {
            await onBeforeStepChange?.(5, 6)
            onStepChange?.(5)
          }}
        >
          Return Onboarding To Step 6
        </button>
        <button type="button" onClick={() => onOpenChange(false)}>
          Close Onboarding
        </button>
      </div>
    ) : null,
}))

vi.mock("@/components/visualize/workspace-panel", () => ({
  WorkspacePanel: ({
    hasVisualization,
    editorState,
    onCreateShareUrl,
    onExportSession,
    onImportSession,
  }: {
    hasVisualization: boolean
    editorState: {
      parameters: Array<{ name: string; value: string }>
      globals: Array<{ name: string; value: string }>
    }
    onCreateShareUrl: (state: {
      parameters: Array<{ name: string; value: string }>
      globals: Array<{ name: string; value: string }>
    }) => string
    onExportSession: (state: {
      parameters: Array<{ name: string; value: string }>
      globals: Array<{ name: string; value: string }>
    }) => string
    onImportSession: (rawValue: string) => string
  }) => {
    const [exportedJson, setExportedJson] = React.useState("")

    return (
      <div>
        <div data-testid="workspace-has-visualization">
          {hasVisualization ? "yes" : "no"}
        </div>
        <div data-testid="workspace-parameter">
          {editorState.parameters[0]?.value ?? "none"}
        </div>
        <div data-testid="workspace-exported-json">{exportedJson}</div>
        <button type="button" onClick={() => onCreateShareUrl(editorState)}>
          Create Share URL
        </button>
        <button
          type="button"
          onClick={() => setExportedJson(onExportSession(editorState))}
        >
          Export Workspace
        </button>
        <button
          type="button"
          onClick={() =>
            onImportSession(
              JSON.stringify({
                version: 1,
                id: "imported-session",
                name: "Imported demo",
                selectedTemplate: "factorial",
                code: "function factorial(n) { return n <= 1 ? 1 : n * factorial(n - 1) }",
                customParams: [],
                parameters: [{ name: "n", value: "5" }],
                globals: [{ name: "", value: "" }],
                settings: {
                  enableStepByStepAnimation: true,
                  enableMemoization: false,
                  executionSpeed: 1.5,
                },
                createdAt: "2026-03-12T12:00:00.000Z",
                updatedAt: "2026-03-12T12:00:00.000Z",
              })
            )
          }
        >
          Import Workspace
        </button>
      </div>
    )
  },
}))

vi.mock("@/components/visualize/node-details-panel", () => ({
  NodeDetailsPanel: ({ node }: { node: RecursionNode }) => (
    <div>Selected Node: {node.functionName}</div>
  ),
}))

describe("Visualizer", () => {
  beforeEach(() => {
    mockViewport({ isMobile: false, isDesktop: true })
    localStorage.clear()
    window.history.pushState({}, "", "/visualize")
    componentMocks.state.clearExecution.mockReset()
    componentMocks.state.executeWithArgs.mockReset()
    componentMocks.state.setCurrentStep.mockReset()
    componentMocks.state.setExecutionSpeed.mockReset()
    componentMocks.state.trace = componentMocks.trace
    componentMocks.state.currentStep = 3
    componentMocks.state.result = 8
    componentMocks.state.executionTime = 1.23
    componentMocks.state.error = null
    componentMocks.state.diagnostic = null
    componentMocks.state.isLoading = false
  })

  it("opens onboarding on first visit to /visualize", async () => {
    render(<Visualizer />)

    expect(await screen.findByText("Mock Onboarding Panel")).toBeInTheDocument()
  })

  it("does not reopen onboarding after it has been completed", () => {
    localStorage.setItem(Config.keys.onboarding, "completed")

    render(<Visualizer />)

    expect(screen.queryByText("Mock Onboarding Panel")).not.toBeInTheDocument()
  })

  it("loads saved custom code and parameters when switching to custom mode", async () => {
    const user = userEvent.setup()

    localStorage.setItem(
      Config.keys.customCode,
      "function customSolve(n) { return n }"
    )
    localStorage.setItem(
      Config.keys.customParams,
      JSON.stringify([{ name: "n", type: "number", defaultValue: 3 }])
    )

    render(<Visualizer />)

    expect(screen.getByRole("main")).toHaveAttribute("id", "main-content")

    await user.click(screen.getByRole("button", { name: "Choose Custom" }))

    expect(screen.getByTestId("selected-template")).toHaveTextContent("custom")
    expect(screen.getByTestId("editor-mode")).toHaveTextContent("custom")
    expect(screen.getByTestId("editor-code")).toHaveTextContent(
      "function customSolve(n) { return n }"
    )
    expect(screen.getByTestId("editor-params")).toHaveTextContent("n")
  })

  it("hydrates a shared visualization from the URL", async () => {
    const sharedSession = buildVisualizationSession(
      {
        selectedTemplate: "custom",
        code: "function sharedSolve(n) { return n }",
        customParams: [{ name: "n", type: "number", defaultValue: 4 }],
        parameters: [{ name: "n", value: "4" }],
        globals: [{ name: "", value: "" }],
        settings: {
          enableStepByStepAnimation: false,
          enableMemoization: true,
          executionSpeed: 2,
        },
      },
      {
        name: "Shared demo",
      }
    )

    window.history.pushState(
      {},
      "",
      `/visualize?rec=${encodeURIComponent(encodeVisualizationSession(sharedSession))}`
    )

    render(<Visualizer />)

    await waitFor(() =>
      expect(screen.getByTestId("selected-template")).toHaveTextContent(
        "custom"
      )
    )

    expect(screen.getByTestId("editor-code")).toHaveTextContent(
      "function sharedSolve(n) { return n }"
    )
    expect(componentMocks.state.setExecutionSpeed).toHaveBeenCalledWith(2)
    expect(componentMocks.state.clearExecution).toHaveBeenCalled()
    expect(componentMocks.state.executeWithArgs).toHaveBeenCalledWith(
      ["4"],
      [{ name: "", value: "" }],
      { animate: false }
    )
  })

  it("keeps the current visualization when the template changes and only clears it on explicit reset", async () => {
    const user = userEvent.setup()

    render(<Visualizer />)

    await user.click(screen.getByRole("button", { name: "Pick Node" }))
    expect(screen.getByText("Selected Node: fibonacci")).toBeInTheDocument()

    await user.click(screen.getByRole("button", { name: "Choose Factorial" }))
    expect(screen.getByText("Selected Node: fibonacci")).toBeInTheDocument()
    expect(componentMocks.state.clearExecution).not.toHaveBeenCalled()

    await user.click(screen.getByRole("button", { name: "Clear Execution" }))

    expect(componentMocks.state.clearExecution).toHaveBeenCalled()
    expect(
      screen.queryByText("Selected Node: fibonacci")
    ).not.toBeInTheDocument()
  }, 10_000)

  it("imports a workspace and reruns its visualization", async () => {
    const user = userEvent.setup()

    render(<Visualizer />)

    await user.click(screen.getByRole("button", { name: "Import Workspace" }))

    await waitFor(() =>
      expect(componentMocks.state.executeWithArgs).toHaveBeenCalledWith(
        ["5"],
        [{ name: "", value: "" }],
        { animate: false }
      )
    )
    expect(screen.getByTestId("selected-template")).toHaveTextContent(
      "factorial"
    )
    expect(screen.getByTestId("editor-code")).toHaveTextContent(
      "function factorial(n) { return n <= 1 ? 1 : n * factorial(n - 1) }"
    )
  })

  it("does not rerun imported workspace in a loop", async () => {
    const user = userEvent.setup()
    let resolveExecution!: () => void
    componentMocks.state.executeWithArgs.mockImplementation(
      () =>
        new Promise<void>((resolve) => {
          resolveExecution = () => resolve()
        })
    )

    render(<Visualizer />)

    await user.click(screen.getByRole("button", { name: "Import Workspace" }))

    await waitFor(() =>
      expect(componentMocks.state.executeWithArgs).toHaveBeenCalledTimes(1)
    )
    resolveExecution()
  })

  it("exports current editor inputs through workspace panel", async () => {
    const user = userEvent.setup()

    render(<Visualizer />)

    await user.click(screen.getByRole("button", { name: "Edit Inputs" }))
    await user.click(screen.getByRole("button", { name: "Export Workspace" }))

    const exportedSession = JSON.parse(
      screen.getByTestId("workspace-exported-json").textContent ?? "{}"
    )

    expect(exportedSession.parameters).toEqual([{ name: "n", value: "10" }])
  })

  it("shows the mobile collapsible panels and lets them toggle", async () => {
    const user = userEvent.setup()
    mockViewport({ isMobile: true, isDesktop: false })

    render(<Visualizer />)

    expect(await screen.findByText("Mock Onboarding Panel")).toBeInTheDocument()
    await user.click(screen.getByRole("button", { name: "Close Onboarding" }))

    expect(
      screen.getByRole("button", { name: /open editor/i })
    ).toBeInTheDocument()
    expect(
      screen.getByRole("button", { name: /open options/i })
    ).toBeInTheDocument()
    expect(
      screen.getByRole("button", { name: /open insights/i })
    ).toBeInTheDocument()
    expect(screen.queryByText("Mock Control Panel")).not.toBeInTheDocument()

    await user.click(screen.getByRole("button", { name: /open options/i }))
    expect(await screen.findByText("Mock Control Panel")).toBeInTheDocument()

    await user.click(screen.getByRole("button", { name: /close/i }))
    await waitFor(() =>
      expect(screen.queryByText("Mock Control Panel")).not.toBeInTheDocument()
    )
  })

  it("closes mobile editor dialog after execute", async () => {
    const user = userEvent.setup()
    mockViewport({ isMobile: true, isDesktop: false })

    render(<Visualizer />)

    expect(await screen.findByText("Mock Onboarding Panel")).toBeInTheDocument()
    await user.click(screen.getByRole("button", { name: "Close Onboarding" }))

    await user.click(screen.getByRole("button", { name: /open editor/i }))
    expect(await screen.findByRole("dialog")).toBeInTheDocument()

    await user.click(screen.getByRole("button", { name: "Execute" }))

    await waitFor(() =>
      expect(screen.queryByRole("dialog")).not.toBeInTheDocument()
    )
    expect(componentMocks.state.executeWithArgs).toHaveBeenCalledWith(
      ["10"],
      [{ name: "", value: "" }]
    )
  })

  it("opens node details modal on mobile instead of insights panel", async () => {
    const user = userEvent.setup()
    mockViewport({ isMobile: true, isDesktop: false })

    render(<Visualizer />)

    expect(await screen.findByText("Mock Onboarding Panel")).toBeInTheDocument()
    await user.click(screen.getByRole("button", { name: "Close Onboarding" }))

    expect(
      screen.queryByText("Selected Node: fibonacci")
    ).not.toBeInTheDocument()

    await user.click(screen.getByRole("button", { name: "Pick Node" }))

    expect(await screen.findByRole("dialog")).toBeInTheDocument()
    expect(screen.getByText("Selected Node: fibonacci")).toBeInTheDocument()
    expect(screen.queryByText("Mock Control Panel")).not.toBeInTheDocument()
  })

  it("opens the tablet insights sheet before onboarding reaches step 7", async () => {
    const user = userEvent.setup()
    mockViewport({ isMobile: false, isDesktop: false })

    render(<Visualizer />)

    expect(await screen.findByText("Mock Onboarding Panel")).toBeInTheDocument()
    expect(screen.queryByText("Controls and Insights")).not.toBeInTheDocument()

    await user.click(
      screen.getByRole("button", { name: "Advance Onboarding To Step 7" })
    )

    expect(await screen.findByText("Controls and Insights")).toBeInTheDocument()
    expect(screen.getByText("Mock Control Panel")).toBeInTheDocument()
    expect(screen.getByTestId("control-panel-canvas-view")).toHaveTextContent(
      "shown"
    )
  })

  it("closes the tablet insights sheet when going back from step 7 to step 6", async () => {
    const user = userEvent.setup()
    mockViewport({ isMobile: false, isDesktop: false })

    render(<Visualizer />)

    expect(await screen.findByText("Mock Onboarding Panel")).toBeInTheDocument()

    await user.click(
      screen.getByRole("button", { name: "Advance Onboarding To Step 7" })
    )
    expect(await screen.findByText("Controls and Insights")).toBeInTheDocument()

    fireEvent.click(screen.getByText("Return Onboarding To Step 6"))
    await waitFor(() =>
      expect(
        screen.queryByText("Controls and Insights")
      ).not.toBeInTheDocument()
    )
  })

  it("reopens the tablet insights sheet when returning to step 7 again", async () => {
    const user = userEvent.setup()
    mockViewport({ isMobile: false, isDesktop: false })

    render(<Visualizer />)

    expect(await screen.findByText("Mock Onboarding Panel")).toBeInTheDocument()

    await user.click(
      screen.getByRole("button", { name: "Advance Onboarding To Step 7" })
    )
    expect(await screen.findByText("Controls and Insights")).toBeInTheDocument()

    fireEvent.click(screen.getByText("Return Onboarding To Step 6"))
    await waitFor(() =>
      expect(
        screen.queryByText("Controls and Insights")
      ).not.toBeInTheDocument()
    )

    fireEvent.click(screen.getByText("Advance Onboarding To Step 7"))

    expect(await screen.findByText("Controls and Insights")).toBeInTheDocument()
  })

  it("does not allow the tablet insights sheet to close during onboarding", async () => {
    const user = userEvent.setup()
    mockViewport({ isMobile: false, isDesktop: false })

    render(<Visualizer />)

    expect(await screen.findByText("Mock Onboarding Panel")).toBeInTheDocument()

    await user.click(
      screen.getByRole("button", { name: "Advance Onboarding To Step 7" })
    )

    expect(await screen.findByText("Controls and Insights")).toBeInTheDocument()
    expect(
      screen.queryByRole("button", { name: /^close$/i })
    ).not.toBeInTheDocument()

    fireEvent.keyDown(screen.getByRole("dialog"), { key: "Escape" })

    expect(screen.getByText("Controls and Insights")).toBeInTheDocument()
  })

  it("renders execution diagnostics in the editor area when a run fails", () => {
    componentMocks.state.error = "Execution failed"
    componentMocks.state.diagnostic = {
      code: "runtime_error",
      title: "Execution failed at runtime",
      message:
        "The function threw an error while the sandbox was building the recursion trace.",
      suggestions: [],
    }

    render(<Visualizer />)

    expect(screen.getByText("Execution failed at runtime")).toBeInTheDocument()
    expect(
      screen.getByText(
        /The function threw an error while the sandbox was building the recursion trace/i
      )
    ).toBeInTheDocument()
  })

  it("clears stale execution diagnostics when the editor changes", async () => {
    const user = userEvent.setup()
    componentMocks.state.error = "Execution failed"
    componentMocks.state.diagnostic = {
      code: "runtime_error",
      title: "Execution failed at runtime",
      message:
        "The function threw an error while the sandbox was building the recursion trace.",
      suggestions: [],
    }

    render(<Visualizer />)

    await user.click(screen.getByRole("button", { name: "Edit Code" }))
    await user.click(screen.getByRole("button", { name: "Edit Inputs" }))

    expect(componentMocks.state.clearExecutionFeedback).toHaveBeenCalled()
  })

  it("collapses and reopens the left desktop sidebar with zero-width hidden state", async () => {
    const user = userEvent.setup()
    const { container } = render(<Visualizer />)

    const desktopGrid = container.querySelector(
      ".grid.min-h-0.flex-1"
    ) as HTMLElement
    expect(desktopGrid.style.gridTemplateColumns).toContain("356px")

    await user.click(
      screen.getByRole("button", { name: "Collapse left sidebar" })
    )

    expect(desktopGrid.style.gridTemplateColumns).toContain("0px")
    expect(
      screen.getByRole("button", { name: "Expand left sidebar" })
    ).toBeInTheDocument()

    await user.click(
      screen.getByRole("button", { name: "Expand left sidebar" })
    )

    expect(desktopGrid.style.gridTemplateColumns).toContain("356px")
  })

  it("collapses and reopens the right desktop sidebar from options control", async () => {
    const user = userEvent.setup()
    const { container } = render(<Visualizer />)

    const desktopGrid = container.querySelector(
      ".grid.min-h-0.flex-1"
    ) as HTMLElement
    expect(desktopGrid.style.gridTemplateColumns).toContain("336px")

    await user.click(
      screen.getByRole("button", { name: "Collapse Right Sidebar" })
    )

    expect(desktopGrid.style.gridTemplateColumns).toMatch(
      /356px minmax\(0,1fr\) 0px/
    )
    expect(
      screen.getByRole("button", { name: "Expand right sidebar" })
    ).toBeInTheDocument()

    await user.click(
      screen.getByRole("button", { name: "Expand right sidebar" })
    )

    expect(desktopGrid.style.gridTemplateColumns).toContain("336px")
  })
})
