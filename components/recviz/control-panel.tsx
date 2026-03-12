"use client"

import { useState } from "react"
import { HelpCircle as HelpIcon, Moon, Sun } from "lucide-react"
import { useTheme } from "next-themes"

import { formatNodeValue } from "@/lib/recursion-visualizer"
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

interface ControlPanelProps {
  totalSteps: number
  executionSpeed: number
  onSpeedChange: (speed: number) => void
  result: unknown
  executionTime: number
  memoHits: number
  totalCalls: number
  maxDepth: number
  enableStepByStepAnimation: boolean
  onStepByStepAnimationToggle: (enabled: boolean) => void
  enableMemoization: boolean
  onMemoizationToggle: (enabled: boolean) => void
}

export function ControlPanel({
  totalSteps,
  executionSpeed,
  onSpeedChange,
  result,
  executionTime,
  memoHits,
  totalCalls,
  maxDepth,
  enableStepByStepAnimation,
  onStepByStepAnimationToggle,
  enableMemoization,
  onMemoizationToggle,
}: ControlPanelProps) {
  const [showHelp, setShowHelp] = useState(false)
  const { resolvedTheme, setTheme } = useTheme()
  const isDark = resolvedTheme === "dark"
  const optionsHeadingId = "recviz-options-heading"
  const statsHeadingId = "recviz-stats-heading"
  const speedLabelId = "recviz-animation-speed-label"

  return (
    <>
      <div className="flex flex-col gap-4">
        <section
          aria-labelledby={optionsHeadingId}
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
            <div className="flex items-center justify-between gap-4">
              <Label htmlFor="step-animation" className="text-sm font-medium">
                Enable step-by-step animation
              </Label>
              <Tooltip>
                <TooltipTrigger asChild>
                  <span className="inline-flex">
                    <Switch
                      id="step-animation"
                      checked={enableStepByStepAnimation}
                      onCheckedChange={onStepByStepAnimationToggle}
                      aria-label="Toggle step-by-step animation"
                    />
                  </span>
                </TooltipTrigger>
                <TooltipContent side="left" sideOffset={8}>
                  Plays the execution trace one step at a time.
                </TooltipContent>
              </Tooltip>
            </div>
            <div className="flex items-center justify-between gap-4">
              <Label htmlFor="memoization" className="text-sm font-medium">
                Enable memoization
              </Label>
              <Tooltip>
                <TooltipTrigger asChild>
                  <span className="inline-flex">
                    <Switch
                      id="memoization"
                      checked={enableMemoization}
                      onCheckedChange={onMemoizationToggle}
                      aria-label="Toggle memoization"
                    />
                  </span>
                </TooltipTrigger>
                <TooltipContent side="left" sideOffset={8}>
                  Caches repeated calls to skip recomputation.
                </TooltipContent>
              </Tooltip>
            </div>
            <div className="flex items-center justify-between gap-4">
              <Label className="text-sm font-medium">Theme</Label>
              <Tooltip>
                <TooltipTrigger asChild>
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
                    {isDark ? "Dark" : "Light"}
                  </Button>
                </TooltipTrigger>
                <TooltipContent side="left" sideOffset={8}>
                  Switch between light and dark mode.
                </TooltipContent>
              </Tooltip>
            </div>
            <div className="flex items-center justify-between gap-4">
              <Label className="text-sm font-medium">Help</Label>
              <Tooltip>
                <TooltipTrigger asChild>
                  <Button
                    onClick={() => setShowHelp(true)}
                    variant="outline"
                    size="sm"
                    className="gap-2"
                    aria-label="Open help"
                  >
                    <HelpIcon className="h-4 w-4" />
                  </Button>
                </TooltipTrigger>
                <TooltipContent side="left" sideOffset={8}>
                  Opens quick instructions and examples.
                </TooltipContent>
              </Tooltip>
            </div>
          </div>

          <div className="space-y-3">
            <div className="flex items-center justify-between">
              <Label
                id={speedLabelId}
                className="text-muted-foreground text-xs"
              >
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

        {totalSteps > 0 && (
          <section
            aria-labelledby={statsHeadingId}
            className="border-border/70 bg-card/40 space-y-4 rounded-xl border p-4 shadow-sm backdrop-blur-sm"
          >
            <div className="space-y-1">
              <Label id={statsHeadingId}>Execution Stats</Label>
              <p className="text-muted-foreground text-sm">
                Summary for the current recursion run.
              </p>
            </div>

            <div className="grid grid-cols-2 gap-3 text-sm">
              <div className="border-border/60 bg-muted/25 rounded-lg border p-3">
                <div className="text-muted-foreground text-xs">Total Calls</div>
                <div className="mt-2 text-xl font-semibold">{totalCalls}</div>
              </div>
              <div className="border-border/60 bg-muted/25 rounded-lg border p-3">
                <div className="text-muted-foreground text-xs">Memo Hits</div>
                <div className="mt-2 text-xl font-semibold">{memoHits}</div>
              </div>
              <div className="border-border/60 bg-muted/25 rounded-lg border p-3">
                <div className="text-muted-foreground text-xs">Tree Depth</div>
                <div className="mt-2 text-xl font-semibold">{maxDepth}</div>
              </div>
              <div className="border-border/60 bg-muted/25 rounded-lg border p-3">
                <div className="text-muted-foreground text-xs">Exec Time</div>
                <div className="mt-2 text-xl font-semibold">
                  {executionTime.toFixed(2)}ms
                </div>
              </div>
              <div className="border-border/60 bg-muted/25 rounded-lg border p-3">
                <div className="text-muted-foreground text-xs">
                  Operations Needed
                </div>
                <div className="mt-2 text-xl font-semibold">{totalSteps}</div>
              </div>
              {result !== null && result !== undefined && (
                <div className="border-border/60 bg-muted/25 rounded-lg border p-3">
                  <div className="text-muted-foreground mb-2 text-xs">
                    Result
                  </div>
                  <code className="text-foreground block text-xl wrap-break-word">
                    {formatNodeValue(result)}
                  </code>
                </div>
              )}
            </div>
          </section>
        )}
      </div>
      <HelpPanel open={showHelp} onOpenChange={setShowHelp} />
    </>
  )
}
