import type { ExecutionTrace, RecursionNode } from "@/lib/tree-builder"

export interface VisualizationCanvasProps {
  executionId: number
  trace: ExecutionTrace
  currentStep: number
  onNodeClick: (node: RecursionNode) => void
  onStepChange: (step: number) => void
}

