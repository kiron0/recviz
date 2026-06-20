import type {
  ExecutionTrace,
  RecursionNode,
  RecursionTemplateValue,
  VisualizationSession,
} from "@/utils"

import type { CanvasViewportAction } from "@/types/app"

export interface ComparisonSnapshot {
  memoizationEnabled: boolean
  totalCalls: number
  totalSteps: number
  maxDepth: number
  memoHits: number
  executionTime: number
  result: unknown
}

export interface EditorInputsState {
  parameters: Array<{ name: string; value: string }>
  globals: Array<{ name: string; value: string }>
}

export interface PendingWorkspaceExecution {
  args: string[]
  globals: Array<{ name: string; value: string }>
  animate: boolean
  source: "shared" | "import" | "saved"
}

export type ComparisonState = {
  isLoading: boolean
  error: string | null
  comparison: {
    memoized: ComparisonSnapshot
    plain: ComparisonSnapshot
  } | null
}

export type VisualizationSessionDraft = Pick<
  VisualizationSession,
  "selectedTemplate" | "code" | "parameters" | "globals"
> & {
  customParams: RecursionTemplateValue[]
}

export type InsightsLayout = "desktop" | "stack"

export interface InsightsPanelsProps {
  layout: InsightsLayout
  showControlPanel?: boolean
  showCanvasViewControls?: boolean
  rightSidebarCollapsed?: boolean
  onRightSidebarCollapsedChange?: (collapsed: boolean) => void
  executionSpeed: number
  onSpeedChange: (speed: number) => void
  onOpenOnboarding: () => void
  enableStepByStepAnimation: boolean
  onStepByStepAnimationToggle: (enabled: boolean) => void
  enableMemoization: boolean
  onMemoizationToggle: (enabled: boolean) => void
  onCanvasViewportAction?: (action: CanvasViewportAction) => void
  canCompare: boolean
  hasVisualization: boolean
  comparisonState: ComparisonState
  onRunComparison: () => void
  editorState: EditorInputsState
  isBusy: boolean
  onCreateShareUrl: (state: EditorInputsState) => string
  onExportSession: (state: EditorInputsState) => string
  onImportSession: (rawValue: string) => string
  totalSteps: number
  result: unknown
  executionTime: number
  memoHits: number
  totalCalls: number
  maxDepth: number
  trace: ExecutionTrace | null
  currentStep: number
  selectedNode: RecursionNode | null
}
