// @vitest-environment jsdom

import { buildExecutionTree } from "@/utils"
import { fireEvent, render, screen } from "@testing-library/react"
import { describe, expect, it, vi } from "vitest"

import { VisualizationCanvas } from "@/components/visualize/canvas"

vi.mock("next-themes", () => ({
  useTheme: () => ({
    resolvedTheme: "light",
  }),
}))

vi.mock("@/components/ui/slider", () => ({
  Slider: ({
    value,
    onValueChange,
    min = 0,
    max = 100,
    step = 1,
    ...props
  }: {
    value?: number[]
    onValueChange?: (value: number[]) => void
    min?: number
    max?: number
    step?: number
  }) => (
    <input
      type="range"
      role="slider"
      value={value?.[0] ?? min}
      min={min}
      max={max}
      step={step}
      onChange={(event) => onValueChange?.([Number(event.currentTarget.value)])}
      {...props}
    />
  ),
}))

vi.mock("@/components/ui/tooltip", () => ({
  TooltipProvider: ({ children }: { children: React.ReactNode }) => (
    <>{children}</>
  ),
  Tooltip: ({ children }: { children: React.ReactNode }) => <>{children}</>,
  TooltipTrigger: ({ children }: { children: React.ReactNode }) => (
    <>{children}</>
  ),
  TooltipContent: ({ children }: { children: React.ReactNode }) => (
    <div>{children}</div>
  ),
}))

describe("VisualizationCanvas", () => {
  it("exposes timeline, status, and descriptive node button labels", () => {
    const trace = buildExecutionTree([
      { type: "call", functionName: "factorial", arguments: [2] },
      { type: "call", functionName: "factorial", arguments: [1] },
      { type: "return", functionName: "factorial", returnValue: 1 },
      { type: "return", functionName: "factorial", returnValue: 2 },
    ])
    const onNodeClick = vi.fn()
    const onStepChange = vi.fn()

    render(
      <VisualizationCanvas
        executionId={1}
        trace={trace}
        currentStep={trace.totalSteps - 1}
        onNodeClick={onNodeClick}
        onStepChange={onStepChange}
      />
    )

    expect(
      screen.getByRole("region", { name: "Recursion visualization" })
    ).toBeInTheDocument()
    expect(
      screen.getAllByRole("slider", { name: "Execution timeline" })
    ).toHaveLength(2)
    expect(screen.getByRole("status")).toHaveTextContent(
      "factorial(2) returns 2"
    )

    const currentNode = screen.getByRole("button", {
      name: /factorial\. Recursive call\. Arguments \[2\]\. Return value 2\. Depth 0\. Execution 1\. Current step\./i,
    })
    fireEvent.click(currentNode)

    expect(onNodeClick).toHaveBeenCalledWith(
      expect.objectContaining({
        functionName: "factorial",
        arguments: [2],
      })
    )
  }, 10_000)

  it("does not start canvas drag from node button presses", () => {
    const trace = buildExecutionTree([
      { type: "call", functionName: "factorial", arguments: [2] },
      { type: "call", functionName: "factorial", arguments: [1] },
      { type: "return", functionName: "factorial", returnValue: 1 },
      { type: "return", functionName: "factorial", returnValue: 2 },
    ])
    const onNodeClick = vi.fn()

    const { container } = render(
      <VisualizationCanvas
        executionId={1}
        trace={trace}
        currentStep={trace.totalSteps - 1}
        onNodeClick={onNodeClick}
        onStepChange={vi.fn()}
      />
    )

    const viewport = container.querySelector(
      "[aria-keyshortcuts]"
    ) as HTMLDivElement | null
    const nodeButton = screen.getByRole("button", {
      name: /factorial\. Recursive call\. Arguments \[2\]/i,
    })

    expect(viewport).not.toBeNull()

    const graphSurfaces = container.querySelectorAll(".will-change-transform")
    const graphSurface = graphSurfaces[1] as HTMLDivElement | undefined
    const initialTransform = graphSurface?.style.transform ?? ""

    fireEvent.pointerDown(nodeButton, {
      pointerId: 1,
      clientX: 100,
      clientY: 100,
    })
    fireEvent.pointerMove(viewport as HTMLDivElement, {
      pointerId: 1,
      clientX: 124,
      clientY: 118,
      timeStamp: 16,
    })
    fireEvent.pointerUp(viewport as HTMLDivElement, {
      pointerId: 1,
      clientX: 124,
      clientY: 118,
      timeStamp: 24,
    })
    expect(onNodeClick).not.toHaveBeenCalled()
    expect(graphSurface?.style.transform ?? "").toBe(initialTransform)

    fireEvent.click(nodeButton)

    expect(onNodeClick).toHaveBeenCalledTimes(1)
  })

  it("supports keyboard timeline shortcuts from the canvas viewport", () => {
    const trace = buildExecutionTree([
      { type: "call", functionName: "factorial", arguments: [3] },
      { type: "call", functionName: "factorial", arguments: [2] },
      { type: "return", functionName: "factorial", returnValue: 2 },
      { type: "return", functionName: "factorial", returnValue: 6 },
    ])
    const onStepChange = vi.fn()

    const { container } = render(
      <VisualizationCanvas
        executionId={1}
        trace={trace}
        currentStep={1}
        onNodeClick={vi.fn()}
        onStepChange={onStepChange}
      />
    )

    const viewport = container.querySelector(
      "[aria-keyshortcuts]"
    ) as HTMLDivElement | null

    expect(viewport).not.toBeNull()

    fireEvent.keyDown(viewport as HTMLDivElement, { key: "ArrowLeft" })
    fireEvent.keyDown(viewport as HTMLDivElement, { key: "ArrowRight" })
    fireEvent.keyDown(viewport as HTMLDivElement, { key: "Home" })
    fireEvent.keyDown(viewport as HTMLDivElement, { key: "End" })

    expect(onStepChange).toHaveBeenNthCalledWith(1, 0)
    expect(onStepChange).toHaveBeenNthCalledWith(2, 2)
    expect(onStepChange).toHaveBeenNthCalledWith(3, 0)
    expect(onStepChange).toHaveBeenNthCalledWith(4, trace.totalSteps - 1)
  })

  it("supports keyboard zoom shortcuts from the canvas viewport", () => {
    const trace = buildExecutionTree([
      { type: "call", functionName: "factorial", arguments: [3] },
      { type: "call", functionName: "factorial", arguments: [2] },
      { type: "return", functionName: "factorial", returnValue: 2 },
      { type: "return", functionName: "factorial", returnValue: 6 },
    ])

    const { container } = render(
      <VisualizationCanvas
        executionId={1}
        trace={trace}
        currentStep={1}
        onNodeClick={vi.fn()}
        onStepChange={vi.fn()}
      />
    )

    const viewport = container.querySelector(
      "[aria-keyshortcuts]"
    ) as HTMLDivElement | null

    expect(viewport).not.toBeNull()

    fireEvent.keyDown(viewport as HTMLDivElement, { key: "+" })
    fireEvent.keyDown(viewport as HTMLDivElement, { key: "-" })
    fireEvent.keyDown(viewport as HTMLDivElement, { key: "0" })

    const graphSurfaces = container.querySelectorAll(".will-change-transform")
    const graphSurface = graphSurfaces[1] as HTMLDivElement | undefined

    expect(graphSurface).toBeDefined()
    expect(graphSurface?.style.transform).toContain("scale(")
  })

  it("shows mobile viewport controls for zoom and reset", () => {
    const trace = buildExecutionTree([
      { type: "call", functionName: "factorial", arguments: [3] },
      { type: "call", functionName: "factorial", arguments: [2] },
      { type: "return", functionName: "factorial", returnValue: 2 },
      { type: "return", functionName: "factorial", returnValue: 6 },
    ])
    const ResizeObserverMock = class {
      observe() {
        const entry = {
          contentRect: {
            width: 360,
            height: 640,
          },
        } as ResizeObserverEntry

        ;(
          this as unknown as {
            callback: (entries: ResizeObserverEntry[]) => void
          }
        ).callback([entry])
      }

      disconnect() {}

      constructor(
        private readonly callback: (entries: ResizeObserverEntry[]) => void
      ) {}
    }
    const originalResizeObserver = window.ResizeObserver
    window.ResizeObserver = ResizeObserverMock as typeof ResizeObserver

    try {
      const { container } = render(
        <div style={{ width: 360 }}>
          <VisualizationCanvas
            executionId={1}
            trace={trace}
            currentStep={1}
            onNodeClick={vi.fn()}
            onStepChange={vi.fn()}
          />
        </div>
      )

      expect(
        screen.getByRole("button", { name: "Zoom in canvas" })
      ).toBeInTheDocument()
      expect(
        screen.getByRole("button", { name: "Zoom out canvas" })
      ).toBeInTheDocument()
      expect(
        screen.getByRole("button", { name: "Reset canvas view" })
      ).toBeInTheDocument()

      const buttons = screen.getAllByRole("button", { name: "Zoom in canvas" })
      fireEvent.click(buttons.at(-1) as HTMLButtonElement)

      const graphSurfaces = container.querySelectorAll(".will-change-transform")
      const graphSurface = graphSurfaces[1] as HTMLDivElement | undefined

      expect(graphSurface?.style.transform).toContain("scale(")
    } finally {
      window.ResizeObserver = originalResizeObserver
    }
  })

  it("can hide the canvas grid pattern", () => {
    const trace = buildExecutionTree([
      { type: "call", functionName: "factorial", arguments: [2] },
      { type: "return", functionName: "factorial", returnValue: 2 },
    ])

    const { container } = render(
      <VisualizationCanvas
        executionId={1}
        trace={trace}
        currentStep={trace.totalSteps - 1}
        showGridPattern={false}
        readOnly
        onNodeClick={vi.fn()}
        onStepChange={vi.fn()}
      />
    )

    const viewport = container.querySelector(
      "[aria-describedby]"
    ) as HTMLDivElement | null

    expect(viewport).not.toBeNull()
    expect(viewport?.style.backgroundImage).toBe("none")
  })

  it("can use transparent background while keeping grid pattern", () => {
    const trace = buildExecutionTree([
      { type: "call", functionName: "factorial", arguments: [2] },
      { type: "return", functionName: "factorial", returnValue: 2 },
    ])

    const { container } = render(
      <VisualizationCanvas
        executionId={1}
        trace={trace}
        currentStep={trace.totalSteps - 1}
        showGridPattern
        backgroundStyle="transparent"
        readOnly
        onNodeClick={vi.fn()}
        onStepChange={vi.fn()}
      />
    )

    const viewport = container.querySelector(
      "[aria-describedby]"
    ) as HTMLDivElement | null

    expect(viewport).not.toBeNull()
    expect(viewport?.style.backgroundColor).toBe("transparent")
    expect(viewport?.style.backgroundImage).not.toBe("none")
  })

  it("enables replay only after execution reaches the final step", () => {
    const trace = buildExecutionTree([
      { type: "call", functionName: "factorial", arguments: [2] },
      { type: "call", functionName: "factorial", arguments: [1] },
      { type: "return", functionName: "factorial", returnValue: 1 },
      { type: "return", functionName: "factorial", returnValue: 2 },
    ])
    const onStepChange = vi.fn()
    const onReplay = vi.fn()

    const { rerender } = render(
      <VisualizationCanvas
        executionId={1}
        trace={trace}
        currentStep={1}
        onReplay={onReplay}
        onNodeClick={vi.fn()}
        onStepChange={onStepChange}
      />
    )

    screen
      .getAllByRole("button", { name: "Replay visualization animation" })
      .forEach((button) => expect(button).toBeDisabled())

    rerender(
      <VisualizationCanvas
        executionId={1}
        trace={trace}
        currentStep={trace.totalSteps - 1}
        onReplay={onReplay}
        onNodeClick={vi.fn()}
        onStepChange={onStepChange}
      />
    )

    const replayButton = screen.getAllByRole("button", {
      name: "Replay visualization animation",
    })[0]
    expect(replayButton).not.toBeDisabled()

    fireEvent.click(replayButton)
    expect(onReplay).toHaveBeenCalledTimes(1)
  })
})
