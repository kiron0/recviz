"use client"

import { formatNodeValue } from "@/lib/recursion-visualizer"
import { Label } from "@/components/ui/label"

interface ExecutionStatsPanelProps {
  totalSteps: number
  result: unknown
  executionTime: number
  memoHits: number
  totalCalls: number
  maxDepth: number
}

export function ExecutionStatsPanel({
  totalSteps,
  result,
  executionTime,
  memoHits,
  totalCalls,
  maxDepth,
}: ExecutionStatsPanelProps) {
  if (totalSteps <= 0) {
    return null
  }

  const statsHeadingId = "recviz-stats-heading"

  return (
    <section
      aria-labelledby={statsHeadingId}
      data-onboarding-target="execution-stats"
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
          <div className="text-muted-foreground text-xs">Operations Needed</div>
          <div className="mt-2 text-xl font-semibold">{totalSteps}</div>
        </div>
        {result !== null && result !== undefined && (
          <div className="border-border/60 bg-muted/25 rounded-lg border p-3">
            <div className="text-muted-foreground mb-2 text-xs">Result</div>
            <code className="text-foreground block text-xl wrap-break-word">
              {formatNodeValue(result)}
            </code>
          </div>
        )}
      </div>
    </section>
  )
}
