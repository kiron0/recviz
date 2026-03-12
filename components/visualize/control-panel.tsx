"use client"

import * as React from "react"
import { Compass, HelpCircle as HelpIcon, Moon, Sun } from "lucide-react"
import { useTheme } from "next-themes"

import { Config } from "@/config"
import { cn } from "@/lib/utils"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Label } from "@/components/ui/label"
import { Slider } from "@/components/ui/slider"
import { Switch } from "@/components/ui/switch"
import {
  Tooltip,
  TooltipContent,
  TooltipTrigger,
} from "@/components/ui/tooltip"

import { HelpPanel } from "./help-panel"
import { OnboardingPanel } from "./onboarding-panel"

interface ControlPanelProps {
  executionSpeed: number
  onSpeedChange: (speed: number) => void
  enableStepByStepAnimation: boolean
  onStepByStepAnimationToggle: (enabled: boolean) => void
  enableMemoization: boolean
  onMemoizationToggle: (enabled: boolean) => void
}

export function ControlPanel({
  executionSpeed,
  onSpeedChange,
  enableStepByStepAnimation,
  onStepByStepAnimationToggle,
  enableMemoization,
  onMemoizationToggle,
}: ControlPanelProps) {
  const [showHelp, setShowHelp] = React.useState(false)
  const [showOnboarding, setShowOnboarding] = React.useState(false)
  const { resolvedTheme, setTheme } = useTheme()
  const isDark = resolvedTheme === "dark"
  const optionsHeadingId = "recviz-options-heading"
  const speedLabelId = "recviz-animation-speed-label"

  const completeOnboarding = React.useCallback(() => {
    try {
      localStorage.setItem(Config.keys.onboarding, "completed")
    } catch {}
  }, [])

  React.useEffect(() => {
    try {
      const hasCompletedOnboarding = localStorage.getItem(Config.keys.onboarding)
      if (!hasCompletedOnboarding) {
        setShowOnboarding(true)
      }
    } catch {
      setShowOnboarding(true)
    }
  }, [])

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
            <TooltipControl tooltip="Plays the execution trace one step at a time.">
              <span className="inline-flex">
                <Switch
                  id="step-animation"
                  checked={enableStepByStepAnimation}
                  onCheckedChange={onStepByStepAnimationToggle}
                  aria-label="Toggle step-by-step animation"
                />
              </span>
            </TooltipControl>
          </ControlPanelRow>
          <ControlPanelRow
            label="Enable memoization"
            htmlFor="memoization"
          >
            <TooltipControl tooltip="Caches repeated calls to skip recomputation.">
              <span className="inline-flex">
                <Switch
                  id="memoization"
                  checked={enableMemoization}
                  onCheckedChange={onMemoizationToggle}
                  aria-label="Toggle memoization"
                />
              </span>
            </TooltipControl>
          </ControlPanelRow>
          <ControlPanelRow label="Theme">
            <TooltipControl tooltip="Switch between light and dark mode.">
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
            </TooltipControl>
          </ControlPanelRow>
          <ControlPanelRow label="Help">
            <TooltipControl tooltip="Opens quick instructions and examples.">
              <Button
                onClick={() => setShowHelp(true)}
                variant="outline"
                size="sm"
                className="gap-2"
                aria-label="Open help"
              >
                <HelpIcon className="h-4 w-4" />
              </Button>
            </TooltipControl>
          </ControlPanelRow>
          <ControlPanelRow label="Tour">
            <TooltipControl tooltip="Opens the quick onboarding walkthrough.">
              <Button
                onClick={() => setShowOnboarding(true)}
                variant="outline"
                size="sm"
                className="gap-2"
                aria-label="Open onboarding tour"
              >
                <Compass className="h-4 w-4" />
              </Button>
            </TooltipControl>
          </ControlPanelRow>
        </div>

        <div className="space-y-3">
          <div className="flex items-center justify-between">
            <Label id={speedLabelId} className="text-muted-foreground text-xs">
              Animation Speed
            </Label>
            <Badge variant="secondary">{executionSpeed.toFixed(1)}x</Badge>
          </div>
          <div className={cn(!enableStepByStepAnimation && "opacity-50")}>
            <Tooltip>
              <TooltipTrigger asChild>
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
              </TooltipTrigger>
              <TooltipContent side="top" sideOffset={8}>
                Controls how fast steps advance during playback.
              </TooltipContent>
            </Tooltip>
          </div>
        </div>
      </section>
      <HelpPanel open={showHelp} onOpenChange={setShowHelp} />
      <OnboardingPanel
        open={showOnboarding}
        onOpenChange={(open) => {
          setShowOnboarding(open)
          if (!open) {
            completeOnboarding()
          }
        }}
        onComplete={completeOnboarding}
      />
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

function TooltipControl({
  tooltip,
  children,
}: {
  tooltip: string
  children: React.ReactNode
}) {
  return (
    <Tooltip>
      <TooltipTrigger asChild>{children}</TooltipTrigger>
      <TooltipContent side="left" sideOffset={8}>
        {tooltip}
      </TooltipContent>
    </Tooltip>
  )
}
