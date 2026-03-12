"use client"

import { Loader2, SplitSquareHorizontal } from "lucide-react"

import { formatNodeValue } from "@/lib/recursion-visualizer"
import { cn } from "@/lib/utils"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Label } from "@/components/ui/label"

export interface ComparisonSnapshot {
  memoizationEnabled: boolean
  totalCalls: number
  totalSteps: number
  maxDepth: number
  memoHits: number
  executionTime: number
  result: unknown
}

interface ComparisonPanelProps {
  canCompare: boolean
  hasVisualization: boolean
  isLoading: boolean
  error: string | null
  comparison: {
    memoized: ComparisonSnapshot
    plain: ComparisonSnapshot
  } | null
  onRunComparison: () => void
}

export function ComparisonPanel({
  canCompare,
  hasVisualization,
  isLoading,
  error,
  comparison,
  onRunComparison,
}: ComparisonPanelProps) {
  if (!canCompare) {
    return null
  }

  const callSavings = comparison
    ? comparison.plain.totalCalls - comparison.memoized.totalCalls
    : 0
  const stepSavings = comparison
    ? comparison.plain.totalSteps - comparison.memoized.totalSteps
    : 0

  return (
    <section
      data-onboarding-target="comparison-panel"
      className="border-border/70 bg-card/40 space-y-4 rounded-xl border p-4 shadow-sm backdrop-blur-sm"
    >
      <div className="space-y-1">
        <Label>Comparison Mode</Label>
        <p className="text-muted-foreground text-sm">
          Run the same input with and without memoization and compare the traces
          side by side.
        </p>
      </div>

      <Button
        type="button"
        variant="outline"
        onClick={onRunComparison}
        disabled={!hasVisualization || isLoading}
        className="w-full justify-center gap-2"
      >
        {isLoading ? (
          <Loader2 className="size-4 animate-spin" />
        ) : (
          <SplitSquareHorizontal className="size-4" />
        )}
        {isLoading ? "Comparing..." : "Compare memoized vs plain"}
      </Button>

      {!hasVisualization && (
        <div className="border-border/60 bg-muted/20 text-muted-foreground rounded-lg border border-dashed px-4 py-5 text-sm">
          Execute the current template first so the comparison uses the same
          code and inputs.
        </div>
      )}

      {error && (
        <div className="border-destructive/30 bg-destructive/10 text-destructive rounded-lg border px-4 py-3 text-sm">
          {error}
        </div>
      )}

      {comparison && (
        <>
          <div className="space-y-3">
            <ComparisonCard snapshot={comparison.plain} />
            <ComparisonCard snapshot={comparison.memoized} />
          </div>
          <div className="border-border/60 bg-muted/25 rounded-lg border p-3 text-sm">
            <div className="font-medium">Comparison summary</div>
            <p className="text-muted-foreground mt-1">
              Memoization saved{" "}
              <span className="text-foreground font-semibold">
                {callSavings}
              </span>{" "}
              call{Math.abs(callSavings) === 1 ? "" : "s"} and{" "}
              <span className="text-foreground font-semibold">
                {stepSavings}
              </span>{" "}
              execution step{Math.abs(stepSavings) === 1 ? "" : "s"} for this
              input.
            </p>
          </div>
        </>
      )}
    </section>
  )
}

function ComparisonCard({ snapshot }: { snapshot: ComparisonSnapshot }) {
  return (
    <div className="border-border/60 bg-muted/20 space-y-3 rounded-lg border p-3">
      <div className="flex items-center justify-between gap-3">
        <div className="font-semibold">
          {snapshot.memoizationEnabled ? "Memoization on" : "Memoization off"}
        </div>
        <Badge
          variant={snapshot.memoizationEnabled ? "default" : "secondary"}
          className={cn(
            !snapshot.memoizationEnabled && "text-muted-foreground"
          )}
        >
          {snapshot.memoizationEnabled ? "Cached" : "Plain"}
        </Badge>
      </div>
      <div className="grid grid-cols-2 gap-2 text-xs">
        <ComparisonMetric label="Calls" value={String(snapshot.totalCalls)} />
        <ComparisonMetric label="Steps" value={String(snapshot.totalSteps)} />
        <ComparisonMetric label="Depth" value={String(snapshot.maxDepth)} />
        <ComparisonMetric label="Memo hits" value={String(snapshot.memoHits)} />
        <ComparisonMetric
          label="Exec time"
          value={`${snapshot.executionTime.toFixed(2)}ms`}
        />
        <ComparisonMetric
          label="Result"
          value={formatNodeValue(snapshot.result)}
        />
      </div>
    </div>
  )
}

function ComparisonMetric({ label, value }: { label: string; value: string }) {
  return (
    <div className="border-border/50 bg-background/65 rounded-md border px-2.5 py-2">
      <div className="text-muted-foreground">{label}</div>
      <div className="mt-1 font-medium break-all">{value}</div>
    </div>
  )
}
