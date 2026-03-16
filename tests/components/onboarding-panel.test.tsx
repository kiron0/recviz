// @vitest-environment jsdom

import { cleanup, render, screen, waitFor } from "@testing-library/react"
import userEvent from "@testing-library/user-event"
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest"

import { OnboardingPanel } from "@/components/visualize/onboarding-panel"

const originalGetBoundingClientRect =
  HTMLElement.prototype.getBoundingClientRect
const originalMatchMedia = window.matchMedia

describe("OnboardingPanel", () => {
  beforeEach(() => {
    HTMLElement.prototype.getBoundingClientRect = function () {
      const target = this.getAttribute("data-onboarding-target")

      if (target === "template-selector") {
        return {
          width: 280,
          height: 88,
          top: 40,
          left: 32,
          right: 312,
          bottom: 128,
          x: 32,
          y: 40,
          toJSON: () => ({}),
        } as DOMRect
      }

      if (target === "execute-button") {
        return {
          width: 160,
          height: 52,
          top: 420,
          left: 80,
          right: 240,
          bottom: 472,
          x: 80,
          y: 420,
          toJSON: () => ({}),
        } as DOMRect
      }

      if (target === "global-variables") {
        return {
          width: 300,
          height: 180,
          top: 120,
          left: 32,
          right: 332,
          bottom: 300,
          x: 32,
          y: 120,
          toJSON: () => ({}),
        } as DOMRect
      }

      if (target === "function-code") {
        return {
          width: 300,
          height: 240,
          top: 320,
          left: 32,
          right: 332,
          bottom: 560,
          x: 32,
          y: 320,
          toJSON: () => ({}),
        } as DOMRect
      }

      if (target === "parameters") {
        return {
          width: 300,
          height: 180,
          top: 580,
          left: 32,
          right: 332,
          bottom: 760,
          x: 32,
          y: 580,
          toJSON: () => ({}),
        } as DOMRect
      }

      if (target === "canvas-timeline") {
        return {
          width: 720,
          height: 120,
          top: 20,
          left: 340,
          right: 1060,
          bottom: 140,
          x: 340,
          y: 20,
          toJSON: () => ({}),
        } as DOMRect
      }

      if (target === "options-panel") {
        return {
          width: 300,
          height: 260,
          top: 24,
          left: 1120,
          right: 1420,
          bottom: 284,
          x: 1120,
          y: 24,
          toJSON: () => ({}),
        } as DOMRect
      }

      if (target === "comparison-panel") {
        return {
          width: 300,
          height: 260,
          top: 120,
          left: 1120,
          right: 1420,
          bottom: 380,
          x: 1120,
          y: 120,
          toJSON: () => ({}),
        } as DOMRect
      }

      if (target === "workspace-panel") {
        return {
          width: 300,
          height: 260,
          top: 400,
          left: 1120,
          right: 1420,
          bottom: 660,
          x: 1120,
          y: 400,
          toJSON: () => ({}),
        } as DOMRect
      }

      if (target === "execution-stats") {
        return {
          width: 300,
          height: 200,
          top: 680,
          left: 1120,
          right: 1420,
          bottom: 880,
          x: 1120,
          y: 680,
          toJSON: () => ({}),
        } as DOMRect
      }

      if (target === "state-analysis") {
        return {
          width: 300,
          height: 240,
          top: 900,
          left: 1120,
          right: 1420,
          bottom: 1140,
          x: 1120,
          y: 900,
          toJSON: () => ({}),
        } as DOMRect
      }

      if (target === "node-details-empty") {
        return {
          width: 300,
          height: 220,
          top: 1160,
          left: 1120,
          right: 1420,
          bottom: 1380,
          x: 1120,
          y: 1160,
          toJSON: () => ({}),
        } as DOMRect
      }

      return {
        width: 120,
        height: 40,
        top: 0,
        left: 0,
        right: 120,
        bottom: 40,
        x: 0,
        y: 0,
        toJSON: () => ({}),
      } as DOMRect
    }
  })

  afterEach(() => {
    cleanup()
    HTMLElement.prototype.getBoundingClientRect = originalGetBoundingClientRect
    window.matchMedia = originalMatchMedia
  })

  it("renders the spotlight walkthrough and advances through steps", async () => {
    const user = userEvent.setup()
    const onOpenChange = vi.fn()
    const onComplete = vi.fn()
    const onStepChange = vi.fn()

    render(
      <>
        <div data-onboarding-target="template-selector" />
        <div data-onboarding-target="global-variables" />
        <div data-onboarding-target="function-code" />
        <div data-onboarding-target="parameters" />
        <div data-onboarding-target="execute-button" />
        <div data-onboarding-target="canvas-timeline" />
        <div data-onboarding-target="options-panel" />
        <div data-onboarding-target="comparison-panel" />
        <div data-onboarding-target="workspace-panel" />
        <div data-onboarding-target="execution-stats" />
        <div data-onboarding-target="state-analysis" />
        <div data-onboarding-target="node-details-empty" />
        <OnboardingPanel
          open
          onOpenChange={onOpenChange}
          onComplete={onComplete}
          onStepChange={onStepChange}
        />
      </>
    )

    await screen.findByRole("dialog")

    expect(onStepChange).toHaveBeenCalledWith(0)
    expect(screen.getByText("Step 1 / 12")).toBeInTheDocument()
    expect(screen.getByText("Choose a starting point")).toBeInTheDocument()
    expect(screen.getByTestId("onboarding-spotlight")).toHaveAttribute(
      "data-shape",
      "rounded"
    )

    await user.click(screen.getByRole("button", { name: "Next" }))

    await waitFor(() => {
      expect(screen.getByText("Wire any shared inputs")).toBeInTheDocument()
    })
    expect(onStepChange).toHaveBeenCalledWith(1)

    await user.click(screen.getByRole("button", { name: "Next" }))
    await waitFor(() => {
      expect(
        screen.getByText("Edit the recursive function")
      ).toBeInTheDocument()
    })

    await user.click(screen.getByRole("button", { name: "Next" }))
    await waitFor(() => {
      expect(screen.getByText("Set the call parameters")).toBeInTheDocument()
    })

    await user.click(screen.getByRole("button", { name: "Next" }))
    await waitFor(() => {
      expect(screen.getByText("Execute when you are ready")).toBeInTheDocument()
    })

    expect(screen.getByTestId("onboarding-spotlight")).toHaveAttribute(
      "data-shape",
      "circle"
    )

    for (let step = 0; step < 7; step += 1) {
      await user.click(screen.getByRole("button", { name: "Next" }))
    }

    expect(screen.getByText("Inspect individual nodes")).toBeInTheDocument()
    expect(
      screen.getByRole("button", { name: "Start exploring" })
    ).toBeInTheDocument()

    await user.click(screen.getByRole("button", { name: "Start exploring" }))

    expect(onComplete).toHaveBeenCalledTimes(1)
    expect(onOpenChange).toHaveBeenCalledWith(false)
  }, 10000)

  it("lets the user skip the walkthrough immediately", async () => {
    const user = userEvent.setup()
    const onOpenChange = vi.fn()
    const onComplete = vi.fn()

    render(
      <>
        <div data-onboarding-target="template-selector" />
        <div data-onboarding-target="global-variables" />
        <OnboardingPanel
          open
          onOpenChange={onOpenChange}
          onComplete={onComplete}
        />
      </>
    )

    await screen.findByRole("dialog")
    await user.click(screen.getByRole("button", { name: "Skip tour" }))

    expect(onComplete).toHaveBeenCalledTimes(1)
    expect(onOpenChange).toHaveBeenCalledWith(false)
  })

  it("renders a step-by-step dialog on mobile", async () => {
    window.matchMedia = vi.fn().mockImplementation((query: string) => ({
      matches: query === "(max-width: 767px)",
      media: query,
      onchange: null,
      addListener: vi.fn(),
      removeListener: vi.fn(),
      addEventListener: vi.fn(),
      removeEventListener: vi.fn(),
      dispatchEvent: vi.fn(),
    }))

    const user = userEvent.setup()
    const onOpenChange = vi.fn()
    const onComplete = vi.fn()

    render(
      <OnboardingPanel
        open
        onOpenChange={onOpenChange}
        onComplete={onComplete}
      />
    )

    await screen.findByRole("dialog")

    expect(screen.getByText("Step 1 / 12")).toBeInTheDocument()
    expect(screen.getByText("Choose a starting point")).toBeInTheDocument()
    expect(screen.getByText("Code and inputs")).toBeInTheDocument()
    expect(
      screen.getByText("Code and inputs panel from the bottom navigation.")
    ).toBeInTheDocument()
    expect(screen.queryByTestId("onboarding-spotlight")).not.toBeInTheDocument()
    expect(screen.getByRole("button", { name: "Next" })).toBeInTheDocument()
    expect(
      screen.getByRole("button", { name: "Back" })
    ).toBeDisabled()

    await user.click(screen.getByRole("button", { name: "Next" }))
    expect(screen.getByText("Wire any shared inputs")).toBeInTheDocument()

    for (let step = 0; step < 10; step += 1) {
      await user.click(screen.getByRole("button", { name: "Next" }))
    }

    expect(screen.getByText("Inspect individual nodes")).toBeInTheDocument()
    expect(
      screen.getByRole("button", { name: "Start exploring" })
    ).toBeInTheDocument()

    await user.click(screen.getByRole("button", { name: "Start exploring" }))

    expect(onComplete).toHaveBeenCalledTimes(1)
    expect(onOpenChange).toHaveBeenCalledWith(false)
  })

  it("notifies the parent before step 7 becomes active", async () => {
    const user = userEvent.setup()
    const onStepChange = vi.fn()

    render(
      <>
        <div data-onboarding-target="template-selector" />
        <div data-onboarding-target="global-variables" />
        <div data-onboarding-target="function-code" />
        <div data-onboarding-target="parameters" />
        <div data-onboarding-target="execute-button" />
        <div data-onboarding-target="canvas-timeline" />
        <div data-onboarding-target="options-panel" />
        <OnboardingPanel
          open
          onOpenChange={vi.fn()}
          onComplete={vi.fn()}
          onStepChange={onStepChange}
        />
      </>
    )

    await screen.findByRole("dialog")

    for (let step = 0; step < 5; step += 1) {
      await user.click(screen.getByRole("button", { name: "Next" }))
    }

    await waitFor(() => {
      expect(
        screen.getByText("Navigate the visualization")
      ).toBeInTheDocument()
    })

    await user.click(screen.getByRole("button", { name: "Next" }))
    await waitFor(() => {
      expect(
        screen.getByText("Adjust playback and help options")
      ).toBeInTheDocument()
    })
    expect(onStepChange).toHaveBeenCalledWith(6)
  })

  it("waits for the pre-step hook before advancing", async () => {
    const user = userEvent.setup()
    let resumeTransition!: () => void
    const onBeforeStepChange = vi.fn(
      () =>
        new Promise<void>((resolve) => {
          resumeTransition = resolve
        })
    )

    render(
      <>
        <div data-onboarding-target="template-selector" />
        <div data-onboarding-target="global-variables" />
        <OnboardingPanel
          open
          onOpenChange={vi.fn()}
          onComplete={vi.fn()}
          onBeforeStepChange={onBeforeStepChange}
        />
      </>
    )

    await screen.findByRole("dialog")
    await user.click(screen.getByRole("button", { name: "Next" }))

    expect(onBeforeStepChange).toHaveBeenCalledWith(1, 0)
    expect(screen.getByText("Choose a starting point")).toBeInTheDocument()
    expect(screen.getByRole("button", { name: "Next" })).toBeDisabled()

    resumeTransition()

    await waitFor(() => {
      expect(screen.getByText("Wire any shared inputs")).toBeInTheDocument()
    })
  })
})
