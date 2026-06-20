"use client"

import * as React from "react"
import {
  Compass,
  HelpCircle as HelpIcon,
  LocateFixed,
  Moon,
  PanelRightClose,
  Sun,
  ZoomIn,
  ZoomOut,
} from "lucide-react"
import { useTheme } from "next-themes"

import type { CanvasViewportAction } from "@/types/app"
import { cn } from "@/lib/utils"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Label } from "@/components/ui/label"
import { Slider } from "@/components/ui/slider"
import { Switch } from "@/components/ui/switch"

import { HelpPanel } from "./help-panel"

interface ControlPanelProps {
  executionSpeed: number
  onSpeedChange: (speed: number) => void
  enableStepByStepAnimation: boolean
  onStepByStepAnimationToggle: (enabled: boolean) => void
  enableMemoization: boolean
  onMemoizationToggle: (enabled: boolean) => void
  hasVisualization?: boolean
  onCanvasViewportAction?: (action: CanvasViewportAction) => void
  onOpenOnboarding: () => void
  showTourButton?: boolean
  showCanvasViewControls?: boolean
  rightSidebarCollapsed?: boolean
  onRightSidebarCollapsedChange?: (collapsed: boolean) => void
}

export function ControlPanel({
  executionSpeed,
  onSpeedChange,
  enableStepByStepAnimation,
  onStepByStepAnimationToggle,
  enableMemoization,
  onMemoizationToggle,
  hasVisualization = false,
  onCanvasViewportAction,
  onOpenOnboarding,
  showTourButton = true,
  showCanvasViewControls = true,
  rightSidebarCollapsed,
  onRightSidebarCollapsedChange,
}: ControlPanelProps) {
  const [showHelp, setShowHelp] = React.useState(false)
  const { resolvedTheme, setTheme } = useTheme()
  const isDark = resolvedTheme === "dark"
  const optionsHeadingId = "recviz-options-heading"
  const speedLabelId = "recviz-animation-speed-label"

  return (
    <>
      <section
        aria-labelledby={optionsHeadingId}
        data-onboarding-target="options-panel"
        className="border-border/70 bg-card/40 space-y-5 rounded-xl border p-4 shadow-sm backdrop-blur-sm"
      >
        <div className="space-y-1">
          <Label id={optionsHeadingId}>Options</Label>
          <p className="text-muted-foreground text-sm">
            Configure animation behavior, recursive-call caching, theme, and
            quick help.
          </p>
        </div>

        <div className="border-border/60 bg-muted/30 space-y-2 rounded-lg border p-3">
          <ControlPanelRow
            label="Enable step-by-step animation"
            htmlFor="step-animation"
          >
            <span className="inline-flex">
              <Switch
                id="step-animation"
                checked={enableStepByStepAnimation}
                onCheckedChange={onStepByStepAnimationToggle}
                aria-label="Toggle step-by-step animation"
              />
            </span>
          </ControlPanelRow>
          <ControlPanelRow label="Enable memoization" htmlFor="memoization">
            <span className="inline-flex">
              <Switch
                id="memoization"
                checked={enableMemoization}
                onCheckedChange={onMemoizationToggle}
                aria-label="Toggle memoization"
              />
            </span>
          </ControlPanelRow>
          <ControlPanelRow label="Theme">
            <Button
              type="button"
              variant="outline"
              size="sm"
              className="gap-2"
              onClick={() => setTheme(isDark ? "light" : "dark")}
              aria-label={
                isDark ? "Switch to light theme" : "Switch to dark theme"
              }
            >
              {isDark ? (
                <Moon className="h-4 w-4" />
              ) : (
                <Sun className="h-4 w-4" />
              )}
            </Button>
          </ControlPanelRow>
          <ControlPanelRow label="Help">
            <Button
              onClick={() => setShowHelp(true)}
              variant="outline"
              size="sm"
              className="gap-2"
              aria-label="Open help"
            >
              <HelpIcon className="h-4 w-4" />
            </Button>
          </ControlPanelRow>
          {showTourButton ? (
            <ControlPanelRow label="Tour">
              <Button
                onClick={onOpenOnboarding}
                variant="outline"
                size="sm"
                className="gap-2"
                aria-label="Open onboarding tour"
              >
                <Compass className="h-4 w-4" />
              </Button>
            </ControlPanelRow>
          ) : null}
          {showCanvasViewControls ? (
            <ControlPanelRow label="Canvas view">
              <div className="flex items-center gap-1">
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  className="gap-2"
                  aria-label="Zoom in canvas"
                  disabled={!hasVisualization}
                  onClick={() => onCanvasViewportAction?.("zoom-in")}
                >
                  <ZoomIn className="h-4 w-4" />
                </Button>
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  className="gap-2"
                  aria-label="Zoom out canvas"
                  disabled={!hasVisualization}
                  onClick={() => onCanvasViewportAction?.("zoom-out")}
                >
                  <ZoomOut className="h-4 w-4" />
                </Button>
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  className="gap-2"
                  aria-label="Fit canvas to screen"
                  disabled={!hasVisualization}
                  onClick={() => onCanvasViewportAction?.("fit")}
                >
                  <LocateFixed className="h-4 w-4" />
                </Button>
              </div>
            </ControlPanelRow>
          ) : null}
          {typeof onRightSidebarCollapsedChange === "function" &&
          rightSidebarCollapsed === false ? (
            <ControlPanelRow label="Right sidebar">
              <Button
                type="button"
                onClick={() => onRightSidebarCollapsedChange(true)}
                variant="outline"
                size="sm"
                className="gap-2"
                aria-label="Collapse right sidebar"
              >
                <PanelRightClose className="h-4 w-4" />
              </Button>
            </ControlPanelRow>
          ) : null}
        </div>

        <div className="space-y-3">
          <div className="flex items-center justify-between">
            <Label id={speedLabelId} className="text-muted-foreground text-xs">
              Animation Speed
            </Label>
            <Badge variant="secondary">{executionSpeed.toFixed(1)}x</Badge>
          </div>
          <div className={cn(!enableStepByStepAnimation && "opacity-50")}>
            <div>
              <Slider
                aria-labelledby={speedLabelId}
                value={[executionSpeed]}
                min={0.5}
                max={6}
                step={0.5}
                onValueChange={(value) => onSpeedChange(value[0] ?? 1)}
                disabled={!enableStepByStepAnimation}
              />
            </div>
          </div>
        </div>
      </section>
      <HelpPanel open={showHelp} onOpenChange={setShowHelp} />
    </>
  )
}

function ControlPanelRow({
  label,
  htmlFor,
  children,
}: {
  label: string
  htmlFor?: string
  children: React.ReactNode
}) {
  return (
    <div className="flex items-center justify-between gap-4">
      <Label htmlFor={htmlFor} className="text-sm font-medium">
        {label}
      </Label>
      {children}
    </div>
  )
}
