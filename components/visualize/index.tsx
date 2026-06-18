"use client"

import * as React from "react"
import type { CanvasViewportAction, CanvasViewportCommand } from "@/types/app"
import { Config } from "@/config"
import type { EditorInputsState, PendingWorkspaceExecution } from "@/types"
import type { RecursionTemplateValue } from "@/utils"
import {
  buildVisualizationSession,
  CUSTOM_BOILERPLATE_CODE,
  CUSTOM_TEMPLATE_KEY,
  decodeVisualizationSession,
  DEFAULT_MAX_STEPS,
  encodeVisualizationSession,
  extractFunctionName,
  getSavedVisualizationSessionsStorageKey,
  parseArguments,
  parseGlobalVariables,
  RECURSION_TEMPLATES,
  removeSavedVisualizationSession,
  summarizeComparisonSnapshot,
  upsertSavedVisualizationSession,
  type VisualizationSession,
  type VisualizationSessionDraftInput,
} from "@/utils"
import { toast } from "sonner"

import { cn } from "@/lib/utils"
import { useRecursionExecution } from "@/hooks/use-recursion-execution"

import { VisualizationCanvas } from "./canvas"
import { CodeEditor } from "./code-editor"
import { ControlPanel } from "./control-panel"
import { useMediaQuery } from "./hooks/use-media-query"
import { useSidebarLayout } from "./hooks/use-sidebar-layout"
import { useVisualizerState } from "./hooks/use-visualizer-state"
import { useVisualizerTelemetry } from "./hooks/use-visualizer-telemetry"
import { InsightsPanels } from "./insights-panels"
import { DesktopLayout } from "./layouts/desktop-layout"
import { MobileLayout } from "./layouts/mobile-layout"
import { TabletLayout } from "./layouts/tablet-layout"
import {
  buildTemplateEditorInputs,
  syncCustomParameterState,
} from "./lib/editor-state"
import {
  clearStoredDraft,
  loadCustomCode,
  loadCustomParams,
  loadOnboardingVisibility,
  loadSavedSessions,
  loadStoredDraft,
  parseImportedSession,
  persistCustomDraft,
  persistDraft,
  persistOnboardingCompletion,
  persistSavedSessions,
} from "./lib/persistence"
import { executeRecursiveFunctionWithWorker } from "./lib/worker-client"
import { OnboardingPanel } from "./onboarding-panel"
import { TemplateSelector } from "./template-selector"
import { VisualizationBusyState } from "./visualization-busy-state"
import { VisualizationEmptyState } from "./visualization-empty-state"
import { VisualizerSkeleton } from "./visualizer-skeleton"

const TABLET_ONBOARDING_SHEET_DELAY_MS = 350

export function Visualizer() {
  const initialSavedSessions = React.useMemo(() => loadSavedSessions(), [])
  const initialOnboardingVisibility = React.useMemo(
    () => loadOnboardingVisibility(),
    []
  )
  const { state, actions } = useVisualizerState({
    savedSessions: initialSavedSessions,
    showOnboarding: initialOnboardingVisibility,
  })
  const hasHydratedRef = React.useRef(false)
  const pendingWorkspaceExecutionRef =
    React.useRef<PendingWorkspaceExecution | null>(null)
  const [
    pendingWorkspaceExecutionVersion,
    setPendingWorkspaceExecutionVersion,
  ] = React.useState(0)
  const [canvasViewportCommand, setCanvasViewportCommand] =
    React.useState<CanvasViewportCommand | null>(null)
  const handleCanvasViewportAction = React.useCallback(
    (action: CanvasViewportAction) => {
      setCanvasViewportCommand({ action, nonce: Date.now() })
    },
    []
  )
  const isMobileViewport = useMediaQuery("(max-width: 767px)")
  const isDesktopViewport = useMediaQuery("(min-width: 1280px)")
  const trackVisualizerEvent = useVisualizerTelemetry()
  const lastCustomDraftRef = React.useRef<{
    code: string
    customParams: RecursionTemplateValue[]
    inputs: EditorInputsState
  }>({
    code: CUSTOM_BOILERPLATE_CODE,
    customParams: [],
    inputs: buildTemplateEditorInputs(CUSTOM_TEMPLATE_KEY),
  })
  const lastEditorInputsRef = React.useRef<EditorInputsState>(
    buildTemplateEditorInputs("fibonacci")
  )

  const {
    selectedTemplate,
    code,
    enableStepByStepAnimation,
    enableMemoization,
    selectedNode,
    customParams,
    editorInputs,
    editorSeedVersion,
    savedSessions,
    restoreSource,
    activeSavedSessionId,
    comparisonState,
    showOnboarding,
    draftPersistence,
  } = state
  const {
    setCode,
    setSelectedNode,
    setCustomParams,
    setEditorInputs,
    setSavedSessions,
    setRestoreSource,
    setActiveSavedSessionId,
    setShowOnboarding,
    setEnableStepByStepAnimation,
    setEnableMemoization,
    setComparisonState,
    resetComparisonState,
    applySessionState,
    selectTemplateState,
    setDraftPersistence,
  } = actions

  const isCustomMode = selectedTemplate === CUSTOM_TEMPLATE_KEY
  const hasStoredDraft = draftPersistence.status !== "idle"
  const savedSessionsStorageKey = React.useMemo(
    () => getSavedVisualizationSessionsStorageKey(Config.keys.storageKey),
    []
  )
  const {
    setActiveMobilePanel,
    setIsTabletInsightsOpen,
    leftSidebarCollapsed,
    setLeftSidebarCollapsed,
    rightSidebarCollapsed,
    setRightSidebarCollapsed,
    isTabletViewport,
    visibleMobilePanel,
    visibleTabletInsightsOpen,
  } = useSidebarLayout({
    isMobileViewport,
    isDesktopViewport,
  })

  const template = React.useMemo(
    () =>
      isCustomMode
        ? {
            ...RECURSION_TEMPLATES[CUSTOM_TEMPLATE_KEY],
            parameters: customParams,
          }
        : RECURSION_TEMPLATES[selectedTemplate],
    [customParams, isCustomMode, selectedTemplate]
  )

  const {
    trace,
    executionId,
    currentStep,
    isLoading,
    error,
    diagnostic,
    executionSpeed,
    result,
    executionTime,
    executeWithArgs,
    clearExecution,
    clearExecutionFeedback,
    setCurrentStep,
    setExecutionSpeed,
    replayExecution,
    getTreeRoot,
  } = useRecursionExecution({
    code,
    argumentTypes: template.parameters.map((parameter) => parameter.type),
    enableStepByStepAnimation,
    enableMemoization,
    maxSteps: DEFAULT_MAX_STEPS,
  })
  const executeWithArgsRef = React.useRef(executeWithArgs)

  const treeRoot = getTreeRoot()
  const hasVisualization = Boolean(trace && treeRoot)
  const isRestoringSession = restoreSource !== null
  const isBusy = isLoading || isRestoringSession

  React.useEffect(() => {
    executeWithArgsRef.current = executeWithArgs
  }, [executeWithArgs])

  React.useEffect(() => {
    if (!error) return

    toast.error("Execution failed", {
      description: error,
    })
  }, [error])

  React.useEffect(() => {
    if (!comparisonState.error) return

    toast.error("Comparison failed", {
      description: comparisonState.error,
    })
  }, [comparisonState.error])

  const buildDraft = React.useCallback(
    (inputs: EditorInputsState): VisualizationSessionDraftInput => ({
      selectedTemplate,
      code,
      customParams,
      parameters: inputs.parameters,
      globals: inputs.globals,
      settings: {
        enableStepByStepAnimation,
        enableMemoization,
        executionSpeed,
      },
    }),
    [
      code,
      customParams,
      enableMemoization,
      enableStepByStepAnimation,
      executionSpeed,
      selectedTemplate,
    ]
  )

  const applySession = React.useCallback(
    (
      session: VisualizationSession,
      options?: {
        rerun?: boolean
        animate?: boolean
        source?: PendingWorkspaceExecution["source"]
      }
    ) => {
      const nextCustomParams = session.customParams ?? []
      const nextInputs = buildTemplateEditorInputs(
        session.selectedTemplate,
        nextCustomParams
      )

      applySessionState(
        session,
        options?.rerun ? (options.source ?? "saved") : null
      )
      setExecutionSpeed(session.settings.executionSpeed)
      if (options?.rerun) {
        const source = options.source ?? "saved"
        pendingWorkspaceExecutionRef.current = {
          args: (session.parameters.length > 0
            ? session.parameters
            : nextInputs.parameters
          ).map((parameter) => parameter.value),
          globals:
            session.globals.length > 0 ? session.globals : nextInputs.globals,
          animate: options.animate ?? false,
          source,
        }
        setPendingWorkspaceExecutionVersion((value) => value + 1)
      } else {
        pendingWorkspaceExecutionRef.current = null
      }
      clearExecution()
    },
    [applySessionState, clearExecution, setExecutionSpeed]
  )

  React.useEffect(() => {
    const nextExecution = pendingWorkspaceExecutionRef.current
    if (!nextExecution) return

    pendingWorkspaceExecutionRef.current = null

    const runRestore = async () => {
      setSelectedNode(null)

      try {
        await executeWithArgsRef.current(
          nextExecution.args,
          nextExecution.globals,
          { animate: nextExecution.animate }
        )
      } finally {
        setRestoreSource(null)
      }
    }

    void runRestore()
  }, [pendingWorkspaceExecutionVersion, setRestoreSource, setSelectedNode])

  React.useEffect(() => {
    const timeout = window.setTimeout(() => {
      try {
        const searchParams = new URLSearchParams(window.location.search)
        const sharedState = searchParams.get(Config.keys.shareParam)
        if (sharedState) {
          applySession(decodeVisualizationSession(sharedState), {
            rerun: true,
            animate: false,
            source: "shared",
          })
          setDraftPersistence({
            status: "restored",
            message: "Loaded shared snapshot.",
            updatedAt: new Date().toLocaleTimeString(),
          })
        } else {
          const draft = loadStoredDraft()
          if (draft) {
            applySession(draft)
            setDraftPersistence({
              status: "restored",
              message: "Restored local draft.",
              updatedAt: new Date().toLocaleTimeString(),
            })
          }
        }
      } catch {
      } finally {
        hasHydratedRef.current = true
      }
    }, 0)

    return () => window.clearTimeout(timeout)
  }, [applySession, savedSessionsStorageKey, setDraftPersistence])

  React.useEffect(() => {
    if (!isCustomMode) return

    lastCustomDraftRef.current = {
      code,
      customParams,
      inputs: editorInputs,
    }

    try {
      persistCustomDraft(code, customParams)
    } catch {}
  }, [code, customParams, editorInputs, isCustomMode])

  React.useEffect(() => {
    if (!hasHydratedRef.current) return

    try {
      setDraftPersistence({
        status: "saving",
        message: "Saving draft...",
        updatedAt: null,
      })
      persistDraft(buildVisualizationSession(buildDraft(editorInputs)))
      setDraftPersistence({
        status: "saved",
        message: "Draft saved locally.",
        updatedAt: new Date().toLocaleTimeString(),
      })
    } catch {}
  }, [buildDraft, editorInputs, setDraftPersistence])

  React.useEffect(() => {
    if (!hasHydratedRef.current) return

    try {
      persistSavedSessions(savedSessionsStorageKey, savedSessions)
    } catch {}
  }, [savedSessions, savedSessionsStorageKey])

  const completeOnboarding = React.useCallback(() => {
    persistOnboardingCompletion()
  }, [])

  const openOnboarding = React.useCallback(() => {
    trackVisualizerEvent("onboarding.open")
    setShowOnboarding(true)
  }, [setShowOnboarding, trackVisualizerEvent])

  const handleBeforeOnboardingStepChange = React.useCallback(
    async (nextStep: number, currentStep: number) => {
      if (!isTabletViewport) {
        return
      }

      if (currentStep === 5 && nextStep === 6) {
        setIsTabletInsightsOpen(true)

        await new Promise((resolve) =>
          window.setTimeout(resolve, TABLET_ONBOARDING_SHEET_DELAY_MS)
        )

        return
      }

      if (currentStep === 6 && nextStep === 5) {
        setIsTabletInsightsOpen(false)

        await new Promise((resolve) =>
          window.setTimeout(resolve, TABLET_ONBOARDING_SHEET_DELAY_MS)
        )
      }
    },
    [isTabletViewport, setIsTabletInsightsOpen]
  )

  const handleTemplateSelect = (templateName: string) => {
    trackVisualizerEvent("template.change", { templateName })
    const nextTemplateState =
      templateName === CUSTOM_TEMPLATE_KEY
        ? (() => {
            const remembered = lastCustomDraftRef.current
            if (remembered.code !== CUSTOM_BOILERPLATE_CODE) {
              return {
                code: remembered.code,
                customParams: remembered.customParams,
                editorInputs: remembered.inputs,
              }
            }

            const savedCode = loadCustomCode()
            const savedParams = loadCustomParams()
            const synced = syncCustomParameterState(
              savedCode,
              savedParams,
              buildTemplateEditorInputs(CUSTOM_TEMPLATE_KEY, savedParams)
            )
            return {
              code: savedCode,
              customParams: synced.params,
              editorInputs: synced.inputs,
            }
          })()
        : {
            code: RECURSION_TEMPLATES[templateName].code,
            customParams: [],
            editorInputs: buildTemplateEditorInputs(templateName),
          }

    selectTemplateState({
      templateName,
      code: nextTemplateState.code,
      customParams: nextTemplateState.customParams,
      editorInputs: nextTemplateState.editorInputs,
    })
    resetComparisonState()
    clearExecutionFeedback()
  }

  const handleCustomParametersChange = (params: RecursionTemplateValue[]) => {
    setCustomParams(params)
  }

  const handleCodeChange = React.useCallback(
    (nextCode: string) => {
      setCode(nextCode)
      clearExecutionFeedback()

      if (!isCustomMode) {
        return
      }

      const syncedState = syncCustomParameterState(
        nextCode,
        customParams,
        editorInputs
      )

      setCustomParams(syncedState.params)
      setEditorInputs(syncedState.inputs)
    },
    [
      clearExecutionFeedback,
      customParams,
      editorInputs,
      isCustomMode,
      setCode,
      setCustomParams,
      setEditorInputs,
    ]
  )

  const handleExecute = (
    args: string[],
    globalVariables: Array<{ name: string; value: string }>
  ) => {
    setEditorInputs({
      parameters: editorInputs.parameters.map((parameter, index) => ({
        name: parameter.name,
        value: args[index] ?? parameter.value,
      })),
      globals:
        globalVariables.length > 0 ? globalVariables : editorInputs.globals,
    })
    setSelectedNode(null)
    resetComparisonState()
    executeWithArgs(args, globalVariables)
  }

  const handleClear = () => {
    setSelectedNode(null)
    resetComparisonState()
    clearExecution()
  }

  const handleEditorStateChange = React.useCallback(
    (inputs: EditorInputsState) => {
      const previousInputs = lastEditorInputsRef.current
      lastEditorInputsRef.current = inputs

      if (
        JSON.stringify(previousInputs) !== JSON.stringify(inputs) &&
        (error || diagnostic)
      ) {
        clearExecutionFeedback()
      }

      setEditorInputs(inputs)
    },
    [clearExecutionFeedback, diagnostic, error, setEditorInputs]
  )

  const handleSaveSession = React.useCallback(
    (name: string, inputs: EditorInputsState) => {
      const normalizedName = name.trim()
      const existing = savedSessions.find(
        (session) => session.id === activeSavedSessionId
      )
      const shouldUpdateExisting =
        existing?.name.trim().toLowerCase() === normalizedName.toLowerCase()
      const session = buildVisualizationSession(buildDraft(inputs), {
        id: shouldUpdateExisting ? existing?.id : undefined,
        createdAt: shouldUpdateExisting ? existing?.createdAt : undefined,
        name: normalizedName,
      })

      setSavedSessions(
        upsertSavedVisualizationSession(savedSessions, session, normalizedName)
      )
      setActiveSavedSessionId(session.id)

      return shouldUpdateExisting
        ? `Updated "${normalizedName}" in your ${Config.title} workspace.`
        : `Saved "${normalizedName}" to your ${Config.title} workspace.`
    },
    [
      activeSavedSessionId,
      buildDraft,
      savedSessions,
      setActiveSavedSessionId,
      setSavedSessions,
    ]
  )

  const handleLoadSession = React.useCallback(
    (id: string) => {
      trackVisualizerEvent("workspace.load", { id })
      const session = savedSessions.find((entry) => entry.id === id)
      if (!session) {
        throw new Error("That saved visualization no longer exists.")
      }

      applySession(session, { rerun: true, animate: false, source: "saved" })
      setActiveSavedSessionId(session.id)

      return `Loaded "${session.name}" and reran the visualization.`
    },
    [applySession, savedSessions, setActiveSavedSessionId, trackVisualizerEvent]
  )

  const handleDeleteSession = React.useCallback(
    (id: string) => {
      const session = savedSessions.find((entry) => entry.id === id)
      if (!session) {
        throw new Error("That saved visualization no longer exists.")
      }

      setSavedSessions(removeSavedVisualizationSession(savedSessions, id))
      if (activeSavedSessionId === id) {
        setActiveSavedSessionId(null)
      }

      return `Deleted "${session.name}".`
    },
    [
      activeSavedSessionId,
      savedSessions,
      setActiveSavedSessionId,
      setSavedSessions,
    ]
  )

  const handleCreateShareUrl = React.useCallback(
    (inputs: EditorInputsState) => {
      const session = buildVisualizationSession(buildDraft(inputs))
      const shareCode = encodeVisualizationSession(session)
      const url = new URL("/visualize", window.location.origin)
      url.searchParams.set(Config.keys.shareParam, shareCode)
      return url.toString()
    },
    [buildDraft]
  )

  const handleExportSession = React.useCallback(
    (inputs: EditorInputsState) =>
      JSON.stringify(buildVisualizationSession(buildDraft(inputs)), null, 2),
    [buildDraft]
  )

  const handleImportSession = React.useCallback(
    (rawValue: string) => {
      const session = parseImportedSession(rawValue)
      applySession(session, {
        rerun: true,
        animate: false,
        source: "import",
      })
      setActiveSavedSessionId(null)

      return `Imported "${session.name ?? session.selectedTemplate}" and reran the visualization.`
    },
    [applySession, setActiveSavedSessionId]
  )

  const handleClearStoredDraft = React.useCallback(() => {
    clearStoredDraft()
    setDraftPersistence({
      status: "idle",
      message: "Draft cleared.",
      updatedAt: new Date().toLocaleTimeString(),
    })
  }, [setDraftPersistence])

  const handleReloadStoredDraft = React.useCallback(() => {
    const draft = loadStoredDraft()
    if (!draft) {
      throw new Error("No stored draft found.")
    }

    applySession(draft)
    setDraftPersistence({
      status: "restored",
      message: "Reloaded local draft.",
      updatedAt: new Date().toLocaleTimeString(),
    })
  }, [applySession, setDraftPersistence])

  const handleRunComparison = React.useCallback(async () => {
    try {
      setComparisonState({
        isLoading: true,
        error: null,
        comparison: null,
      })

      const functionName = extractFunctionName(code)
      const args = parseArguments(
        editorInputs.parameters.map((parameter) => parameter.value),
        template.parameters.map((parameter) => parameter.type)
      )
      const globalVariables = parseGlobalVariables(
        editorInputs.globals
          .filter((row) => row.name.trim() || row.value.trim())
          .map((row) => ({
            name: row.name,
            value: row.value,
          })),
        functionName
      )

      const [plainResult, memoizedResult] = await Promise.all([
        executeRecursiveFunctionWithWorker({
          code,
          functionName,
          args,
          globalVariables,
          enableMemoization: false,
          maxSteps: DEFAULT_MAX_STEPS,
        }),
        executeRecursiveFunctionWithWorker({
          code,
          functionName,
          args,
          globalVariables,
          enableMemoization: true,
          maxSteps: DEFAULT_MAX_STEPS,
        }),
      ])

      if (!plainResult.success) {
        throw new Error(
          plainResult.error || "Plain execution failed during comparison."
        )
      }

      if (!memoizedResult.success) {
        throw new Error(
          memoizedResult.error || "Memoized execution failed during comparison."
        )
      }

      setComparisonState({
        isLoading: false,
        error: null,
        comparison: {
          plain: summarizeComparisonSnapshot(plainResult, false),
          memoized: summarizeComparisonSnapshot(memoizedResult, true),
        },
      })
    } catch (error) {
      setComparisonState({
        isLoading: false,
        error:
          error instanceof Error
            ? error.message
            : "Failed to compare memoized and plain runs.",
        comparison: null,
      })
    }
  }, [
    code,
    editorInputs.globals,
    editorInputs.parameters,
    setComparisonState,
    template.parameters,
  ])

  if (isMobileViewport === undefined || isDesktopViewport === undefined) {
    return <VisualizerSkeleton />
  }

  const templateSelectorContent = (
    <TemplateSelector
      selectedTemplate={selectedTemplate}
      onTemplateSelect={handleTemplateSelect}
    />
  )

  const codeEditorProps = {
    code,
    onCodeChange: handleCodeChange,
    globalVariables: template.globalVariables,
    parameters: template.parameters,
    initialParameterValues: editorInputs.parameters,
    initialGlobalValues: editorInputs.globals,
    seedVersion: editorSeedVersion,
    onEditorStateChange: handleEditorStateChange,
    onExecute: handleExecute,
    onClear: handleClear,
    canClear: Boolean(trace),
    isLoading: isBusy,
    error,
    diagnostic,
    isCustomMode,
    onCustomParametersChange: handleCustomParametersChange,
  }

  const editorPanelsContent = (
    <div className="flex min-h-0 flex-1 flex-col gap-4">
      {templateSelectorContent}
      <CodeEditor key={selectedTemplate} {...codeEditorProps} />
    </div>
  )

  const tabletEditorContent = (
    <CodeEditor
      key={`tablet-${selectedTemplate}`}
      {...codeEditorProps}
      constrainedLayout
    />
  )

  const insightsPanelsContent = (
    <InsightsPanels
      layout={isDesktopViewport ? "desktop" : "stack"}
      showControlPanel={!isMobileViewport}
      draftPersistence={draftPersistence}
      hasStoredDraft={hasStoredDraft}
      onClearStoredDraft={handleClearStoredDraft}
      onReloadStoredDraft={handleReloadStoredDraft}
      rightSidebarCollapsed={isDesktopViewport ? rightSidebarCollapsed : false}
      onRightSidebarCollapsedChange={
        isDesktopViewport ? setRightSidebarCollapsed : undefined
      }
      executionSpeed={executionSpeed}
      onSpeedChange={setExecutionSpeed}
      onOpenOnboarding={openOnboarding}
      enableStepByStepAnimation={enableStepByStepAnimation}
      onStepByStepAnimationToggle={setEnableStepByStepAnimation}
      enableMemoization={enableMemoization}
      onMemoizationToggle={setEnableMemoization}
      onCanvasViewportAction={handleCanvasViewportAction}
      canCompare={template.memoizable}
      hasVisualization={hasVisualization}
      comparisonState={comparisonState}
      onRunComparison={handleRunComparison}
      editorState={editorInputs}
      isBusy={isBusy}
      savedSessions={savedSessions}
      activeSavedSessionId={activeSavedSessionId}
      onSelectedSavedSessionIdChange={setActiveSavedSessionId}
      onSaveSession={handleSaveSession}
      onLoadSession={handleLoadSession}
      onDeleteSession={handleDeleteSession}
      onCreateShareUrl={handleCreateShareUrl}
      onExportSession={handleExportSession}
      onImportSession={handleImportSession}
      totalSteps={trace?.totalSteps || 0}
      result={result}
      executionTime={executionTime}
      memoHits={trace?.memoHits || 0}
      totalCalls={trace?.totalCalls || 0}
      maxDepth={trace?.maxDepth || 0}
      trace={trace}
      currentStep={currentStep}
      selectedNode={selectedNode}
    />
  )

  const canvasContent = isBusy ? (
    <VisualizationBusyState
      isRestoringSession={isRestoringSession}
      restoreSource={restoreSource}
    />
  ) : trace && treeRoot ? (
    <VisualizationCanvas
      executionId={executionId}
      trace={trace}
      currentStep={currentStep}
      viewportCommand={canvasViewportCommand}
      onReplay={replayExecution}
      onNodeClick={(node) => setSelectedNode(node)}
      onStepChange={setCurrentStep}
    />
  ) : (
    <VisualizationEmptyState />
  )

  return (
    <div
      className={cn(
        "bg-background text-foreground flex flex-col overflow-hidden",
        isMobileViewport ? "h-svh" : "h-dvh"
      )}
    >
      <main
        id="main-content"
        className={cn(
          "flex min-h-0 flex-1 flex-col overflow-hidden",
          isDesktopViewport ? "p-5" : "p-0"
        )}
      >
        {isDesktopViewport ? (
          <DesktopLayout
            editorPanelsContent={editorPanelsContent}
            insightsPanelsContent={insightsPanelsContent}
            canvasContent={canvasContent}
            leftSidebarCollapsed={leftSidebarCollapsed}
            onLeftSidebarCollapsedChange={(collapsed) => {
              trackVisualizerEvent("sidebar.left", { collapsed })
              setLeftSidebarCollapsed(collapsed)
            }}
            rightSidebarCollapsed={rightSidebarCollapsed}
            onRightSidebarCollapsedChange={(collapsed) => {
              trackVisualizerEvent("sidebar.right", { collapsed })
              setRightSidebarCollapsed(collapsed)
            }}
          />
        ) : isTabletViewport ? (
          <TabletLayout
            templateSelectorContent={templateSelectorContent}
            editorContent={tabletEditorContent}
            insightsPanelsContent={insightsPanelsContent}
            canvasContent={canvasContent}
            insightsOpen={visibleTabletInsightsOpen}
            insightsLocked={showOnboarding && visibleTabletInsightsOpen}
            leftSidebarCollapsed={leftSidebarCollapsed}
            onLeftSidebarCollapsedChange={(collapsed) => {
              trackVisualizerEvent("sidebar.left", { collapsed })
              setLeftSidebarCollapsed(collapsed)
            }}
            onInsightsOpenChange={setIsTabletInsightsOpen}
          />
        ) : (
          <MobileLayout
            canvasContent={canvasContent}
            editorPanelsContent={editorPanelsContent}
            optionsContent={
              <ControlPanel
                executionSpeed={executionSpeed}
                onSpeedChange={setExecutionSpeed}
                onOpenOnboarding={openOnboarding}
                enableStepByStepAnimation={enableStepByStepAnimation}
                onStepByStepAnimationToggle={setEnableStepByStepAnimation}
                enableMemoization={enableMemoization}
                onMemoizationToggle={setEnableMemoization}
                hasVisualization={hasVisualization}
                onCanvasViewportAction={handleCanvasViewportAction}
              />
            }
            insightsPanelsContent={insightsPanelsContent}
            activePanel={visibleMobilePanel}
            onActivePanelChange={setActiveMobilePanel}
          />
        )}
      </main>
      {showOnboarding ? (
        <OnboardingPanel
          open={showOnboarding}
          onOpenChange={(open) => {
            setShowOnboarding(open)
            if (!open) {
              completeOnboarding()
            }
          }}
          onComplete={completeOnboarding}
          onBeforeStepChange={handleBeforeOnboardingStepChange}
        />
      ) : null}
    </div>
  )
}
