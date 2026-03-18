import { formatNodeValue } from "./recursion-visualizer"
import type { ExecutionTrace } from "./tree-builder"

export interface TraceInsights {
  averageBranchingFactor: number
  maxBranchingFactor: number
  repeatedSubproblemCount: number
  overlappingSignatureCount: number
  uniqueSubproblemCount: number
  memoizationSavingsPercent: number | null
  savedCalls: number | null
  plainCallCount: number | null
}

interface TraceInsightsOptions {
  plainTotalCalls?: number | null
  memoizedTotalCalls?: number | null
}

function buildSubproblemSignature(
  functionName: string,
  argumentsList: unknown[]
): string {
  return `${functionName}(${argumentsList.map((value) => formatNodeValue(value)).join(", ")})`
}

export function summarizeTraceInsights(
  trace: ExecutionTrace | null,
  options: TraceInsightsOptions = {}
): TraceInsights | null {
  if (!trace || trace.nodes.length === 0) {
    return null
  }

  const branchingNodes = trace.nodes.filter((node) => node.children.length > 0)
  const totalBranches = branchingNodes.reduce(
    (sum, node) => sum + node.children.length,
    0
  )
  const maxBranchingFactor = branchingNodes.reduce(
    (max, node) => Math.max(max, node.children.length),
    0
  )
  const averageBranchingFactor =
    branchingNodes.length > 0 ? totalBranches / branchingNodes.length : 0

  const signatureCounts = new Map<string, number>()

  for (const node of trace.nodes) {
    const signature = buildSubproblemSignature(
      node.functionName,
      node.arguments
    )
    signatureCounts.set(signature, (signatureCounts.get(signature) ?? 0) + 1)
  }

  let repeatedSubproblemCount = 0
  let overlappingSignatureCount = 0

  for (const count of signatureCounts.values()) {
    if (count > 1) {
      repeatedSubproblemCount += count - 1
      overlappingSignatureCount++
    }
  }

  const plainCallCount =
    typeof options.plainTotalCalls === "number" ? options.plainTotalCalls : null
  const memoizedCallCount =
    typeof options.memoizedTotalCalls === "number"
      ? options.memoizedTotalCalls
      : null
  const savedCalls =
    plainCallCount !== null && memoizedCallCount !== null
      ? Math.max(plainCallCount - memoizedCallCount, 0)
      : null
  const memoizationSavingsPercent =
    plainCallCount !== null && plainCallCount > 0 && savedCalls !== null
      ? (savedCalls / plainCallCount) * 100
      : null

  return {
    averageBranchingFactor,
    maxBranchingFactor,
    repeatedSubproblemCount,
    overlappingSignatureCount,
    uniqueSubproblemCount: signatureCounts.size,
    memoizationSavingsPercent,
    savedCalls,
    plainCallCount,
  }
}
