import { buildExecutionTree } from "@/lib/tree-builder"

import type { ComparisonSnapshot } from "./comparison-panel"

interface ComparisonSourceResult {
  trace: import("@/lib/executor").ExecutionEvent[]
  result: unknown
  executionTime: number
}

export function summarizeComparisonSnapshot(
  result: ComparisonSourceResult,
  memoizationEnabled: boolean
): ComparisonSnapshot {
  const trace = buildExecutionTree(result.trace)

  return {
    memoizationEnabled,
    totalCalls: trace.totalCalls,
    totalSteps: trace.totalSteps,
    maxDepth: trace.maxDepth,
    memoHits: trace.memoHits,
    executionTime: result.executionTime,
    result: result.result,
  }
}
