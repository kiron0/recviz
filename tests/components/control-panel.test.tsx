// @vitest-environment jsdom

import { fireEvent, render, screen } from "@testing-library/react"
import userEvent from "@testing-library/user-event"
import { beforeEach, describe, expect, it, vi } from "vitest"

import { ControlPanel } from "@/components/recviz/control-panel"

const themeMocks = {
  setTheme: vi.fn(),
}

vi.mock("next-themes", () => ({
  useTheme: () => ({
    resolvedTheme: "light",
    setTheme: themeMocks.setTheme,
  }),
}))

vi.mock("@/components/recursion-visualizer/help-panel", () => ({
  HelpPanel: ({
    open,
  }: {
    open: boolean
    onOpenChange: (open: boolean) => void
  }) => <div>{open ? "Help panel open" : "Help panel closed"}</div>,
}))

vi.mock("@/components/ui/switch", () => ({
  Switch: ({
    checked,
    onCheckedChange,
    id,
    ...props
  }: {
    checked?: boolean
    onCheckedChange?: (checked: boolean) => void
    id?: string
  }) => (
    <button
      type="button"
      role="switch"
      id={id}
      aria-checked={checked}
      onClick={() => onCheckedChange?.(!checked)}
      {...props}
    />
  ),
}))

vi.mock("@/components/ui/slider", () => ({
  Slider: ({
    value,
    onValueChange,
    disabled,
    min = 0,
    max = 100,
    step = 1,
    ...props
  }: {
    value?: number[]
    onValueChange?: (value: number[]) => void
    disabled?: boolean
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
      disabled={disabled}
      onChange={(event) => onValueChange?.([Number(event.currentTarget.value)])}
      {...props}
    />
  ),
}))

describe("ControlPanel", () => {
  beforeEach(() => {
    themeMocks.setTheme.mockReset()
  })

  it("renders execution stats and formatted result", () => {
    render(
      <ControlPanel
        totalSteps={18}
        executionSpeed={1.5}
        onSpeedChange={vi.fn()}
        result="done"
        executionTime={12.345}
        memoHits={4}
        totalCalls={10}
        maxDepth={5}
        enableStepByStepAnimation
        onStepByStepAnimationToggle={vi.fn()}
        enableMemoization={false}
        onMemoizationToggle={vi.fn()}
      />
    )

    expect(screen.getByText("Execution Stats")).toBeInTheDocument()
    expect(screen.getByText("10")).toBeInTheDocument()
    expect(screen.getByText("4")).toBeInTheDocument()
    expect(screen.getByText("5")).toBeInTheDocument()
    expect(screen.getByText("12.35ms")).toBeInTheDocument()
    expect(screen.getByText("18")).toBeInTheDocument()
    expect(screen.getByText('"done"')).toBeInTheDocument()
    expect(screen.getByText("1.5x")).toBeInTheDocument()
    expect(screen.getByRole("region", { name: "Options" })).toBeInTheDocument()
    expect(
      screen.getByRole("region", { name: "Execution Stats" })
    ).toBeInTheDocument()
  })

  it("wires switches, theme toggle, slider, and help button interactions", async () => {
    const user = userEvent.setup()
    const onSpeedChange = vi.fn()
    const onStepByStepAnimationToggle = vi.fn()
    const onMemoizationToggle = vi.fn()

    render(
      <ControlPanel
        totalSteps={0}
        executionSpeed={1}
        onSpeedChange={onSpeedChange}
        result={null}
        executionTime={0}
        memoHits={0}
        totalCalls={0}
        maxDepth={0}
        enableStepByStepAnimation
        onStepByStepAnimationToggle={onStepByStepAnimationToggle}
        enableMemoization={false}
        onMemoizationToggle={onMemoizationToggle}
      />
    )

    const switches = screen.getAllByRole("switch")
    await user.click(switches[0]!)
    await user.click(switches[1]!)

    expect(onStepByStepAnimationToggle).toHaveBeenCalledWith(false)
    expect(onMemoizationToggle).toHaveBeenCalledWith(true)

    await user.click(
      screen.getByRole("button", { name: "Switch to dark theme" })
    )
    expect(themeMocks.setTheme).toHaveBeenCalledWith("dark")

    fireEvent.change(screen.getByRole("slider", { name: "Animation Speed" }), {
      target: { value: "2.5" },
    })
    expect(onSpeedChange).toHaveBeenCalledWith(2.5)

    await user.click(screen.getByRole("button", { name: "Open help" }))
    expect(screen.getByText("Help panel open")).toBeInTheDocument()
  })

  it("disables the speed slider when step animation is turned off", () => {
    render(
      <ControlPanel
        totalSteps={0}
        executionSpeed={1}
        onSpeedChange={vi.fn()}
        result={null}
        executionTime={0}
        memoHits={0}
        totalCalls={0}
        maxDepth={0}
        enableStepByStepAnimation={false}
        onStepByStepAnimationToggle={vi.fn()}
        enableMemoization={false}
        onMemoizationToggle={vi.fn()}
      />
    )

    expect(
      screen.getByRole("slider", { name: "Animation Speed" })
    ).toBeDisabled()
  })
})
