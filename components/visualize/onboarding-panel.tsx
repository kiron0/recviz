"use client"

import * as React from "react"
import { createPortal } from "react-dom"

import { useMediaQuery } from "@/components/visualize/hooks/use-media-query"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog"

type SpotlightShape = "rounded" | "circle"
type CalloutPlacement = "top" | "right" | "bottom" | "left"
type MobileSectionId = "editor" | "canvas" | "options" | "insights"

type OnboardingStep = {
  title: string
  highlights: string[]
  targetSelectors: string[]
  shape: SpotlightShape
  mobileSection: MobileSectionId
}

const PANEL_WIDTH = 340
const PANEL_GAP = 20
const VIEWPORT_PADDING = 16
const SPOTLIGHT_PADDING = 12
const DEFAULT_PANEL_HEIGHT = 420

const ONBOARDING_STEPS: OnboardingStep[] = [
  {
    title: "Choose a starting point",
    highlights: [
      "Pick a template for a quick start.",
      "Use Custom to build your own draft.",
    ],
    targetSelectors: ['[data-onboarding-target="template-selector"]'],
    shape: "rounded",
    mobileSection: "editor",
  },
  {
    title: "Wire any shared inputs",
    highlights: [
      "Add arrays, maps, or memo tables here.",
      "Leave it empty if the function needs none.",
    ],
    targetSelectors: ['[data-onboarding-target="global-variables"]'],
    shape: "rounded",
    mobileSection: "editor",
  },
  {
    title: "Edit the recursive function",
    highlights: [
      "Change base cases and recursive branches here.",
      "Validation catches syntax issues before run.",
    ],
    targetSelectors: ['[data-onboarding-target="function-code"]'],
    shape: "rounded",
    mobileSection: "editor",
  },
  {
    title: "Set the call parameters",
    highlights: [
      "These values become the next function call.",
      "Template defaults let you run immediately.",
    ],
    targetSelectors: ['[data-onboarding-target="parameters"]'],
    shape: "rounded",
    mobileSection: "editor",
  },
  {
    title: "Execute when you are ready",
    highlights: [
      "Execute builds the recursion trace.",
      "Clear removes the current run only.",
    ],
    targetSelectors: [
      '[data-onboarding-target="execute-button"]',
      '[data-onboarding-target="execution-actions"]',
    ],
    shape: "circle",
    mobileSection: "editor",
  },
  {
    title: "Navigate the visualization",
    highlights: [
      "Use controls or slider to move through steps.",
      "Click nodes to inspect details.",
    ],
    targetSelectors: [
      '[data-onboarding-target="canvas-timeline"]',
      '[data-onboarding-target="visualization-canvas"]',
    ],
    shape: "rounded",
    mobileSection: "canvas",
  },
  {
    title: "Adjust playback and help options",
    highlights: [
      "Change speed, memoization, and theme here.",
      "Reopen the tour anytime from Options.",
    ],
    targetSelectors: ['[data-onboarding-target="options-panel"]'],
    shape: "rounded",
    mobileSection: "options",
  },
  {
    title: "Compare memoized and plain runs",
    highlights: [
      "Compare memoized and plain execution.",
      "See savings in calls, steps, and cost.",
    ],
    targetSelectors: [
      '[data-onboarding-target="comparison-panel"]',
      '[data-onboarding-target="insights-sidebar"]',
    ],
    shape: "rounded",
    mobileSection: "insights",
  },
  {
    title: "Save, export, and share runs",
    highlights: [
      "Save runs and export snapshots here.",
      "Import or reload previous sessions anytime.",
    ],
    targetSelectors: [
      '[data-onboarding-target="workspace-panel"]',
      '[data-onboarding-target="insights-sidebar"]',
    ],
    shape: "rounded",
    mobileSection: "insights",
  },
  {
    title: "Read the execution summary",
    highlights: [
      "Check calls, steps, depth, and memo hits.",
      "See the final result and execution time.",
    ],
    targetSelectors: [
      '[data-onboarding-target="execution-stats"]',
      '[data-onboarding-target="insights-sidebar"]',
    ],
    shape: "rounded",
    mobileSection: "insights",
  },
  {
    title: "Inspect the runtime state",
    highlights: [
      "Watch the call stack change over time.",
      "See cached values when memoization is on.",
    ],
    targetSelectors: [
      '[data-onboarding-target="state-analysis"]',
      '[data-onboarding-target="insights-sidebar"]',
    ],
    shape: "rounded",
    mobileSection: "insights",
  },
  {
    title: "Inspect individual nodes",
    highlights: [
      "Click a node to inspect that call.",
      "See arguments, depth, and return value.",
    ],
    targetSelectors: [
      '[data-onboarding-target="node-details"]',
      '[data-onboarding-target="node-details-empty"]',
      '[data-onboarding-target="insights-sidebar"]',
    ],
    shape: "rounded",
    mobileSection: "insights",
  },
]

const MOBILE_SECTIONS: {
  id: MobileSectionId
  title: string
  description: string
}[] = [
  {
    id: "editor",
    title: "Code and inputs",
    description:
      "Open this from the bottom bar to choose a template, edit code, set globals, and run the function.",
  },
  {
    id: "canvas",
    title: "Visualization",
    description:
      "The canvas stays in view so you can scrub steps and inspect nodes without losing context.",
  },
  {
    id: "options",
    title: "Options and help",
    description:
      "Use Options for playback speed, memoization, theme changes, and reopening this guide.",
  },
  {
    id: "insights",
    title: "Insights",
    description:
      "Insights collects comparison data, saved runs, execution stats, runtime state, and node details.",
  },
]

interface OnboardingPanelProps {
  open: boolean
  onOpenChange: (open: boolean) => void
  onComplete: () => void
  onStepChange?: (step: number) => void
  onBeforeStepChange?: (
    nextStep: number,
    currentStep: number
  ) => void | Promise<void>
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
  onStepChange,
  onBeforeStepChange,
}: OnboardingPanelProps) {
  const isMobileViewport = useMediaQuery("(max-width: 767px)")
  const [currentStep, setCurrentStep] = React.useState(0)
  const [mounted, setMounted] = React.useState(false)
  const [isTransitioning, setIsTransitioning] = React.useState(false)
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
  const isMobileOnboarding = isMobileViewport === true
  const mobileSection = MOBILE_SECTIONS.find(
    (section) => section.id === step.mobileSection
  )

  React.useEffect(() => {
    setMounted(true)
  }, [])

  React.useEffect(() => {
    if (!open) return

    setCurrentStep(0)
    setIsTransitioning(false)
  }, [open])

  React.useEffect(() => {
    if (!open) return

    onStepChange?.(currentStep)
  }, [currentStep, onStepChange, open])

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

  const goToStep = React.useCallback(
    async (nextStep: number) => {
      if (nextStep === currentStep || isTransitioning) return

      setIsTransitioning(true)

      try {
        await onBeforeStepChange?.(nextStep, currentStep)
        setCurrentStep(nextStep)
      } finally {
        setIsTransitioning(false)
      }
    },
    [currentStep, isTransitioning, onBeforeStepChange]
  )

  if (!mounted || !open) {
    return null
  }

  if (isMobileOnboarding) {
    return (
      <Dialog
        open={open}
        onOpenChange={(nextOpen) => {
          if (!nextOpen) {
            closeAndComplete()
          }
        }}
      >
        <DialogContent
          side="bottom"
          className="max-h-[92svh] overflow-hidden rounded-t-[28px] p-0 sm:max-w-xl"
        >
          <div className="flex max-h-[92svh] flex-col">
            <DialogHeader className="border-border/60 bg-card px-5 pb-4 pt-6 text-left">
              <div className="flex flex-wrap items-center gap-2">
                <Badge variant="secondary">
                  Step {currentStep + 1} / {ONBOARDING_STEPS.length}
                </Badge>
                {mobileSection ? (
                  <Badge variant="outline">{mobileSection.title}</Badge>
                ) : null}
              </div>
              <DialogTitle>{step.title}</DialogTitle>
              <DialogDescription>
                {mobileSection?.description ??
                  "Use the bottom bar to switch between editing, options, and insights."}
              </DialogDescription>
            </DialogHeader>

            <div className="space-y-4 overflow-y-auto px-5 py-4">
              <div className="border-border/60 bg-card/50 space-y-4 rounded-2xl border p-4">
                <ul className="text-muted-foreground list-disc space-y-2 pl-5 text-sm leading-6">
                  {step.highlights.map((highlight) => (
                    <li key={highlight} className="marker:text-foreground">
                      {highlight}
                    </li>
                  ))}
                </ul>

                <div className="border-border/50 bg-muted/30 rounded-xl border px-3 py-2">
                  <p className="text-xs font-medium tracking-wide uppercase">
                    Where to find this
                  </p>
                  <p className="text-muted-foreground mt-1 text-sm leading-5">
                    {mobileSection
                      ? `${mobileSection.title} panel from the bottom navigation.`
                      : "Bottom navigation panels."}
                  </p>
                </div>
              </div>
            </div>

            <div className="border-border/60 bg-card flex items-center justify-between gap-3 border-t px-5 py-4">
              <Button type="button" variant="ghost" onClick={closeAndComplete}>
                Skip tour
              </Button>
              <div className="flex items-center gap-2">
                <Button
                  type="button"
                  variant="outline"
                  onClick={() => goToStep(Math.max(0, currentStep - 1))}
                  disabled={isFirstStep || isTransitioning}
                >
                  Back
                </Button>
                {isLastStep ? (
                  <Button
                    type="button"
                    onClick={closeAndComplete}
                    disabled={isTransitioning}
                  >
                    Start exploring
                  </Button>
                ) : (
                  <Button
                    type="button"
                    onClick={() => goToStep(currentStep + 1)}
                    disabled={isTransitioning}
                  >
                    Next
                  </Button>
                )}
              </div>
            </div>
          </div>
        </DialogContent>
      </Dialog>
    )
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
          className="bg-card text-card-foreground border-border rounded-[24px] border p-4 shadow-2xl"
          style={{
            maxHeight: `calc(100vh - ${VIEWPORT_PADDING * 2}px)`,
            overflowY: "auto",
          }}
        >
          <div className="space-y-4">
            <div className="flex items-start justify-between gap-3">
              <div className="space-y-1.5">
                <Badge variant="secondary">
                  Step {currentStep + 1} / {ONBOARDING_STEPS.length}
                </Badge>
                <div className="space-y-1.5">
                  <h2
                    id={titleId}
                    className="text-base font-semibold tracking-tight"
                  >
                    {step.title}
                  </h2>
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

            <ul
              id={descriptionId}
              className="text-muted-foreground list-disc space-y-1.5 pl-5 text-sm leading-5"
            >
              {step.highlights.map((highlight) => (
                <li key={highlight} className="marker:text-foreground">
                  {highlight}
                </li>
              ))}
            </ul>

            <div className="flex items-center justify-between gap-3">
              <Button
                type="button"
                variant="outline"
                onClick={() => goToStep(Math.max(0, currentStep - 1))}
                disabled={isFirstStep || isTransitioning}
              >
                Back
              </Button>
              {isLastStep ? (
                <Button
                  type="button"
                  onClick={closeAndComplete}
                  disabled={isTransitioning}
                >
                  Start exploring
                </Button>
              ) : (
                <Button
                  type="button"
                  onClick={() => goToStep(currentStep + 1)}
                  disabled={isTransitioning}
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
