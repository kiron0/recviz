"use client"

import * as React from "react"
import { Config } from "@/config"
import type {
  ComparisonState,
  EditorInputsState,
  PendingWorkspaceExecution,
} from "@/types"
import type {
  ExecutionLanguage,
  RecursionNode,
  RecursionTemplateValue,
} from "@/utils"
import {
  buildVisualizationSession,
  CUSTOM_BOILERPLATE_BY_LANGUAGE,
  CUSTOM_TEMPLATE_KEY,
  decodeVisualizationSession,
  DEFAULT_MAX_STEPS,
  encodeVisualizationSession,
  executeRecursiveFunctionRemotely,
  EXECUTION_LANGUAGES,
  extractFunctionName,
  getSavedVisualizationSessionsStorageKey,
  getTemplate,
  parseArguments,
  parseGlobalVariables,
  parseSavedVisualizationSessions,
  parseVisualizationSession,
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
import { OnboardingPanel } from "./onboarding-panel"
import { TabletLayout } from "./layouts/tablet-layout"
import { TemplateSelector } from "./template-selector"
import { VisualizationBusyState } from "./visualization-busy-state"
import { VisualizationEmptyState } from "./visualization-empty-state"

type CustomDraft = {
  code: string
  customParams: RecursionTemplateValue[]
  inputs: EditorInputsState
}

const TABLET_ONBOARDING_SHEET_DELAY_MS = 350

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
  language: ExecutionLanguage,
  templateName: string,
  customParams: RecursionTemplateValue[] = []
): EditorInputsState {
  const template = getTemplate(templateName, language, customParams)

  return {
    parameters: buildParameterRows(template.parameters),
    globals: buildGlobalRows(template.globalVariables),
  }
}

function buildCustomDraft(language: ExecutionLanguage): CustomDraft {
  return {
    code: CUSTOM_BOILERPLATE_BY_LANGUAGE[language],
    customParams: [],
    inputs: buildTemplateEditorInputs(language, CUSTOM_TEMPLATE_KEY),
  }
}

function buildDefaultCustomDrafts() {
  return EXECUTION_LANGUAGES.reduce<Record<ExecutionLanguage, CustomDraft>>(
    (accumulator, language) => {
      accumulator[language] = buildCustomDraft(language)
      return accumulator
    },
    {} as Record<ExecutionLanguage, CustomDraft>
  )
}

function mergeCustomDrafts(
  drafts: Partial<Record<ExecutionLanguage, Partial<CustomDraft>>>
) {
  const defaults = buildDefaultCustomDrafts()

  for (const language of EXECUTION_LANGUAGES) {
    const candidate = drafts[language]
    if (!candidate) continue

    defaults[language] = {
      code: candidate.code || defaults[language].code,
      customParams: candidate.customParams || defaults[language].customParams,
      inputs: candidate.inputs || defaults[language].inputs,
    }
  }

  return defaults
}

function loadCustomDrafts() {
  try {
    const rawDrafts = localStorage.getItem(Config.keys.customDrafts)
    if (rawDrafts) {
      return mergeCustomDrafts(
        JSON.parse(rawDrafts) as Partial<Record<ExecutionLanguage, Partial<CustomDraft>>>
      )
    }
  } catch {}

  const migratedDrafts = buildDefaultCustomDrafts()

  try {
    const legacyCode =
      localStorage.getItem(Config.keys.customCode) ??
      CUSTOM_BOILERPLATE_BY_LANGUAGE.node
    const legacyParams = JSON.parse(
      localStorage.getItem(Config.keys.customParams) ?? "[]"
    ) as RecursionTemplateValue[]

    migratedDrafts.node = {
      code: legacyCode,
      customParams: legacyParams,
      inputs: buildTemplateEditorInputs("node", CUSTOM_TEMPLATE_KEY, legacyParams),
    }

    localStorage.setItem(Config.keys.customDrafts, JSON.stringify(migratedDrafts))
  } catch {}

  return migratedDrafts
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
  const [selectedLanguage, setSelectedLanguage] =
    React.useState<ExecutionLanguage>("node")
  const [selectedTemplate, setSelectedTemplate] = React.useState("fibonacci")
  const [code, setCode] = React.useState(getTemplate("fibonacci", "node").code)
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
    () => buildTemplateEditorInputs("node", "fibonacci")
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
  const [showOnboarding, setShowOnboarding] = React.useState(false)
  const hasHydratedRef = React.useRef(false)
  const isMobileViewport = useMediaQuery("(max-width: 767px)")
  const isDesktopViewport = useMediaQuery("(min-width: 1280px)")
  const lastCustomDraftRef = React.useRef(buildDefaultCustomDrafts())
  const lastTemplateByLanguageRef = React.useRef<
    Record<ExecutionLanguage, string>
  >({
    node: "fibonacci",
    python: "fibonacci",
    cpp: "fibonacci",
    java: "fibonacci",
    csharp: "fibonacci",
    go: "fibonacci",
    rust: "fibonacci",
  })

  const isCustomMode = selectedTemplate === CUSTOM_TEMPLATE_KEY
  const savedSessionsStorageKey = React.useMemo(
    () => getSavedVisualizationSessionsStorageKey(Config.keys.storageKey),
    []
  )

  const template = React.useMemo(
    () => getTemplate(selectedTemplate, selectedLanguage, customParams),
    [customParams, selectedLanguage, selectedTemplate]
  )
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
    language: selectedLanguage,
    code,
    argumentTypes: template.parameters.map((parameter) => parameter.type),
    enableStepByStepAnimation,
    enableMemoization,
    maxSteps: DEFAULT_MAX_STEPS,
  })
  const executeWithArgsRef = React.useRef(executeWithArgs)
  const lastExecutionToastRef = React.useRef<string | null>(null)
  const lastComparisonToastRef = React.useRef<string | null>(null)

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
    if (!error) {
      lastExecutionToastRef.current = null
      return
    }

    const title = diagnostic?.title ?? "Execution failed"
    const description = diagnostic?.message ?? error
    const toastKey = `${title}:${description}:${diagnostic?.details ?? error}`

    if (lastExecutionToastRef.current === toastKey) {
      return
    }

    lastExecutionToastRef.current = toastKey
    toast.error(title, {
      description,
    })
  }, [diagnostic, error])

  React.useEffect(() => {
    if (!comparisonState.error) {
      lastComparisonToastRef.current = null
      return
    }

    if (lastComparisonToastRef.current === comparisonState.error) {
      return
    }

    lastComparisonToastRef.current = comparisonState.error
    toast.error("Comparison failed", {
      description: comparisonState.error,
    })
  }, [comparisonState.error])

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
      language: selectedLanguage,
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
      selectedLanguage,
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
      const nextLanguage = session.language
      const nextSelectedTemplate = session.selectedTemplate
      const nextCustomParams = session.customParams ?? []
      const nextInputs = {
        parameters:
          session.parameters.length > 0
            ? session.parameters
            : buildTemplateEditorInputs(
                nextLanguage,
                nextSelectedTemplate,
                nextCustomParams
              ).parameters,
        globals:
          session.globals.length > 0
            ? session.globals
            : buildTemplateEditorInputs(
                nextLanguage,
                nextSelectedTemplate,
                nextCustomParams
              ).globals,
      }

      lastTemplateByLanguageRef.current[nextLanguage] = nextSelectedTemplate
      lastCustomDraftRef.current[nextLanguage] = {
        code: session.code,
        customParams: nextCustomParams,
        inputs: nextInputs,
      }

      setSelectedLanguage(nextLanguage)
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
      lastCustomDraftRef.current = loadCustomDrafts()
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
  }, [applySession, savedSessionsStorageKey])

  React.useEffect(() => {
    if (!isCustomMode) return

    lastCustomDraftRef.current[selectedLanguage] = {
      code,
      customParams,
      inputs: editorInputs,
    }
    lastTemplateByLanguageRef.current[selectedLanguage] = CUSTOM_TEMPLATE_KEY

    try {
      localStorage.setItem(
        Config.keys.customDrafts,
        JSON.stringify(lastCustomDraftRef.current)
      )
    } catch {}
  }, [code, customParams, editorInputs, isCustomMode, selectedLanguage])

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

  React.useEffect(() => {
    try {
      const hasCompletedOnboarding = localStorage.getItem(
        Config.keys.onboarding
      )
      if (!hasCompletedOnboarding) {
        setShowOnboarding(true)
      }
    } catch {
      setShowOnboarding(true)
    }
  }, [])

  const completeOnboarding = React.useCallback(() => {
    try {
      localStorage.setItem(Config.keys.onboarding, "completed")
    } catch {}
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
    lastTemplateByLanguageRef.current[selectedLanguage] = templateName
    const nextInputs =
      templateName === CUSTOM_TEMPLATE_KEY
        ? (() => {
            const remembered = lastCustomDraftRef.current[selectedLanguage]
            if (remembered.code !== CUSTOM_BOILERPLATE_BY_LANGUAGE[selectedLanguage]) {
              setCustomParams(remembered.customParams)
              setCode(remembered.code)
              return remembered.inputs
            }

            const fallback = buildCustomDraft(selectedLanguage)
            setCustomParams(fallback.customParams)
            setCode(fallback.code)
            return fallback.inputs
          })()
        : buildTemplateEditorInputs(selectedLanguage, templateName)

    if (templateName !== CUSTOM_TEMPLATE_KEY) {
      setCode(getTemplate(templateName, selectedLanguage).code)
    }

    setSelectedTemplate(templateName)
    setEditorInputs(nextInputs)
    setEditorSeedVersion((value) => value + 1)
    setActiveSavedSessionId(null)
    resetComparisonState()
  }

  const handleLanguageSelect = (language: ExecutionLanguage) => {
    const targetTemplate =
      selectedTemplate !== CUSTOM_TEMPLATE_KEY
        ? selectedTemplate
        : (lastTemplateByLanguageRef.current[language] ?? CUSTOM_TEMPLATE_KEY)

    setSelectedLanguage(language)
    setSelectedNode(null)
    setActiveSavedSessionId(null)
    resetComparisonState()
    clearExecution()

    lastTemplateByLanguageRef.current[language] = targetTemplate

    if (targetTemplate === CUSTOM_TEMPLATE_KEY) {
      const draft = lastCustomDraftRef.current[language]
      setSelectedTemplate(CUSTOM_TEMPLATE_KEY)
      setCustomParams(draft.customParams)
      setCode(draft.code)
      setEditorInputs(draft.inputs)
    } else {
      const nextTemplateMeta = getTemplate(targetTemplate, language)
      setSelectedTemplate(targetTemplate)
      setCustomParams([])
      setCode(nextTemplateMeta.code)
      setEditorInputs(buildTemplateEditorInputs(language, targetTemplate))
    }

    setEditorSeedVersion((value) => value + 1)
  }

  const handleCustomParametersChange = (params: RecursionTemplateValue[]) => {
    setCustomParams(params)
  }

  const handleExecute = (
    args: string[],
    globalVariables: Array<{ name: string; value: string }>
  ) => {
    const nextGlobals =
      template.supportsGlobals && globalVariables.length > 0
        ? globalVariables
        : buildGlobalRows(template.globalVariables)

    setEditorInputs((current) => ({
      parameters: current.parameters.map((parameter, index) => ({
        name: parameter.name,
        value: args[index] ?? parameter.value,
      })),
      globals: template.supportsGlobals ? nextGlobals : current.globals,
    }))
    setSelectedNode(null)
    resetComparisonState()
    executeWithArgs(args, template.supportsGlobals ? globalVariables : [])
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

      const functionName = extractFunctionName(code, selectedLanguage)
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
        functionName,
        selectedLanguage
      )

      const [plainResult, memoizedResult] = await Promise.all([
        executeRecursiveFunctionRemotely({
          language: selectedLanguage,
          code,
          functionName,
          args,
          globalVariables,
          enableMemoization: false,
          maxSteps: DEFAULT_MAX_STEPS,
        }),
        executeRecursiveFunctionRemotely({
          language: selectedLanguage,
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
    selectedLanguage,
    template.parameters,
  ])

  if (isMobileViewport === undefined || isDesktopViewport === undefined) {
    return null
  }

  const templateSelectorContent = (
    <TemplateSelector
      selectedLanguage={selectedLanguage}
      onLanguageSelect={handleLanguageSelect}
      selectedTemplate={selectedTemplate}
      onTemplateSelect={handleTemplateSelect}
    />
  )

  const codeEditorProps = {
    language: selectedLanguage,
    editorLanguage: template.editorLanguage,
    code,
    onCodeChange: setCode,
    globalVariables: template.globalVariables,
    supportsGlobals: template.supportsGlobals,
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
    canFormat: selectedLanguage === "node",
  }

  const editorPanelsContent = (
    <div className="flex min-h-0 flex-1 flex-col gap-4">
      {templateSelectorContent}
      <CodeEditor key={`${selectedLanguage}-${selectedTemplate}`} {...codeEditorProps} />
    </div>
  )

  const tabletEditorContent = (
    <CodeEditor
      key={`tablet-${selectedLanguage}-${selectedTemplate}`}
      {...codeEditorProps}
      constrainedLayout
    />
  )

  const insightsPanelsContent = (
    <InsightsPanels
      layout={isDesktopViewport ? "desktop" : "stack"}
      executionSpeed={executionSpeed}
      onSpeedChange={setExecutionSpeed}
      onOpenOnboarding={() => setShowOnboarding(true)}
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
          />
        ) : isTabletViewport ? (
          <TabletLayout
            templateSelectorContent={templateSelectorContent}
            editorContent={tabletEditorContent}
            insightsPanelsContent={insightsPanelsContent}
            canvasContent={canvasContent}
            insightsOpen={isTabletInsightsOpen}
            insightsLocked={showOnboarding && isTabletInsightsOpen}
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
                onOpenOnboarding={() => setShowOnboarding(true)}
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
    </div>
  )
}
