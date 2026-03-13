"use client"

import type { ComparisonSnapshot } from "@/types"
import { summarizeTraceInsights, type ExecutionTrace } from "@/utils"

import { Label } from "@/components/ui/label"

interface DerivedInsightsPanelProps {
  trace: ExecutionTrace | null
  comparison: {
    memoized: ComparisonSnapshot
    plain: ComparisonSnapshot
  } | null
}

function formatMetricValue(value: number, digits = 2) {
  return value.toFixed(digits).replace(/\.00$/, "")
}

export function DerivedInsightsPanel({
  trace,
  comparison,
}: DerivedInsightsPanelProps) {
  const insights = summarizeTraceInsights(trace, {
    plainTotalCalls: comparison?.plain.totalCalls ?? null,
    memoizedTotalCalls: comparison?.memoized.totalCalls ?? null,
  })

  if (!insights) {
    return null
  }

  const insightsHeadingId = "recviz-derived-insights-heading"

  return (
    <section
      aria-labelledby={insightsHeadingId}
      className="border-border/70 bg-card/40 space-y-4 rounded-xl border p-4 shadow-sm backdrop-blur-sm"
    >
      <div className="space-y-1">
        <Label id={insightsHeadingId}>Derived Insights</Label>
        <p className="text-muted-foreground text-sm">
          Higher-level patterns extracted from the current recursion trace.
        </p>
      </div>

      <div className="grid grid-cols-1 gap-3 text-sm">
        <InsightCard
          label="Average Branching"
          value={formatMetricValue(insights.averageBranchingFactor)}
          description={`Peak fan-out: ${insights.maxBranchingFactor} child${insights.maxBranchingFactor === 1 ? "" : "ren"} from a single call.`}
        />
        <InsightCard
          label="Repeated Subproblems"
          value={String(insights.repeatedSubproblemCount)}
          description={`${insights.overlappingSignatureCount} overlapping call signature${insights.overlappingSignatureCount === 1 ? "" : "s"} across ${insights.uniqueSubproblemCount} unique states.`}
        />
        <InsightCard
          label="Memoization Savings"
          value={
            insights.memoizationSavingsPercent === null
              ? "Run comparison"
              : `${formatMetricValue(insights.memoizationSavingsPercent, 1)}%`
          }
          description={
            insights.memoizationSavingsPercent === null ||
            insights.savedCalls === null ||
            insights.plainCallCount === null
              ? "Compare memoized vs plain execution to quantify how many calls caching avoids."
              : `Saved ${insights.savedCalls} call${insights.savedCalls === 1 ? "" : "s"} out of ${insights.plainCallCount} total plain calls for this input.`
          }
        />
      </div>
    </section>
  )
}

function InsightCard({
  label,
  value,
  description,
}: {
  label: string
  value: string
  description: string
}) {
  return (
    <div className="border-border/60 bg-muted/25 rounded-lg border p-3">
      <div className="text-muted-foreground text-xs">{label}</div>
      <div className="mt-2 text-xl font-semibold">{value}</div>
      <p className="text-muted-foreground mt-2 text-xs leading-relaxed">
        {description}
      </p>
    </div>
  )
}
