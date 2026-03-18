import type { ExecutionTrace, RecursionNode } from "@/utils"

export interface BeforeInstallPromptEvent extends Event {
  readonly platforms?: string[]
  readonly userChoice: Promise<{
    outcome: "accepted" | "dismissed"
    platform: string
  }>
  prompt: () => Promise<void>
}

export interface QTCell {
  x0: number
  y0: number
  x1: number
  y1: number
  cx: number
  cy: number
  mass: number
  bodyIdx: number
  children: (QTCell | null)[]
}

export interface VisualizationCanvasProps {
  executionId: number
  trace: ExecutionTrace
  currentStep: number
  showHeader?: boolean
  readOnly?: boolean
  onNodeClick: (node: RecursionNode) => void
  onStepChange: (step: number) => void
}
