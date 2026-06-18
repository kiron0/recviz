import type { CanvasViewportAction } from "@/types/app"
import type {
  ExecutionTrace,
  RecursionNode,
  RecursionTemplateValue,
  SavedVisualizationSession,
  VisualizationSession,
} from "@/utils"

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
  rightSidebarCollapsed?: boolean
  onRightSidebarCollapsedChange?: (collapsed: boolean) => void
  draftPersistence?: {
    status: "idle" | "saving" | "saved" | "restored" | "error"
    message: string
    updatedAt: string | null
  }
  hasStoredDraft?: boolean
  onClearStoredDraft?: () => void
  onReloadStoredDraft?: () => void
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
  savedSessions: SavedVisualizationSession[]
  activeSavedSessionId: string | null
  onSelectedSavedSessionIdChange: (id: string | null) => void
  onSaveSession: (name: string, state: EditorInputsState) => string
  onLoadSession: (sessionId: string) => string
  onDeleteSession: (sessionId: string) => string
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
