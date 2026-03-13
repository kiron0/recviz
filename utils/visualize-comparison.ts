import type { ComparisonSnapshot } from "@/types"
import { buildExecutionTree } from "@/utils"

interface ComparisonSourceResult {
  trace: import("@/utils").ExecutionEvent[]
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
