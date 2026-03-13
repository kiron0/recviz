"use client"

import * as React from "react"
import { Config } from "@/config"
import { Loader2, RefreshCw } from "lucide-react"

import {
  DEFAULT_MAX_STEPS,
  executeRecursiveFunction,
  extractFunctionName,
  parseArguments,
  parseGlobalVariables,
} from "@/lib/executor"
import type { RecursionTemplateValue } from "@/lib/templates"
import {
  CUSTOM_BOILERPLATE_CODE,
  CUSTOM_TEMPLATE_KEY,
  RECURSION_TEMPLATES,
} from "@/lib/templates"
import { buildExecutionTree } from "@/lib/tree-builder"
import type { ExecutionTrace, RecursionNode } from "@/lib/tree-builder"
import { cn } from "@/lib/utils"
import {
  buildVisualizationSession,
  decodeVisualizationSession,
  encodeVisualizationSession,
  getSavedVisualizationSessionsStorageKey,
  parseSavedVisualizationSessions,
  parseVisualizationSession,
  removeSavedVisualizationSession,
  upsertSavedVisualizationSession,
  type SavedVisualizationSession,
  type VisualizationSession,
  type VisualizationSessionDraftInput,
} from "@/lib/visualization-session"
import { useRecursionExecution } from "@/hooks/use-recursion-execution"
import { Label } from "@/components/ui/label"

import { VisualizationCanvas } from "./canvas"
import { CodeEditor } from "./code-editor"
import { ComparisonPanel, type ComparisonSnapshot } from "./comparison-panel"
import { ControlPanel } from "./control-panel"
import { ExecutionStatsPanel } from "./execution-stats-panel"
import { DesktopLayout } from "./layouts/desktop-layout"
import { MobileLayout } from "./layouts/mobile-layout"
import { TabletLayout } from "./layouts/tablet-layout"
import { NodeDetailsPanel } from "./node-details-panel"
import { StateAnalysisPanel } from "./state-analysis-panel"
import { TemplateSelector } from "./template-selector"
import { WorkspacePanel } from "./workspace-panel"

const LS_CUSTOM_CODE = "recviz_custom_code"
const LS_CUSTOM_PARAMS = "recviz_custom_params"

interface EditorInputsState {
  parameters: Array<{ name: string; value: string }>
  globals: Array<{ name: string; value: string }>
}

interface PendingWorkspaceExecution {
  args: string[]
  globals: Array<{ name: string; value: string }>
  animate: boolean
  source: "shared" | "import" | "saved"
}

type ComparisonState = {
  isLoading: boolean
  error: string | null
  comparison: {
    memoized: ComparisonSnapshot
    plain: ComparisonSnapshot
  } | null
}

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
    throw new Error("Paste a share URL, share code, or exported JSON.")
  }

  if (trimmed.startsWith("{")) {
    return parseVisualizationSession(JSON.parse(trimmed))
  }

  if (
    trimmed.startsWith("http://") ||
    trimmed.startsWith("https://") ||
    trimmed.startsWith("?") ||
    trimmed.includes(`${Config.keys.shareParam}=`)
  ) {
    const url = trimmed.startsWith("?")
      ? new URL(`${Config.contact.website}/visualize${trimmed}`)
      : new URL(trimmed, `${Config.contact.website}/visualize`)
    const shareValue = url.searchParams.get(Config.keys.shareParam)

    if (!shareValue) {
      throw new Error(
        `The provided link does not contain a ${Config.title} share code.`
      )
    }

    return decodeVisualizationSession(shareValue)
  }

  return decodeVisualizationSession(trimmed)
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
  >([])
  const [pendingWorkspaceExecution, setPendingWorkspaceExecution] =
    React.useState<PendingWorkspaceExecution | null>(null)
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
  const hasHydratedRef = React.useRef(false)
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

  React.useEffect(() => {
    executeWithArgsRef.current = executeWithArgs
  }, [executeWithArgs])

  React.useEffect(() => {
    if (!isMobileViewport) {
      setActiveMobilePanel(null)
    }
  }, [isMobileViewport])

  React.useEffect(() => {
    if (!isTabletViewport) {
      setIsTabletInsightsOpen(false)
    }
  }, [isTabletViewport])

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
        setPendingWorkspaceExecution({
          args: nextInputs.parameters.map((parameter) => parameter.value),
          globals: nextInputs.globals,
          animate: options.animate ?? false,
          source,
        })
      } else {
        setRestoreSource(null)
        setPendingWorkspaceExecution(null)
      }
      setEditorSeedVersion((value) => value + 1)
      setSelectedNode(null)
      clearExecution()
      resetComparisonState()
    },
    [clearExecution, resetComparisonState, setExecutionSpeed]
  )

  React.useEffect(() => {
    if (!pendingWorkspaceExecution) return

    const nextExecution = pendingWorkspaceExecution
    setPendingWorkspaceExecution(null)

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
  }, [pendingWorkspaceExecution])

  React.useEffect(() => {
    try {
      const rawSessions = localStorage.getItem(savedSessionsStorageKey)
      if (rawSessions) {
        setSavedSessions(
          parseSavedVisualizationSessions(JSON.parse(rawSessions))
        )
      }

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
      // Ignore broken persisted state and start from defaults.
    } finally {
      hasHydratedRef.current = true
    }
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
    } catch {
      // Ignore persistence failures.
    }
  }, [buildDraft, editorInputs])

  React.useEffect(() => {
    if (!hasHydratedRef.current) return

    try {
      localStorage.setItem(
        savedSessionsStorageKey,
        JSON.stringify(savedSessions)
      )
    } catch {
      // Ignore persistence failures.
    }
  }, [savedSessions, savedSessionsStorageKey])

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
      executionSpeed={executionSpeed}
      onSpeedChange={setExecutionSpeed}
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
        <h1 className="sr-only">
          {Config.tagLine} — {Config.description}
        </h1>
        {isDesktopViewport ? (
          <DesktopLayout
            editorPanelsContent={editorPanelsContent}
            insightsPanelsContent={insightsPanelsContent}
            canvasContent={canvasContent}
          />
        ) : isTabletViewport ? (
          <TabletLayout
            templateSelectorContent={templateSelectorContent}
            editorContent={tabletEditorContent}
            insightsPanelsContent={insightsPanelsContent}
            canvasContent={canvasContent}
            insightsOpen={isTabletInsightsOpen}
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
                enableStepByStepAnimation={enableStepByStepAnimation}
                onStepByStepAnimationToggle={setEnableStepByStepAnimation}
                enableMemoization={enableMemoization}
                onMemoizationToggle={setEnableMemoization}
              />
            }
            insightsPanelsContent={insightsPanelsContent}
            activePanel={activeMobilePanel}
            onActivePanelChange={setActiveMobilePanel}
          />
        )}
      </main>
    </div>
  )
}

function summarizeComparisonSnapshot(
  result: {
    trace: import("@/lib/executor").ExecutionEvent[]
    result: unknown
    executionTime: number
  },
  memoizationEnabled: boolean
): ComparisonSnapshot {
  const trace = buildExecutionTree(result.trace)

  return {
    memoizationEnabled,
    totalCalls: trace.totalCalls,
    totalSteps: trace.totalSteps,
    maxDepth: trace.maxDepth,
    memoHits: trace.memoHits,
    executionTime: result.executionTime,
    result: result.result,
  }
}

function useMediaQuery(query: string) {
  const [matches, setMatches] = React.useState<boolean | undefined>(undefined)

  React.useEffect(() => {
    if (
      typeof window === "undefined" ||
      typeof window.matchMedia !== "function"
    ) {
      return
    }

    const mediaQuery = window.matchMedia(query)
    const update = () => setMatches(mediaQuery.matches)
    update()

    mediaQuery.addEventListener("change", update)
    return () => mediaQuery.removeEventListener("change", update)
  }, [query])

  return matches
}

function VisualizationBusyState({
  isRestoringSession,
  restoreSource,
}: {
  isRestoringSession: boolean
  restoreSource: PendingWorkspaceExecution["source"] | null
}) {
  return (
    <div
      role="status"
      aria-live="polite"
      className="flex h-full flex-col items-center justify-center gap-4"
    >
      <Loader2 className="text-primary size-8 animate-spin" />
      <p className="text-sm font-medium">
        {isRestoringSession ? "Loading visualization…" : "Processing recursion…"}
      </p>
      <p className="text-xs">
        {restoreSource === "shared"
          ? "Opening the shared recursion run"
          : restoreSource === "import"
            ? "Importing the saved recursion snapshot"
            : restoreSource === "saved"
              ? "Loading the saved workspace"
              : "Building execution trace"}
      </p>
    </div>
  )
}

function VisualizationEmptyState() {
  return (
    <div className="flex h-full items-center justify-center px-6 text-center">
      <div className="bg-card max-w-xl space-y-4 rounded-2xl border px-6 py-8 shadow-lg backdrop-blur">
        <div className="bg-muted mx-auto flex size-18 items-center justify-center rounded-3xl border shadow-sm backdrop-blur">
          <RefreshCw className="size-10" />
        </div>
        <div className="space-y-2">
          <div className="text-lg font-semibold">{Config.title}</div>
          <p className="text-sm">{Config.description}</p>
        </div>
        <p className="text-xs font-semibold tracking-[0.2em]">
          By{" "}
          <a
            href={Config.contact.website}
            target="_blank"
            rel="noopener noreferrer"
            className="text-sky-500 hover:underline"
          >
            {Config.contact.name}
          </a>
        </p>
      </div>
    </div>
  )
}


function InsightsPanels({
  layout,
  executionSpeed,
  onSpeedChange,
  enableStepByStepAnimation,
  onStepByStepAnimationToggle,
  enableMemoization,
  onMemoizationToggle,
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
}: {
  layout: "desktop" | "stack"
  executionSpeed: number
  onSpeedChange: (speed: number) => void
  enableStepByStepAnimation: boolean
  onStepByStepAnimationToggle: (enabled: boolean) => void
  enableMemoization: boolean
  onMemoizationToggle: (enabled: boolean) => void
  canCompare: boolean
  hasVisualization: boolean
  comparisonState: ComparisonState
  onRunComparison: () => void
  editorState: EditorInputsState
  isBusy: boolean
  savedSessions: SavedVisualizationSession[]
  activeSavedSessionId: string | null
  onSelectedSavedSessionIdChange: (id: string | null) => void
  onSaveSession: (name: string) => void
  onLoadSession: (sessionId: string) => void
  onDeleteSession: (sessionId: string) => void
  onCreateShareUrl: () => Promise<string>
  onExportSession: () => void
  onImportSession: (rawValue: string) => Promise<void>
  totalSteps: number
  result: unknown
  executionTime: number
  memoHits: number
  totalCalls: number
  maxDepth: number
  trace: ExecutionTrace | null
  currentStep: number
  selectedNode: RecursionNode | null
}) {
  return (
    <div
      data-onboarding-target="insights-sidebar"
      className={cn(
        "grid gap-4",
        layout === "desktop" && "min-h-full flex-col xl:flex"
      )}
    >
      <ControlPanel
        executionSpeed={executionSpeed}
        onSpeedChange={onSpeedChange}
        enableStepByStepAnimation={enableStepByStepAnimation}
        onStepByStepAnimationToggle={onStepByStepAnimationToggle}
        enableMemoization={enableMemoization}
        onMemoizationToggle={onMemoizationToggle}
      />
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
      <ExecutionStatsPanel
        totalSteps={totalSteps}
        result={result}
        executionTime={executionTime}
        memoHits={memoHits}
        totalCalls={totalCalls}
        maxDepth={maxDepth}
      />
      <StateAnalysisPanel
        trace={trace}
        currentStep={currentStep}
        enableMemoization={enableMemoization}
      />
      {selectedNode ? (
        <NodeDetailsPanel node={selectedNode} />
      ) : (
        <div
          data-onboarding-target="node-details-empty"
          className="border-border/70 bg-card/40 space-y-1 rounded-xl border p-4 shadow-sm backdrop-blur-sm"
        >
          <Label>Node Details</Label>
          <p className="text-muted-foreground text-sm">
            Click any node in the graph to inspect its arguments and return
            value.
          </p>
          <div className="border-border/60 bg-muted/15 text-muted-foreground flex min-h-55 items-center justify-center rounded-lg border border-dashed px-4 text-center text-sm">
            Select a node from the graph after running the visualization.
          </div>
        </div>
      )}
    </div>
  )
}
