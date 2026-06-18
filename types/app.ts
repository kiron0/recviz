import type { ExecutionTrace, RecursionNode } from "@/utils"

export type CanvasViewportAction = "zoom-in" | "zoom-out" | "fit"
export type CanvasBackgroundStyle = "filled" | "transparent"

export interface CanvasViewportCommand {
  action: CanvasViewportAction
  nonce: number
}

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
  showGridPattern?: boolean
  backgroundStyle?: CanvasBackgroundStyle
  readOnly?: boolean
  viewportCommand?: CanvasViewportCommand | null
  onReplay?: () => void
  onNodeClick: (node: RecursionNode) => void
  onStepChange: (step: number) => void
}
