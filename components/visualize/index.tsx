"use client"

import * as React from "react"
import { Config } from "@/config"
import type {
  ComparisonState,
  EditorInputsState,
  PendingWorkspaceExecution,
} from "@/types"
import type { RecursionNode, RecursionTemplateValue } from "@/utils"
import {
  buildVisualizationSession,
  CUSTOM_BOILERPLATE_CODE,
  CUSTOM_TEMPLATE_KEY,
  decodeVisualizationSession,
  DEFAULT_MAX_STEPS,
  encodeVisualizationSession,
  executeRecursiveFunction,
  extractFunctionName,
  getSavedVisualizationSessionsStorageKey,
  parseArguments,
  parseGlobalVariables,
  parseSavedVisualizationSessions,
  parseVisualizationSession,
  RECURSION_TEMPLATES,
  removeSavedVisualizationSession,
  summarizeComparisonSnapshot,
  upsertSavedVisualizationSession,
  type SavedVisualizationSession,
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
import { InsightsPanels } from "./insights-panels"
import { DesktopLayout } from "./layouts/desktop-layout"
import { MobileLayout } from "./layouts/mobile-layout"
import { TabletLayout } from "./layouts/tablet-layout"
import { OnboardingPanel } from "./onboarding-panel"
import { TemplateSelector } from "./template-selector"
import { VisualizationBusyState } from "./visualization-busy-state"
import { VisualizationEmptyState } from "./visualization-empty-state"

const LS_CUSTOM_CODE = Config.keys.customCode
const LS_CUSTOM_PARAMS = Config.keys.customParams
const TABLET_ONBOARDING_SHEET_DELAY_MS = 350

function loadCustomCode(): string {
  try {
    return localStorage.getItem(LS_CUSTOM_CODE) ?? CUSTOM_BOILERPLATE_CODE
  } catch {
    return CUSTOM_BOILERPLATE_CODE
  }
}

function loadCustomParams(): RecursionTemplateValue[] {
  try {
    const raw = localStorage.getItem(LS_CUSTOM_PARAMS)
    if (!raw) return []
    return JSON.parse(raw) as RecursionTemplateValue[]
  } catch {
    return []
  }
}

function loadSavedSessions(storageKey: string): SavedVisualizationSession[] {
  try {
    const raw = localStorage.getItem(storageKey)
    return raw ? parseSavedVisualizationSessions(JSON.parse(raw)) : []
  } catch {
    return []
  }
}

function loadShouldShowOnboarding(): boolean {
  try {
    const raw = localStorage.getItem(Config.keys.onboarding)
    if (!raw) return true

    if (raw === "completed") {
      return false
    }

    const parsed = JSON.parse(raw) as { expiresAt?: number } | null
    if (typeof parsed?.expiresAt !== "number") {
      return true
    }

    if (parsed.expiresAt <= Date.now()) {
      localStorage.removeItem(Config.keys.onboarding)
      return true
    }

    return false
  } catch {
    return true
  }
}

function buildParameterRows(parameters: RecursionTemplateValue[]) {
  return parameters.map((parameter) => ({
    name: parameter.name,
    value: String(parameter.defaultValue),
  }))
}

function buildGlobalRows(globalVariables?: RecursionTemplateValue[]) {
  if (!globalVariables || globalVariables.length === 0) {
    return [{ name: "", value: "" }]
  }

  return globalVariables.map((variable) => ({
    name: variable.name,
    value: String(variable.defaultValue),
  }))
}

function buildTemplateEditorInputs(
  templateName: string,
  customParams: RecursionTemplateValue[] = []
): EditorInputsState {
  const template =
    templateName === CUSTOM_TEMPLATE_KEY
      ? {
          ...RECURSION_TEMPLATES[CUSTOM_TEMPLATE_KEY],
          parameters: customParams,
        }
      : RECURSION_TEMPLATES[templateName]

  return {
    parameters: buildParameterRows(template.parameters),
    globals: buildGlobalRows(template.globalVariables),
  }
}

function parseImportedSession(rawValue: string) {
  const trimmed = rawValue.trim()
  if (!trimmed) {
    throw new Error("Provide an exported JSON snapshot.")
  }

  if (!trimmed.startsWith("{")) {
    throw new Error("Imports only support exported JSON snapshots.")
  }

  return parseVisualizationSession(JSON.parse(trimmed))
}

export function Visualizer() {
  const [selectedTemplate, setSelectedTemplate] = React.useState("fibonacci")
  const [code, setCode] = React.useState(RECURSION_TEMPLATES.fibonacci.code)
  const [enableStepByStepAnimation, setEnableStepByStepAnimation] =
    React.useState(true)
  const [enableMemoization, setEnableMemoization] = React.useState(false)
  const [selectedNode, setSelectedNode] = React.useState<RecursionNode | null>(
    null
  )
  const [customParams, setCustomParams] = React.useState<
    RecursionTemplateValue[]
  >([])
  const [editorInputs, setEditorInputs] = React.useState<EditorInputsState>(
    () => buildTemplateEditorInputs("fibonacci")
  )
  const [editorSeedVersion, setEditorSeedVersion] = React.useState(0)
  const [savedSessions, setSavedSessions] = React.useState<
    SavedVisualizationSession[]
  >(() =>
    loadSavedSessions(
      getSavedVisualizationSessionsStorageKey(Config.keys.storageKey)
    )
  )
  const [restoreSource, setRestoreSource] = React.useState<
    PendingWorkspaceExecution["source"] | null
  >(null)
  const [activeSavedSessionId, setActiveSavedSessionId] = React.useState<
    string | null
  >(null)
  const [comparisonState, setComparisonState] = React.useState<ComparisonState>(
    {
      isLoading: false,
      error: null,
      comparison: null,
    }
  )
  const [activeMobilePanel, setActiveMobilePanel] = React.useState<
    "editor" | "options" | "insights" | null
  >(null)
  const [isTabletInsightsOpen, setIsTabletInsightsOpen] = React.useState(false)
  const [leftSidebarCollapsed, setLeftSidebarCollapsed] = React.useState(false)
  const [rightSidebarCollapsed, setRightSidebarCollapsed] =
    React.useState(false)
  const [showOnboarding, setShowOnboarding] = React.useState(
    loadShouldShowOnboarding
  )
  const hasHydratedRef = React.useRef(false)
  const pendingWorkspaceExecutionRef =
    React.useRef<PendingWorkspaceExecution | null>(null)
  const [
    pendingWorkspaceExecutionVersion,
    setPendingWorkspaceExecutionVersion,
  ] = React.useState(0)
  const isMobileViewport = useMediaQuery("(max-width: 767px)")
  const isDesktopViewport = useMediaQuery("(min-width: 1280px)")
  const lastCustomDraftRef = React.useRef<{
    code: string
    customParams: RecursionTemplateValue[]
    inputs: EditorInputsState
  }>({
    code: CUSTOM_BOILERPLATE_CODE,
    customParams: [],
    inputs: buildTemplateEditorInputs(CUSTOM_TEMPLATE_KEY),
  })

  const isCustomMode = selectedTemplate === CUSTOM_TEMPLATE_KEY
  const savedSessionsStorageKey = React.useMemo(
    () => getSavedVisualizationSessionsStorageKey(Config.keys.storageKey),
    []
  )

  const template = isCustomMode
    ? { ...RECURSION_TEMPLATES[CUSTOM_TEMPLATE_KEY], parameters: customParams }
    : RECURSION_TEMPLATES[selectedTemplate]
  const resetComparisonState = React.useCallback(() => {
    setComparisonState({
      isLoading: false,
      error: null,
      comparison: null,
    })
  }, [])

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
  const isTabletViewport =
    isMobileViewport === false && isDesktopViewport === false
  const visibleMobilePanel = isMobileViewport ? activeMobilePanel : null
  const visibleTabletInsightsOpen = isTabletViewport
    ? isTabletInsightsOpen
    : false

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
      const nextSelectedTemplate = session.selectedTemplate
      const nextCustomParams = session.customParams ?? []
      const nextInputs = {
        parameters:
          session.parameters.length > 0
            ? session.parameters
            : buildTemplateEditorInputs(nextSelectedTemplate, nextCustomParams)
                .parameters,
        globals:
          session.globals.length > 0
            ? session.globals
            : buildTemplateEditorInputs(nextSelectedTemplate, nextCustomParams)
                .globals,
      }

      setSelectedTemplate(nextSelectedTemplate)
      setCode(session.code)
      setCustomParams(nextCustomParams)
      setEnableStepByStepAnimation(session.settings.enableStepByStepAnimation)
      setEnableMemoization(session.settings.enableMemoization)
      setExecutionSpeed(session.settings.executionSpeed)
      setEditorInputs(nextInputs)
      if (options?.rerun) {
        const source = options.source ?? "saved"
        setRestoreSource(source)
        pendingWorkspaceExecutionRef.current = {
          args: nextInputs.parameters.map((parameter) => parameter.value),
          globals: nextInputs.globals,
          animate: options.animate ?? false,
          source,
        }
        setPendingWorkspaceExecutionVersion((value) => value + 1)
      } else {
        setRestoreSource(null)
        pendingWorkspaceExecutionRef.current = null
      }
      setEditorSeedVersion((value) => value + 1)
      setSelectedNode(null)
      clearExecution()
      resetComparisonState()
    },
    [clearExecution, resetComparisonState, setExecutionSpeed]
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
  }, [pendingWorkspaceExecutionVersion])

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
        } else {
          const draft = localStorage.getItem(Config.keys.storageKey)
          if (draft) {
            applySession(parseVisualizationSession(JSON.parse(draft)))
          }
        }
      } catch {
      } finally {
        hasHydratedRef.current = true
      }
    }, 0)

    return () => window.clearTimeout(timeout)
  }, [applySession, savedSessionsStorageKey])

  React.useEffect(() => {
    if (!isCustomMode) return

    lastCustomDraftRef.current = {
      code,
      customParams,
      inputs: editorInputs,
    }

    try {
      localStorage.setItem(LS_CUSTOM_CODE, code)
      localStorage.setItem(LS_CUSTOM_PARAMS, JSON.stringify(customParams))
    } catch {}
  }, [code, customParams, editorInputs, isCustomMode])

  React.useEffect(() => {
    if (!hasHydratedRef.current) return

    try {
      const session = buildVisualizationSession(buildDraft(editorInputs))
      localStorage.setItem(Config.keys.storageKey, JSON.stringify(session))
    } catch {}
  }, [buildDraft, editorInputs])

  React.useEffect(() => {
    if (!hasHydratedRef.current) return

    try {
      localStorage.setItem(
        savedSessionsStorageKey,
        JSON.stringify(savedSessions)
      )
    } catch {}
  }, [savedSessions, savedSessionsStorageKey])

  const completeOnboarding = React.useCallback(() => {
    try {
      localStorage.setItem(
        Config.keys.onboarding,
        JSON.stringify({
          expiresAt: Date.now() + Config.keys.onboardingTtl,
        })
      )
    } catch {}
  }, [])

  const openOnboarding = React.useCallback(() => {
    setShowOnboarding(true)
  }, [])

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
    [isTabletViewport]
  )

  const handleTemplateSelect = (templateName: string) => {
    const nextInputs =
      templateName === CUSTOM_TEMPLATE_KEY
        ? (() => {
            const remembered = lastCustomDraftRef.current
            if (remembered.code !== CUSTOM_BOILERPLATE_CODE) {
              setCustomParams(remembered.customParams)
              setCode(remembered.code)
              return remembered.inputs
            }

            const savedCode = loadCustomCode()
            const savedParams = loadCustomParams()
            setCustomParams(savedParams)
            setCode(savedCode)
            return buildTemplateEditorInputs(CUSTOM_TEMPLATE_KEY, savedParams)
          })()
        : buildTemplateEditorInputs(templateName)

    if (templateName !== CUSTOM_TEMPLATE_KEY) {
      setCode(RECURSION_TEMPLATES[templateName].code)
    }

    setSelectedTemplate(templateName)
    setEditorInputs(nextInputs)
    setEditorSeedVersion((value) => value + 1)
    setActiveSavedSessionId(null)
    resetComparisonState()
    clearExecutionFeedback()
  }

  const handleCustomParametersChange = (params: RecursionTemplateValue[]) => {
    setCustomParams(params)
  }

  const handleExecute = (
    args: string[],
    globalVariables: Array<{ name: string; value: string }>
  ) => {
    setEditorInputs((current) => ({
      parameters: current.parameters.map((parameter, index) => ({
        name: parameter.name,
        value: args[index] ?? parameter.value,
      })),
      globals: globalVariables.length > 0 ? globalVariables : current.globals,
    }))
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
      setEditorInputs(inputs)
    },
    []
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

      setSavedSessions((current) =>
        upsertSavedVisualizationSession(current, session, normalizedName)
      )
      setActiveSavedSessionId(session.id)

      return shouldUpdateExisting
        ? `Updated "${normalizedName}" in your ${Config.title} workspace.`
        : `Saved "${normalizedName}" to your ${Config.title} workspace.`
    },
    [activeSavedSessionId, buildDraft, savedSessions]
  )

  const handleLoadSession = React.useCallback(
    (id: string) => {
      const session = savedSessions.find((entry) => entry.id === id)
      if (!session) {
        throw new Error("That saved visualization no longer exists.")
      }

      applySession(session, { rerun: true, animate: false, source: "saved" })
      setActiveSavedSessionId(session.id)

      return `Loaded "${session.name}" and reran the visualization.`
    },
    [applySession, savedSessions]
  )

  const handleDeleteSession = React.useCallback(
    (id: string) => {
      const session = savedSessions.find((entry) => entry.id === id)
      if (!session) {
        throw new Error("That saved visualization no longer exists.")
      }

      setSavedSessions((current) =>
        removeSavedVisualizationSession(current, id)
      )
      if (activeSavedSessionId === id) {
        setActiveSavedSessionId(null)
      }

      return `Deleted "${session.name}".`
    },
    [activeSavedSessionId, savedSessions]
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
    [applySession]
  )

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
        executeRecursiveFunction(
          code,
          functionName,
          args,
          globalVariables,
          false,
          DEFAULT_MAX_STEPS
        ),
        executeRecursiveFunction(
          code,
          functionName,
          args,
          globalVariables,
          true,
          DEFAULT_MAX_STEPS
        ),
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
  }, [code, editorInputs.globals, editorInputs.parameters, template.parameters])

  if (isMobileViewport === undefined || isDesktopViewport === undefined) {
    return null
  }

  const templateSelectorContent = (
    <TemplateSelector
      selectedTemplate={selectedTemplate}
      onTemplateSelect={handleTemplateSelect}
    />
  )

  const codeEditorProps = {
    code,
    onCodeChange: setCode,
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
            onLeftSidebarCollapsedChange={setLeftSidebarCollapsed}
            rightSidebarCollapsed={rightSidebarCollapsed}
            onRightSidebarCollapsedChange={setRightSidebarCollapsed}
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
            onLeftSidebarCollapsedChange={setLeftSidebarCollapsed}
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
