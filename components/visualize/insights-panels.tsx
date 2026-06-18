import type { InsightsPanelsProps } from "@/types"

import { cn } from "@/lib/utils"
import { Label } from "@/components/ui/label"
import { ScrollReveal } from "@/components/scroll-reveal"

import { ComparisonPanel } from "./comparison-panel"
import { ControlPanel } from "./control-panel"
import { DerivedInsightsPanel } from "./derived-insights-panel"
import { ExecutionStatsPanel } from "./execution-stats-panel"
import { NodeDetailsPanel } from "./node-details-panel"
import { StateAnalysisPanel } from "./state-analysis-panel"
import { WorkspacePanel } from "./workspace-panel"

export function InsightsPanels({
  layout,
  showControlPanel = true,
  rightSidebarCollapsed,
  onRightSidebarCollapsedChange,
  draftPersistence,
  hasStoredDraft,
  onClearStoredDraft,
  onReloadStoredDraft,
  executionSpeed,
  onSpeedChange,
  onOpenOnboarding,
  enableStepByStepAnimation,
  onStepByStepAnimationToggle,
  enableMemoization,
  onMemoizationToggle,
  onCanvasViewportAction,
  canCompare,
  hasVisualization,
  comparisonState,
  onRunComparison,
  editorState,
  isBusy,
  savedSessions,
  activeSavedSessionId,
  onSelectedSavedSessionIdChange,
  onSaveSession,
  onLoadSession,
  onDeleteSession,
  onCreateShareUrl,
  onExportSession,
  onImportSession,
  totalSteps,
  result,
  executionTime,
  memoHits,
  totalCalls,
  maxDepth,
  trace,
  currentStep,
  selectedNode,
}: InsightsPanelsProps) {
  return (
    <div
      data-onboarding-target="insights-sidebar"
      className={cn(
        "grid gap-4",
        layout === "desktop" && "min-h-full flex-col xl:flex"
      )}
    >
      {showControlPanel ? (
        <ControlPanel
          executionSpeed={executionSpeed}
          onSpeedChange={onSpeedChange}
          onOpenOnboarding={onOpenOnboarding}
          rightSidebarCollapsed={rightSidebarCollapsed}
          onRightSidebarCollapsedChange={onRightSidebarCollapsedChange}
          enableStepByStepAnimation={enableStepByStepAnimation}
          onStepByStepAnimationToggle={onStepByStepAnimationToggle}
          enableMemoization={enableMemoization}
          onMemoizationToggle={onMemoizationToggle}
          hasVisualization={hasVisualization}
          onCanvasViewportAction={onCanvasViewportAction}
        />
      ) : null}
      <ComparisonPanel
        canCompare={canCompare}
        hasVisualization={hasVisualization}
        isLoading={comparisonState.isLoading}
        error={comparisonState.error}
        comparison={comparisonState.comparison}
        onRunComparison={onRunComparison}
      />
      <WorkspacePanel
        editorState={editorState}
        hasVisualization={hasVisualization}
        isLoading={isBusy}
        draftPersistence={draftPersistence}
        hasStoredDraft={hasStoredDraft}
        onClearStoredDraft={onClearStoredDraft}
        onReloadStoredDraft={onReloadStoredDraft}
        savedSessions={savedSessions}
        selectedSavedSessionId={activeSavedSessionId}
        onSelectedSavedSessionIdChange={onSelectedSavedSessionIdChange}
        onSaveSession={onSaveSession}
        onLoadSession={onLoadSession}
        onDeleteSession={onDeleteSession}
        onCreateShareUrl={onCreateShareUrl}
        onExportSession={onExportSession}
        onImportSession={onImportSession}
      />
      <ScrollReveal delay={0.04} y={20}>
        <ExecutionStatsPanel
          totalSteps={totalSteps}
          result={result}
          executionTime={executionTime}
          memoHits={memoHits}
          totalCalls={totalCalls}
          maxDepth={maxDepth}
        />
      </ScrollReveal>
      <ScrollReveal delay={0.08} y={20}>
        <DerivedInsightsPanel
          trace={trace}
          comparison={comparisonState.comparison}
        />
      </ScrollReveal>
      <ScrollReveal delay={0.12} y={20}>
        <StateAnalysisPanel
          trace={trace}
          currentStep={currentStep}
          enableMemoization={enableMemoization}
        />
      </ScrollReveal>
      {selectedNode ? (
        <ScrollReveal delay={0.16} y={20}>
          <NodeDetailsPanel node={selectedNode} />
        </ScrollReveal>
      ) : (
        <ScrollReveal delay={0.16} y={20}>
          <div
            data-onboarding-target="node-details-empty"
            className="border-border/70 bg-card/40 space-y-1 rounded-xl border p-4 shadow-sm backdrop-blur-sm"
          >
            <Label>Node Details</Label>
            <p className="text-muted-foreground text-sm">
              Click any node in graph to inspect its arguments and return value.
            </p>
            <div className="border-border/60 bg-muted/15 text-muted-foreground flex min-h-55 items-center justify-center rounded-lg border border-dashed px-4 text-center text-sm">
              Canvas nodes represent individual recursive calls. Select one to
              inspect full inputs and output here.
            </div>
          </div>
        </ScrollReveal>
      )}
    </div>
  )
}
