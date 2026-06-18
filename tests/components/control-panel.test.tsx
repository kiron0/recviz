// @vitest-environment jsdom

import { fireEvent, render, screen } from "@testing-library/react"
import userEvent from "@testing-library/user-event"
import { beforeEach, describe, expect, it, vi } from "vitest"

import { ControlPanel } from "@/components/visualize/control-panel"

const themeMocks = {
  setTheme: vi.fn(),
}

vi.mock("next-themes", () => ({
  useTheme: () => ({
    resolvedTheme: "light",
    setTheme: themeMocks.setTheme,
  }),
}))

vi.mock("@/components/visualize/help-panel", () => ({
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

  it("renders the options panel", () => {
    render(
      <ControlPanel
        executionSpeed={1.5}
        onSpeedChange={vi.fn()}
        onOpenOnboarding={vi.fn()}
        enableStepByStepAnimation
        onStepByStepAnimationToggle={vi.fn()}
        enableMemoization={false}
        onMemoizationToggle={vi.fn()}
      />
    )

    expect(screen.getByText("1.5x")).toBeInTheDocument()
    expect(screen.getByRole("region", { name: "Options" })).toBeInTheDocument()
    expect(screen.queryByText("Execution Stats")).not.toBeInTheDocument()
    expect(screen.getByText("Help panel closed")).toBeInTheDocument()
  })

  it("wires switches, theme toggle, slider, help button, and tour button interactions", async () => {
    const user = userEvent.setup()
    const onSpeedChange = vi.fn()
    const onStepByStepAnimationToggle = vi.fn()
    const onMemoizationToggle = vi.fn()
    const onOpenOnboarding = vi.fn()
    const onCanvasViewportAction = vi.fn()

    render(
      <ControlPanel
        executionSpeed={1}
        onSpeedChange={onSpeedChange}
        onOpenOnboarding={onOpenOnboarding}
        enableStepByStepAnimation
        onStepByStepAnimationToggle={onStepByStepAnimationToggle}
        enableMemoization={false}
        onMemoizationToggle={onMemoizationToggle}
        hasVisualization
        onCanvasViewportAction={onCanvasViewportAction}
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

    await user.click(
      screen.getByRole("button", { name: "Open onboarding tour" })
    )
    expect(onOpenOnboarding).toHaveBeenCalledTimes(1)

    await user.click(screen.getByRole("button", { name: "Zoom in canvas" }))
    await user.click(screen.getByRole("button", { name: "Zoom out canvas" }))
    await user.click(
      screen.getByRole("button", { name: "Fit canvas to screen" })
    )
    expect(onCanvasViewportAction).toHaveBeenNthCalledWith(1, "zoom-in")
    expect(onCanvasViewportAction).toHaveBeenNthCalledWith(2, "zoom-out")
    expect(onCanvasViewportAction).toHaveBeenNthCalledWith(3, "fit")
  })

  it("disables the speed slider when step animation is turned off", () => {
    render(
      <ControlPanel
        executionSpeed={1}
        onSpeedChange={vi.fn()}
        onOpenOnboarding={vi.fn()}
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

  it("disables canvas viewport buttons when no visualization exists", () => {
    render(
      <ControlPanel
        executionSpeed={1}
        onSpeedChange={vi.fn()}
        onOpenOnboarding={vi.fn()}
        enableStepByStepAnimation
        onStepByStepAnimationToggle={vi.fn()}
        enableMemoization={false}
        onMemoizationToggle={vi.fn()}
      />
    )

    expect(
      screen.getByRole("button", { name: "Zoom in canvas" })
    ).toBeDisabled()
    expect(
      screen.getByRole("button", { name: "Zoom out canvas" })
    ).toBeDisabled()
    expect(
      screen.getByRole("button", { name: "Fit canvas to screen" })
    ).toBeDisabled()
  })
})
