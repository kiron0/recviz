import { buildViewerGraph, formatNodeValue } from "./recursion-visualizer"
import type { ExecutionTrace } from "./tree-builder"

export interface StructuredTraceExport {
  version: 1
  exportedAt: string
  currentStep: number
  summary: {
    totalSteps: number
    totalCalls: number
    maxDepth: number
    memoHits: number
    visibleNodeCount: number
    visibleEdgeCount: number
  }
  trace: {
    executionSequence: string[]
    nodes: Array<{
      id: string
      functionName: string
      arguments: unknown[]
      argumentsDisplay: string
      returnValue: unknown
      returnValueDisplay: string
      isMemoized: boolean
      isBaseCase: boolean
      childIds: string[]
      depth: number
      executionOrder: number
      status: "pending" | "executing" | "completed"
      timestamp: number
    }>
  }
  graph: {
    bounds: {
      width: number
      height: number
    }
    nodes: Array<{
      id: string
      x: number
      y: number
      label: string
      visibleAtSteps: number[]
    }>
    edges: Array<{
      id: string
      fromId: string
      toId: string
      callStep: number
      returnStep: number
      label: string | null
      visible: boolean
    }>
  }
}

export function buildStructuredTraceExport({
  trace,
  currentStep,
  exportedAt = new Date().toISOString(),
}: {
  trace: ExecutionTrace
  currentStep: number
  exportedAt?: string
}): StructuredTraceExport {
  const graph = buildViewerGraph(trace)
  const visibleNodeIds = new Set(
    Object.values(graph?.nodes ?? {})
      .filter((node) => node.times.some((time) => time <= currentStep))
      .map((node) => node.id)
  )
  const visibleEdges =
    graph?.edges.filter((edge) => currentStep >= edge.callStep) ?? []

  return {
    version: 1,
    exportedAt,
    currentStep,
    summary: {
      totalSteps: trace.totalSteps,
      totalCalls: trace.totalCalls,
      maxDepth: trace.maxDepth,
      memoHits: trace.memoHits,
      visibleNodeCount: visibleNodeIds.size,
      visibleEdgeCount: visibleEdges.length,
    },
    trace: {
      executionSequence: [...trace.executionSequence],
      nodes: trace.nodes.map((node) => ({
        id: node.id,
        functionName: node.functionName,
        arguments: node.arguments,
        argumentsDisplay: formatNodeValue(node.arguments),
        returnValue: node.returnValue,
        returnValueDisplay:
          node.returnValue === null || node.returnValue === undefined
            ? "pending"
            : formatNodeValue(node.returnValue),
        isMemoized: node.isMemoized,
        isBaseCase: node.isBaseCase,
        childIds: node.children.map((child) => child.id),
        depth: node.depth,
        executionOrder: node.executionOrder,
        status: node.status,
        timestamp: node.timestamp,
      })),
    },
    graph: {
      bounds: {
        width: graph?.bottomRight[0] ?? 0,
        height: graph?.bottomRight[1] ?? 0,
      },
      nodes: Object.values(graph?.nodes ?? {}).map((node) => ({
        id: node.id,
        x: node.coord[0],
        y: node.coord[1],
        label: node.argsLabel,
        visibleAtSteps: [...node.times],
      })),
      edges: (graph?.edges ?? []).map((edge) => ({
        id: edge.id,
        fromId: edge.fromId,
        toId: edge.toId,
        callStep: edge.callStep,
        returnStep: edge.returnStep,
        label: edge.label ?? null,
        visible: currentStep >= edge.callStep,
      })),
    },
  }
}
