// @vitest-environment jsdom

import { Config } from "@/config"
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

vi.mock("@/components/visualize/onboarding-panel", () => ({
  OnboardingPanel: ({
    open,
  }: {
    open: boolean
    onOpenChange: (open: boolean) => void
    onComplete: () => void
  }) => <div>{open ? "Onboarding panel open" : "Onboarding panel closed"}</div>,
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
    localStorage.clear()
  })

  it("renders the options panel", () => {
    render(
      <ControlPanel
        executionSpeed={1.5}
        onSpeedChange={vi.fn()}
        enableStepByStepAnimation
        onStepByStepAnimationToggle={vi.fn()}
        enableMemoization={false}
        onMemoizationToggle={vi.fn()}
      />
    )

    expect(screen.getByText("1.5x")).toBeInTheDocument()
    expect(screen.getByRole("region", { name: "Options" })).toBeInTheDocument()
    expect(screen.queryByText("Execution Stats")).not.toBeInTheDocument()
    expect(screen.getByText("Onboarding panel open")).toBeInTheDocument()
  })

  it("wires switches, theme toggle, slider, help button, and tour button interactions", async () => {
    const user = userEvent.setup()
    const onSpeedChange = vi.fn()
    const onStepByStepAnimationToggle = vi.fn()
    const onMemoizationToggle = vi.fn()

    render(
      <ControlPanel
        executionSpeed={1}
        onSpeedChange={onSpeedChange}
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

    await user.click(
      screen.getByRole("button", { name: "Open onboarding tour" })
    )
    expect(screen.getByText("Onboarding panel open")).toBeInTheDocument()
  })

  it("disables the speed slider when step animation is turned off", () => {
    render(
      <ControlPanel
        executionSpeed={1}
        onSpeedChange={vi.fn()}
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

  it("does not auto-open onboarding after it has been completed", () => {
    localStorage.setItem(Config.keys.onboarding, "completed")

    render(
      <ControlPanel
        executionSpeed={1}
        onSpeedChange={vi.fn()}
        enableStepByStepAnimation
        onStepByStepAnimationToggle={vi.fn()}
        enableMemoization={false}
        onMemoizationToggle={vi.fn()}
      />
    )

    expect(screen.getByText("Onboarding panel closed")).toBeInTheDocument()
  })
})
