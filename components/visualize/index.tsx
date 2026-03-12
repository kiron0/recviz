"use client"

import * as React from "react"
import Link from "next/link"
import { Config } from "@/config"
import { ChevronDown, Home, Loader2, RefreshCw } from "lucide-react"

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
import type { RecursionNode } from "@/lib/tree-builder"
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
import { Card, CardContent } from "@/components/ui/card"
import { Label } from "@/components/ui/label"
import { ScrollArea } from "@/components/ui/scroll-area"

import { VisualizationCanvas } from "./canvas"
import { CodeEditor } from "./code-editor"
import { ComparisonPanel, type ComparisonSnapshot } from "./comparison-panel"
import { ControlPanel } from "./control-panel"
import { ExecutionStatsPanel } from "./execution-stats-panel"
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
  const [isEditorPanelOpen, setIsEditorPanelOpen] = React.useState(true)
  const [isInsightsPanelOpen, setIsInsightsPanelOpen] = React.useState(true)
  const hasHydratedRef = React.useRef(false)
  const isDesktopViewport = useMediaQuery("(min-width: 1024px)")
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

  React.useEffect(() => {
    executeWithArgsRef.current = executeWithArgs
  }, [executeWithArgs])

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

  const editorColumnContent = (
    <>
      {isDesktopViewport && (
        <div className="hidden items-center justify-start lg:flex">
          <Link
            href="/"
            className="border-border bg-card/80 hover:bg-card text-muted-foreground hover:text-foreground inline-flex items-center gap-2 rounded-full border px-3 py-1.5 text-xs font-medium shadow-sm transition-colors"
            aria-label="Back to home"
          >
            <Home className="h-3.5 w-3.5" />
            <span className="hidden sm:inline">Back to home</span>
          </Link>
        </div>
      )}
      <div className="flex flex-col gap-4 lg:min-h-0 lg:flex-1">
        <TemplateSelector
          selectedTemplate={selectedTemplate}
          onTemplateSelect={handleTemplateSelect}
        />

        <CodeEditor
          key={selectedTemplate}
          code={code}
          onCodeChange={setCode}
          globalVariables={template.globalVariables}
          parameters={template.parameters}
          initialParameterValues={editorInputs.parameters}
          initialGlobalValues={editorInputs.globals}
          seedVersion={editorSeedVersion}
          onEditorStateChange={handleEditorStateChange}
          onExecute={handleExecute}
          onClear={handleClear}
          canClear={Boolean(trace)}
          isLoading={isBusy}
          error={error}
          diagnostic={diagnostic}
          isCustomMode={isCustomMode}
          onCustomParametersChange={handleCustomParametersChange}
        />
      </div>
    </>
  )

  const insightPanelsContent = (
    <div
      data-onboarding-target="insights-sidebar"
      className="grid gap-4 md:grid-cols-2 lg:flex lg:min-h-full lg:flex-col"
    >
      <ControlPanel
        executionSpeed={executionSpeed}
        onSpeedChange={setExecutionSpeed}
        enableStepByStepAnimation={enableStepByStepAnimation}
        onStepByStepAnimationToggle={setEnableStepByStepAnimation}
        enableMemoization={enableMemoization}
        onMemoizationToggle={setEnableMemoization}
      />
      <ComparisonPanel
        canCompare={template.memoizable}
        hasVisualization={hasVisualization}
        isLoading={comparisonState.isLoading}
        error={comparisonState.error}
        comparison={comparisonState.comparison}
        onRunComparison={handleRunComparison}
      />
      <WorkspacePanel
        editorState={editorInputs}
        hasVisualization={hasVisualization}
        isLoading={isBusy}
        savedSessions={savedSessions}
        selectedSavedSessionId={activeSavedSessionId}
        onSelectedSavedSessionIdChange={setActiveSavedSessionId}
        onSaveSession={handleSaveSession}
        onLoadSession={handleLoadSession}
        onDeleteSession={handleDeleteSession}
        onCreateShareUrl={handleCreateShareUrl}
        onExportSession={handleExportSession}
        onImportSession={handleImportSession}
      />
      <ExecutionStatsPanel
        totalSteps={trace?.totalSteps || 0}
        result={result}
        executionTime={executionTime}
        memoHits={trace?.memoHits || 0}
        totalCalls={trace?.totalCalls || 0}
        maxDepth={trace?.maxDepth || 0}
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

  return (
    <div className="bg-background text-foreground flex min-h-dvh flex-col overflow-x-hidden lg:h-dvh lg:overflow-hidden">
      <main
        id="main-content"
        className="flex-1 p-3 sm:p-4 lg:overflow-hidden lg:p-5"
      >
        <h1 className="sr-only">
          {Config.tagLine} — {Config.description}
        </h1>
        <div className="mb-3 flex items-center justify-start gap-2 sm:mb-4 lg:hidden">
          <Link
            href="/"
            className="border-border bg-card/80 hover:bg-card text-muted-foreground hover:text-foreground inline-flex items-center gap-2 rounded-full border px-3 py-1.5 text-xs font-medium shadow-sm transition-colors"
            aria-label="Back to home"
          >
            <Home className="h-3.5 w-3.5" />
            <span>Back to home</span>
          </Link>
        </div>
        <div className="grid min-h-0 gap-4 lg:h-full lg:grid-cols-[340px_minmax(0,1fr)_320px]">
          <div className="order-2 flex flex-col gap-4 lg:order-1 lg:min-h-0 lg:pr-1">
            {isDesktopViewport ? (
              editorColumnContent
            ) : (
              <MobilePanel
                title="Code and Inputs"
                description="Open the editor, template picker, and parameter inputs."
                open={isEditorPanelOpen}
                onOpenChange={setIsEditorPanelOpen}
              >
                <div className="mt-4 flex flex-col gap-4">
                  {editorColumnContent}
                </div>
              </MobilePanel>
            )}
          </div>

          <div className="order-1 min-h-105 sm:min-h-130 lg:order-2 lg:min-h-0">
            <Card
              data-onboarding-target="visualization-canvas"
              className="border-border/70 bg-card/40 flex h-full overflow-hidden rounded-xl border py-0 shadow-sm backdrop-blur-sm"
            >
              <div className="flex min-h-0 flex-1 flex-col">
                <CardContent className="min-h-0 flex-1 p-0">
                  {isBusy ? (
                    <div
                      role="status"
                      aria-live="polite"
                      className="flex h-full flex-col items-center justify-center gap-4"
                    >
                      <Loader2 className="text-primary size-8 animate-spin" />
                      <p className="text-sm font-medium">
                        {isRestoringSession
                          ? "Loading visualization…"
                          : "Processing recursion…"}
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
                  ) : trace && treeRoot ? (
                    <VisualizationCanvas
                      executionId={executionId}
                      trace={trace}
                      currentStep={currentStep}
                      onNodeClick={(node) => setSelectedNode(node)}
                      onStepChange={setCurrentStep}
                    />
                  ) : (
                    <div className="flex h-full items-center justify-center px-6 text-center">
                      <div className="bg-card max-w-xl space-y-4 rounded-2xl border px-6 py-8 shadow-lg backdrop-blur">
                        <div className="bg-muted mx-auto flex size-18 items-center justify-center rounded-3xl border shadow-sm backdrop-blur">
                          <RefreshCw className="size-10" />
                        </div>
                        <div className="space-y-2">
                          <div className="text-lg font-semibold">
                            {Config.title}
                          </div>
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
                  )}
                </CardContent>
              </div>
            </Card>
          </div>

          <div className="order-3 lg:min-h-0 lg:pl-1">
            {isDesktopViewport ? (
              <ScrollArea className="lg:h-full">
                {insightPanelsContent}
              </ScrollArea>
            ) : (
              <MobilePanel
                title="Controls and Insights"
                description="Open playback controls, comparison mode, stats, and saved workspace tools."
                open={isInsightsPanelOpen}
                onOpenChange={setIsInsightsPanelOpen}
              >
                <div className="mt-4">{insightPanelsContent}</div>
              </MobilePanel>
            )}
          </div>
        </div>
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
  const [matches, setMatches] = React.useState(false)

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

function MobilePanel({
  title,
  description,
  open,
  onOpenChange,
  children,
}: {
  title: string
  description: string
  open: boolean
  onOpenChange: (open: boolean) => void
  children: React.ReactNode
}) {
  return (
    <section className="border-border/70 bg-card/40 rounded-xl border p-4 shadow-sm backdrop-blur-sm">
      <button
        type="button"
        className="flex w-full items-start justify-between gap-4 text-left"
        onClick={() => onOpenChange(!open)}
        aria-expanded={open}
      >
        <div className="space-y-1">
          <div className="text-sm font-semibold">{title}</div>
          <p className="text-muted-foreground text-xs">{description}</p>
        </div>
        <ChevronDown
          className={cn(
            "text-muted-foreground mt-0.5 size-4 shrink-0 transition-transform",
            open && "rotate-180"
          )}
        />
      </button>
      {open && children}
    </section>
  )
}
