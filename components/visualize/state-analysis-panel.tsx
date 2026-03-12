"use client"

import * as React from "react"

import { formatNodeValue, getNodeTone } from "@/lib/recursion-visualizer"
import { buildExecutionStepStates } from "@/lib/state-analysis"
import type { ExecutionTrace } from "@/lib/tree-builder"
import { cn } from "@/lib/utils"
import { Badge } from "@/components/ui/badge"
import { Label } from "@/components/ui/label"

interface StateAnalysisPanelProps {
  trace: ExecutionTrace | null
  currentStep: number
  enableMemoization: boolean
}

export function StateAnalysisPanel({
  trace,
  currentStep,
  enableMemoization,
}: StateAnalysisPanelProps) {
  const headingId = "recviz-state-analysis-heading"
  const stepStates = React.useMemo(
    () => buildExecutionStepStates(trace, enableMemoization),
    [enableMemoization, trace]
  )

  if (!trace || stepStates.length === 0) {
    return null
  }

  const state = stepStates[Math.min(currentStep, stepStates.length - 1)]
  const visibleStack = [...state.callStack].reverse()

  return (
    <section
      aria-labelledby={headingId}
      data-onboarding-target="state-analysis"
      className="border-border/70 bg-card/40 space-y-4 rounded-xl border p-4 shadow-sm backdrop-blur-sm"
    >
      <div className="space-y-1">
        <Label id={headingId}>State Analysis</Label>
        <p className="text-muted-foreground text-sm">
          Inspect the call stack and memo cache for the current timeline step.
        </p>
      </div>

      <div className="flex flex-wrap gap-2">
        <Badge variant="secondary">
          Step {state.step + 1} / {trace.totalSteps}
        </Badge>
        <Badge variant="outline">
          {state.eventType === "call" ? "Call event" : "Return event"}
        </Badge>
      </div>

      <div className="space-y-4">
        <section className="space-y-3">
          <div className="flex items-center justify-between gap-3">
            <h3 className="text-sm font-semibold">Call Stack</h3>
            <Badge variant="outline">
              {state.callStack.length} frame
              {state.callStack.length === 1 ? "" : "s"}
            </Badge>
          </div>

          {visibleStack.length === 0 ? (
            <div className="border-border/60 bg-muted/20 text-muted-foreground rounded-lg border border-dashed px-4 py-5 text-sm">
              The stack is empty at this step.
            </div>
          ) : (
            <ol className="space-y-2">
              {visibleStack.map((frame, index) => {
                const tone = getNodeTone(frame)
                const isTopFrame = index === 0

                return (
                  <li
                    key={frame.nodeId}
                    className="border-border/60 bg-muted/20 rounded-lg border p-3"
                  >
                    <div className="flex flex-wrap items-center gap-2">
                      <code className="text-foreground font-mono text-xs sm:text-sm">
                        {formatCallSignature(
                          frame.functionName,
                          frame.arguments
                        )}
                      </code>
                      {isTopFrame && <Badge variant="default">Top</Badge>}
                      <Badge
                        variant="outline"
                        className={cn(
                          tone === "memoized" &&
                            "border-chart-2 bg-chart-2/20 text-chart-2 dark:bg-chart-2/25",
                          tone === "base" &&
                            "bg-secondary text-secondary-foreground",
                          tone === "recursive" &&
                            "bg-muted/25 border-muted-foreground/25"
                        )}
                      >
                        {tone === "memoized"
                          ? "Memoized"
                          : tone === "base"
                            ? "Base case"
                            : "Recursive"}
                      </Badge>
                    </div>
                    <div className="mt-3 grid grid-cols-3 gap-2 text-xs">
                      <FrameMetric label="Depth" value={String(frame.depth)} />
                      <FrameMetric
                        label="Execution"
                        value={String(frame.executionOrder + 1)}
                      />
                      <FrameMetric
                        label="Return"
                        value={formatNodeValue(frame.returnValue)}
                      />
                    </div>
                  </li>
                )
              })}
            </ol>
          )}
        </section>

        <section className="space-y-3">
          <div className="flex items-center justify-between gap-3">
            <h3 className="text-sm font-semibold">Memo Table</h3>
            <Badge variant="outline">
              {state.memoTable.length} entr
              {state.memoTable.length === 1 ? "y" : "ies"}
            </Badge>
          </div>

          {!enableMemoization ? (
            <div className="border-border/60 bg-muted/20 text-muted-foreground rounded-lg border border-dashed px-4 py-5 text-sm">
              Memoization was off for this run, so there is no cache state.
            </div>
          ) : state.memoTable.length === 0 ? (
            <div className="border-border/60 bg-muted/20 text-muted-foreground rounded-lg border border-dashed px-4 py-5 text-sm">
              No memoized values have been cached yet at this step.
            </div>
          ) : (
            <div className="space-y-2">
              {state.memoTable.map((entry) => (
                <div
                  key={`${entry.key}-${entry.sourceNodeId}`}
                  className="border-border/60 bg-muted/20 rounded-lg border p-3"
                >
                  <div className="flex items-center justify-between gap-3">
                    <code className="text-foreground font-mono text-xs sm:text-sm">
                      {formatCallSignature(entry.functionName, entry.arguments)}
                    </code>
                    <Badge variant="secondary">
                      {entry.hits} hit{entry.hits === 1 ? "" : "s"}
                    </Badge>
                  </div>
                  <div className="mt-3 grid gap-2 text-xs">
                    <MemoMetric label="Cached value">
                      <code className="font-mono break-all">
                        {formatNodeValue(entry.value)}
                      </code>
                    </MemoMetric>
                    <MemoMetric
                      label="Stored at step"
                      value={String(entry.storedAtStep + 1)}
                    />
                  </div>
                </div>
              ))}
            </div>
          )}
        </section>
      </div>
    </section>
  )
}

function formatCallSignature(functionName: string, args: unknown[]) {
  return `${functionName}(${args.map((arg) => formatNodeValue(arg)).join(", ")})`
}

function FrameMetric({ label, value }: { label: string; value: string }) {
  return (
    <div className="border-border/50 bg-background/65 rounded-md border px-2.5 py-2">
      <div className="text-muted-foreground">{label}</div>
      <div className="mt-1 font-medium break-all">{value}</div>
    </div>
  )
}

function MemoMetric({
  label,
  value,
  children,
}: {
  label: string
  value?: string
  children?: React.ReactNode
}) {
  return (
    <div className="border-border/50 bg-background/65 rounded-md border px-2.5 py-2">
      <div className="text-muted-foreground">{label}</div>
      <div className="mt-1 font-medium break-all">{children ?? value}</div>
    </div>
  )
}
