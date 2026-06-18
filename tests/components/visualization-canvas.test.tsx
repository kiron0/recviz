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
      '[aria-keyshortcuts="ArrowLeft ArrowRight Home End"]'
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
})
