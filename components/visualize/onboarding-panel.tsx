"use client"

import * as React from "react"
import { createPortal } from "react-dom"

import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"

type SpotlightShape = "rounded" | "circle"
type CalloutPlacement = "top" | "right" | "bottom" | "left"

type OnboardingStep = {
  title: string
  description: string
  highlights: string[]
  targetSelectors: string[]
  shape: SpotlightShape
}

const PANEL_WIDTH = 340
const PANEL_GAP = 20
const VIEWPORT_PADDING = 16
const SPOTLIGHT_PADDING = 12
const DEFAULT_PANEL_HEIGHT = 420

const ONBOARDING_STEPS: OnboardingStep[] = [
  {
    title: "Choose a starting point",
    description:
      "Start with a built-in template, or switch to Custom before you shape the inputs for the first run.",
    highlights: [
      "Fibonacci and Factorial give you a quick first trace.",
      "Template changes now update the draft only until you click Execute.",
      "Global variables let you pass arrays, strings, and lookup tables into recursive code.",
    ],
    targetSelectors: ['[data-onboarding-target="template-selector"]'],
    shape: "rounded",
  },
  {
    title: "Wire any shared inputs",
    description:
      "Use global read-only variables for arrays, strings, or lookup tables that your recursive function reads without receiving them as direct parameters.",
    highlights: [
      "These values are injected once for the current draft and run.",
      "This is the right place for memo tables, source arrays, and helper maps.",
      "Leave rows empty if the template does not need extra shared state.",
    ],
    targetSelectors: ['[data-onboarding-target="global-variables"]'],
    shape: "rounded",
  },
  {
    title: "Edit the recursive function",
    description:
      "This editor is the source of truth for the run. Adjust base cases, recursive branches, and return values here before you execute.",
    highlights: [
      "Format cleans up the current function body without changing the inputs.",
      "Custom mode can detect parameter names directly from the function signature.",
      "Validation catches syntax and argument parsing issues before execution starts.",
    ],
    targetSelectors: ['[data-onboarding-target="function-code"]'],
    shape: "rounded",
  },
  {
    title: "Set the call parameters",
    description:
      "These inputs become the arguments for the function call you are about to visualize.",
    highlights: [
      "Built-in templates provide typed defaults so you can run immediately.",
      "Custom mode lets you change the type of each detected parameter.",
      "Changing values here updates the next run without touching the current visualization.",
    ],
    targetSelectors: ['[data-onboarding-target="parameters"]'],
    shape: "rounded",
  },
  {
    title: "Execute when you are ready",
    description:
      "The run starts only from this action area. That keeps the current visualization stable while you edit templates or inputs.",
    highlights: [
      "Execute builds the recursion trace and unlocks the graph panels.",
      "Clear removes the active run without deleting your draft.",
      "Validation keeps this button disabled until the current code and inputs are valid.",
    ],
    targetSelectors: [
      '[data-onboarding-target="execute-button"]',
      '[data-onboarding-target="execution-actions"]',
    ],
    shape: "circle",
  },
  {
    title: "Navigate the visualization",
    description:
      "This canvas becomes the main playback surface after execution. Scrub the timeline, pan the tree, and click nodes to inspect them.",
    highlights: [
      "Use First, Previous, Next, and Last to jump through the trace.",
      "The slider scrubs directly to any execution step.",
      "When the canvas is focused, Left and Right arrows move one step and Home or End jump to the ends.",
    ],
    targetSelectors: [
      '[data-onboarding-target="canvas-timeline"]',
      '[data-onboarding-target="visualization-canvas"]',
    ],
    shape: "rounded",
  },
  {
    title: "Adjust playback and help options",
    description:
      "This panel controls animation speed, memoization, theme, and access to help or the tour itself.",
    highlights: [
      "Step-by-step animation slows the trace down so you can follow each event.",
      "Memoization changes the execution behavior for the next run, not the current one.",
      "You can reopen this walkthrough anytime from the Tour button in Options.",
    ],
    targetSelectors: ['[data-onboarding-target="options-panel"]'],
    shape: "rounded",
  },
  {
    title: "Compare memoized and plain runs",
    description:
      "Comparison mode reruns the same inputs with and without memoization so you can measure the difference directly.",
    highlights: [
      "Use it when a template can benefit from caching repeated recursive calls.",
      "The comparison summary shows savings in calls, steps, and execution cost.",
      "Run the template once first so the comparison uses the same draft and inputs.",
    ],
    targetSelectors: [
      '[data-onboarding-target="comparison-panel"]',
      '[data-onboarding-target="insights-sidebar"]',
    ],
    shape: "rounded",
  },
  {
    title: "Save, export, and share runs",
    description:
      "Workspace tools keep useful runs around after execution so you can reload them, export them, or share them with someone else.",
    highlights: [
      "Workspace tools save named runs, export JSON, and generate share links.",
      "Import lets you restore a saved snapshot back into the editor and canvas.",
      "Load restores inputs, settings, and reruns the selected saved session.",
    ],
    targetSelectors: [
      '[data-onboarding-target="workspace-panel"]',
      '[data-onboarding-target="insights-sidebar"]',
    ],
    shape: "rounded",
  },
  {
    title: "Read the execution summary",
    description:
      "After a run finishes, this panel summarizes what happened without making you inspect every node manually.",
    highlights: [
      "Use total calls, steps, depth, and memo hits to estimate recursion cost.",
      "Execution time gives you a quick performance signal for the current input.",
      "The result field reflects the final returned value of the run.",
    ],
    targetSelectors: [
      '[data-onboarding-target="execution-stats"]',
      '[data-onboarding-target="insights-sidebar"]',
    ],
    shape: "rounded",
  },
  {
    title: "Inspect the runtime state",
    description:
      "State analysis tracks what the call stack and memo table look like at each point on the timeline.",
    highlights: [
      "Step through the trace to see frames appear and unwind over time.",
      "When memoization is enabled, cached entries and hit counts show up here.",
      "This panel is useful when you want to understand why repeated calls disappear.",
    ],
    targetSelectors: [
      '[data-onboarding-target="state-analysis"]',
      '[data-onboarding-target="insights-sidebar"]',
    ],
    shape: "rounded",
  },
  {
    title: "Inspect individual nodes",
    description:
      "Node details explain one selected call at a time so you can connect the graph with exact arguments and return values.",
    highlights: [
      "Click any node in the canvas to populate this panel.",
      "You can inspect depth, execution order, child-call count, and return value.",
      "Use it together with the timeline to follow how one branch evolves.",
    ],
    targetSelectors: [
      '[data-onboarding-target="node-details"]',
      '[data-onboarding-target="node-details-empty"]',
      '[data-onboarding-target="insights-sidebar"]',
    ],
    shape: "rounded",
  },
]

interface OnboardingPanelProps {
  open: boolean
  onOpenChange: (open: boolean) => void
  onComplete: () => void
}

type SpotlightState = {
  rect: SpotlightRect | null
  placement: CalloutPlacement
}

type SpotlightRect = {
  top: number
  left: number
  width: number
  height: number
}

function clamp(value: number, min: number, max: number) {
  if (max < min) {
    return min
  }

  return Math.min(Math.max(value, min), max)
}

function resolveTarget(selectors: string[]) {
  if (typeof document === "undefined") return null

  for (const selector of selectors) {
    const element = document.querySelector(selector)
    if (!(element instanceof HTMLElement)) continue

    const rect = element.getBoundingClientRect()
    if (rect.width === 0 || rect.height === 0) continue

    return element
  }

  return null
}

function expandRect(
  rect: DOMRect,
  shape: SpotlightShape,
  viewportWidth: number,
  viewportHeight: number
): SpotlightRect {
  if (shape === "circle") {
    const diameter = Math.max(rect.width, rect.height) + SPOTLIGHT_PADDING * 2
    const centerX = rect.left + rect.width / 2
    const centerY = rect.top + rect.height / 2

    return {
      width: diameter,
      height: diameter,
      left: clamp(
        centerX - diameter / 2,
        8,
        Math.max(8, viewportWidth - diameter - 8)
      ),
      top: clamp(
        centerY - diameter / 2,
        8,
        Math.max(8, viewportHeight - diameter - 8)
      ),
    }
  }

  const width = rect.width + SPOTLIGHT_PADDING * 2
  const height = rect.height + SPOTLIGHT_PADDING * 2

  return {
    width,
    height,
    left: clamp(
      rect.left - SPOTLIGHT_PADDING,
      8,
      Math.max(8, viewportWidth - width - 8)
    ),
    top: clamp(
      rect.top - SPOTLIGHT_PADDING,
      8,
      Math.max(8, viewportHeight - height - 8)
    ),
  }
}

function choosePlacement(
  rect: SpotlightRect,
  viewportWidth: number,
  viewportHeight: number,
  panelSize: { width: number; height: number }
): CalloutPlacement {
  const spaceRight = viewportWidth - (rect.left + rect.width)
  const spaceLeft = rect.left
  const spaceBottom = viewportHeight - (rect.top + rect.height)
  const spaceTop = rect.top
  const width = Math.min(panelSize.width, viewportWidth - VIEWPORT_PADDING * 2)
  const height = Math.min(
    panelSize.height,
    viewportHeight - VIEWPORT_PADDING * 2
  )

  if (spaceRight >= width + PANEL_GAP) return "right"
  if (spaceLeft >= width + PANEL_GAP) return "left"
  if (spaceBottom >= height + PANEL_GAP) return "bottom"
  if (spaceTop >= height + PANEL_GAP) return "top"

  return spaceBottom >= spaceTop ? "bottom" : "top"
}

function resolveCalloutStyle(
  rect: SpotlightRect | null,
  placement: CalloutPlacement,
  panelSize: { width: number; height: number }
) {
  const viewportWidth = typeof window === "undefined" ? 1280 : window.innerWidth
  const viewportHeight =
    typeof window === "undefined" ? 800 : window.innerHeight
  const width = Math.min(panelSize.width, viewportWidth - VIEWPORT_PADDING * 2)
  const height = Math.min(
    panelSize.height,
    viewportHeight - VIEWPORT_PADDING * 2
  )

  if (!rect) {
    return {
      left: Math.round((viewportWidth - width) / 2),
      top: clamp(
        Math.round((viewportHeight - height) / 2),
        VIEWPORT_PADDING,
        viewportHeight - height - VIEWPORT_PADDING
      ),
      width,
    }
  }

  const centerX = rect.left + rect.width / 2
  const centerY = rect.top + rect.height / 2

  if (placement === "right") {
    return {
      left: clamp(
        rect.left + rect.width + PANEL_GAP,
        VIEWPORT_PADDING,
        viewportWidth - width - VIEWPORT_PADDING
      ),
      top: clamp(
        centerY - height / 2,
        VIEWPORT_PADDING,
        viewportHeight - height - VIEWPORT_PADDING
      ),
      width,
    }
  }

  if (placement === "left") {
    return {
      left: clamp(
        rect.left - width - PANEL_GAP,
        VIEWPORT_PADDING,
        viewportWidth - width - VIEWPORT_PADDING
      ),
      top: clamp(
        centerY - height / 2,
        VIEWPORT_PADDING,
        viewportHeight - height - VIEWPORT_PADDING
      ),
      width,
    }
  }

  if (placement === "bottom") {
    return {
      left: clamp(
        centerX - width / 2,
        VIEWPORT_PADDING,
        viewportWidth - width - VIEWPORT_PADDING
      ),
      top: clamp(
        rect.top + rect.height + PANEL_GAP,
        VIEWPORT_PADDING,
        viewportHeight - height - VIEWPORT_PADDING
      ),
      width,
    }
  }

  return {
    left: clamp(
      centerX - width / 2,
      VIEWPORT_PADDING,
      viewportWidth - width - VIEWPORT_PADDING
    ),
    top: clamp(
      rect.top - height - PANEL_GAP,
      VIEWPORT_PADDING,
      viewportHeight - height - VIEWPORT_PADDING
    ),
    width,
  }
}

function resolveArrowStyle(
  rect: SpotlightRect | null,
  callout: { left: number; top: number; width: number },
  placement: CalloutPlacement
) {
  if (!rect) {
    return { display: "none" as const }
  }

  const centerX = rect.left + rect.width / 2
  const centerY = rect.top + rect.height / 2
  const arrowSize = 14

  if (placement === "right") {
    return {
      left: -arrowSize / 2,
      top: clamp(centerY - callout.top - arrowSize / 2, 24, 232),
      transform: "rotate(45deg)",
    }
  }

  if (placement === "left") {
    return {
      right: -arrowSize / 2,
      top: clamp(centerY - callout.top - arrowSize / 2, 24, 232),
      transform: "rotate(45deg)",
    }
  }

  if (placement === "bottom") {
    return {
      top: -arrowSize / 2,
      left: clamp(
        centerX - callout.left - arrowSize / 2,
        24,
        callout.width - 24
      ),
      transform: "rotate(45deg)",
    }
  }

  return {
    bottom: -arrowSize / 2,
    left: clamp(centerX - callout.left - arrowSize / 2, 24, callout.width - 24),
    transform: "rotate(45deg)",
  }
}

export function OnboardingPanel({
  open,
  onOpenChange,
  onComplete,
}: OnboardingPanelProps) {
  const [currentStep, setCurrentStep] = React.useState(0)
  const [mounted, setMounted] = React.useState(false)
  const [spotlight, setSpotlight] = React.useState<SpotlightState>({
    rect: null,
    placement: "bottom",
  })
  const [panelSize, setPanelSize] = React.useState({
    width: PANEL_WIDTH,
    height: DEFAULT_PANEL_HEIGHT,
  })
  const panelRef = React.useRef<HTMLDivElement | null>(null)
  const titleId = React.useId()
  const descriptionId = React.useId()
  const step = ONBOARDING_STEPS[currentStep]
  const isFirstStep = currentStep === 0
  const isLastStep = currentStep === ONBOARDING_STEPS.length - 1

  React.useEffect(() => {
    setMounted(true)
  }, [])

  React.useEffect(() => {
    if (!open) return

    setCurrentStep(0)
  }, [open])

  React.useEffect(() => {
    if (!open) return

    const target = resolveTarget(step.targetSelectors)
    if (typeof target?.scrollIntoView === "function") {
      target.scrollIntoView({
        block: "center",
        inline: "nearest",
        behavior: "smooth",
      })
    }
  }, [open, step.targetSelectors])

  React.useLayoutEffect(() => {
    if (!open || typeof window === "undefined") return

    const measure = () => {
      const target = resolveTarget(step.targetSelectors)
      if (!target) {
        setSpotlight({
          rect: null,
          placement: "bottom",
        })
        return
      }

      const rect = expandRect(
        target.getBoundingClientRect(),
        step.shape,
        window.innerWidth,
        window.innerHeight
      )

      setSpotlight({
        rect,
        placement: choosePlacement(
          rect,
          window.innerWidth,
          window.innerHeight,
          panelSize
        ),
      })
    }

    const target = resolveTarget(step.targetSelectors)
    const resizeObserver =
      typeof ResizeObserver === "undefined" || !target
        ? null
        : new ResizeObserver(() => measure())

    measure()
    if (target && resizeObserver) {
      resizeObserver.observe(target)
    }
    window.addEventListener("resize", measure)
    window.addEventListener("scroll", measure, true)

    return () => {
      resizeObserver?.disconnect()
      window.removeEventListener("resize", measure)
      window.removeEventListener("scroll", measure, true)
    }
  }, [open, panelSize, step.shape, step.targetSelectors])

  React.useEffect(() => {
    if (!open) return

    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        event.preventDefault()
        onComplete()
        onOpenChange(false)
      }
    }

    window.addEventListener("keydown", handleKeyDown)
    return () => window.removeEventListener("keydown", handleKeyDown)
  }, [onComplete, onOpenChange, open])

  React.useEffect(() => {
    if (open) {
      panelRef.current?.focus()
    }
  }, [currentStep, open])

  React.useLayoutEffect(() => {
    if (!open) return

    const panel = panelRef.current
    if (!panel || typeof ResizeObserver === "undefined") return

    const updatePanelSize = () => {
      setPanelSize((current) => {
        const next = {
          width: Math.ceil(panel.offsetWidth),
          height: Math.ceil(panel.offsetHeight),
        }

        return current.width === next.width && current.height === next.height
          ? current
          : next
      })
    }

    updatePanelSize()

    const observer = new ResizeObserver(() => updatePanelSize())
    observer.observe(panel)

    return () => observer.disconnect()
  }, [currentStep, open])

  const closeAndComplete = React.useCallback(() => {
    onComplete()
    onOpenChange(false)
  }, [onComplete, onOpenChange])

  if (!mounted || !open) {
    return null
  }

  const calloutStyle = resolveCalloutStyle(
    spotlight.rect,
    spotlight.placement,
    panelSize
  )
  const arrowStyle = resolveArrowStyle(
    spotlight.rect,
    calloutStyle,
    spotlight.placement
  )

  return createPortal(
    <div className="pointer-events-auto fixed inset-0 z-120">
      {!spotlight.rect && <div className="absolute inset-0 bg-slate-950/68" />}
      {spotlight.rect && (
        <div
          aria-hidden="true"
          data-shape={step.shape}
          data-testid="onboarding-spotlight"
          className="pointer-events-none fixed transition-[top,left,width,height] duration-300"
          style={{
            top: spotlight.rect.top,
            left: spotlight.rect.left,
            width: spotlight.rect.width,
            height: spotlight.rect.height,
            borderRadius: step.shape === "circle" ? "9999px" : "24px",
            border: "2px solid rgb(125 211 252 / 0.9)",
            boxShadow:
              "0 0 0 9999px rgb(2 6 23 / 0.68), 0 0 0 10px rgb(14 165 233 / 0.18), 0 20px 48px rgb(15 23 42 / 0.35)",
          }}
        >
          <div className="absolute inset-3 rounded-[inherit] border border-white/25" />
        </div>
      )}
      <div
        ref={panelRef}
        role="dialog"
        aria-modal="true"
        aria-labelledby={titleId}
        aria-describedby={descriptionId}
        tabIndex={-1}
        className="fixed outline-none"
        style={calloutStyle}
      >
        <div
          aria-hidden="true"
          className="bg-card border-border absolute size-3 border"
          style={arrowStyle}
        />
        <div
          className="bg-card text-card-foreground border-border rounded-[28px] border p-5 shadow-2xl"
          style={{
            maxHeight: `calc(100vh - ${VIEWPORT_PADDING * 2}px)`,
            overflowY: "auto",
          }}
        >
          <div className="space-y-5">
            <div className="flex items-start justify-between gap-3">
              <div className="space-y-2">
                <Badge variant="secondary">
                  Step {currentStep + 1} / {ONBOARDING_STEPS.length}
                </Badge>
                <div className="space-y-2">
                  <h2
                    id={titleId}
                    className="text-lg font-semibold tracking-tight"
                  >
                    {step.title}
                  </h2>
                  <p
                    id={descriptionId}
                    className="text-muted-foreground text-sm leading-6"
                  >
                    {step.description}
                  </p>
                </div>
              </div>
              <Button
                type="button"
                variant="ghost"
                size="sm"
                onClick={closeAndComplete}
              >
                Skip tour
              </Button>
            </div>

            <ul className="space-y-2">
              {step.highlights.map((highlight) => (
                <li
                  key={highlight}
                  className="border-border/60 bg-muted/30 rounded-2xl border px-3 py-2.5 text-sm leading-6"
                >
                  {highlight}
                </li>
              ))}
            </ul>

            <div className="flex items-center justify-between gap-3">
              <Button
                type="button"
                variant="outline"
                onClick={() =>
                  setCurrentStep((value) => Math.max(0, value - 1))
                }
                disabled={isFirstStep}
              >
                Back
              </Button>
              {isLastStep ? (
                <Button type="button" onClick={closeAndComplete}>
                  Start exploring
                </Button>
              ) : (
                <Button
                  type="button"
                  onClick={() => setCurrentStep((value) => value + 1)}
                >
                  Next
                </Button>
              )}
            </div>
          </div>
        </div>
      </div>
    </div>,
    document.body
  )
}
