"use client"

import * as React from "react"
import type {
  ComparisonState,
  EditorInputsState,
  PendingWorkspaceExecution,
} from "@/types"
import type { RecursionNode, RecursionTemplateValue } from "@/utils"
import {
  RECURSION_TEMPLATES,
  type SavedVisualizationSession,
  type VisualizationSession,
} from "@/utils"

import {
  buildInitialEditorInputsState,
  buildTemplateEditorInputs,
} from "../lib/editor-state"

export interface DraftPersistenceState {
  status: "idle" | "saving" | "saved" | "restored" | "error"
  message: string
  updatedAt: string | null
}

interface VisualizerState {
  selectedTemplate: string
  code: string
  executionSpeed: number
  enableStepByStepAnimation: boolean
  enableMemoization: boolean
  selectedNode: RecursionNode | null
  customParams: RecursionTemplateValue[]
  editorInputs: EditorInputsState
  editorSeedVersion: number
  savedSessions: SavedVisualizationSession[]
  restoreSource: PendingWorkspaceExecution["source"] | null
  activeSavedSessionId: string | null
  comparisonState: ComparisonState
  showOnboarding: boolean
  draftPersistence: DraftPersistenceState
}

type VisualizerAction =
  | { type: "set_code"; code: string }
  | { type: "set_selected_node"; node: RecursionNode | null }
  | { type: "set_custom_params"; params: RecursionTemplateValue[] }
  | { type: "set_editor_inputs"; inputs: EditorInputsState }
  | { type: "set_saved_sessions"; sessions: SavedVisualizationSession[] }
  | {
      type: "set_restore_source"
      source: PendingWorkspaceExecution["source"] | null
    }
  | { type: "set_active_saved_session_id"; id: string | null }
  | { type: "set_show_onboarding"; open: boolean }
  | { type: "set_execution_speed"; speed: number }
  | { type: "set_step_animation"; enabled: boolean }
  | { type: "set_memoization"; enabled: boolean }
  | { type: "set_comparison_state"; comparisonState: ComparisonState }
  | { type: "reset_comparison_state" }
  | {
      type: "apply_session"
      session: VisualizationSession
      restoreSource: PendingWorkspaceExecution["source"] | null
    }
  | {
      type: "select_template"
      templateName: string
      code: string
      customParams: RecursionTemplateValue[]
      editorInputs: EditorInputsState
    }
  | { type: "set_draft_persistence"; draftPersistence: DraftPersistenceState }

const INITIAL_COMPARISON_STATE: ComparisonState = {
  isLoading: false,
  error: null,
  comparison: null,
}

function reducer(
  state: VisualizerState,
  action: VisualizerAction
): VisualizerState {
  switch (action.type) {
    case "set_code":
      return { ...state, code: action.code }
    case "set_selected_node":
      return { ...state, selectedNode: action.node }
    case "set_custom_params":
      return { ...state, customParams: action.params }
    case "set_editor_inputs":
      return { ...state, editorInputs: action.inputs }
    case "set_saved_sessions":
      return { ...state, savedSessions: action.sessions }
    case "set_restore_source":
      return { ...state, restoreSource: action.source }
    case "set_active_saved_session_id":
      return { ...state, activeSavedSessionId: action.id }
    case "set_show_onboarding":
      return { ...state, showOnboarding: action.open }
    case "set_execution_speed":
      return { ...state, executionSpeed: action.speed }
    case "set_step_animation":
      return {
        ...state,
        enableStepByStepAnimation: action.enabled,
      }
    case "set_memoization":
      return { ...state, enableMemoization: action.enabled }
    case "set_comparison_state":
      return { ...state, comparisonState: action.comparisonState }
    case "reset_comparison_state":
      return { ...state, comparisonState: INITIAL_COMPARISON_STATE }
    case "apply_session": {
      const nextSelectedTemplate = action.session.selectedTemplate
      const nextCustomParams = action.session.customParams ?? []
      const nextTemplateInputs = buildTemplateEditorInputs(
        nextSelectedTemplate,
        nextCustomParams
      )

      return {
        ...state,
        selectedTemplate: nextSelectedTemplate,
        code: action.session.code,
        customParams: nextCustomParams,
        enableStepByStepAnimation:
          action.session.settings.enableStepByStepAnimation,
        enableMemoization: action.session.settings.enableMemoization,
        editorInputs: {
          parameters:
            action.session.parameters.length > 0
              ? action.session.parameters
              : nextTemplateInputs.parameters,
          globals:
            action.session.globals.length > 0
              ? action.session.globals
              : nextTemplateInputs.globals,
        },
        editorSeedVersion: state.editorSeedVersion + 1,
        restoreSource: action.restoreSource,
        selectedNode: null,
        comparisonState: INITIAL_COMPARISON_STATE,
      }
    }
    case "select_template":
      return {
        ...state,
        selectedTemplate: action.templateName,
        code: action.code,
        customParams: action.customParams,
        editorInputs: action.editorInputs,
        editorSeedVersion: state.editorSeedVersion + 1,
        activeSavedSessionId: null,
        comparisonState: INITIAL_COMPARISON_STATE,
      }
    case "set_draft_persistence":
      return { ...state, draftPersistence: action.draftPersistence }
    default:
      return state
  }
}

export function useVisualizerState(options: {
  savedSessions: SavedVisualizationSession[]
  showOnboarding: boolean
}) {
  const [state, dispatch] = React.useReducer(reducer, {
    selectedTemplate: "fibonacci",
    code: RECURSION_TEMPLATES.fibonacci.code,
    executionSpeed: 1,
    enableStepByStepAnimation: true,
    enableMemoization: false,
    selectedNode: null,
    customParams: [],
    editorInputs: buildInitialEditorInputsState(
      buildTemplateEditorInputs("fibonacci")
    ),
    editorSeedVersion: 0,
    savedSessions: options.savedSessions,
    restoreSource: null,
    activeSavedSessionId: null,
    comparisonState: INITIAL_COMPARISON_STATE,
    showOnboarding: options.showOnboarding,
    draftPersistence: {
      status: "idle",
      message: "Draft idle",
      updatedAt: null,
    },
  })

  const actions = React.useMemo(
    () => ({
      setCode: (code: string) => dispatch({ type: "set_code", code }),
      setSelectedNode: (node: RecursionNode | null) =>
        dispatch({ type: "set_selected_node", node }),
      setCustomParams: (params: RecursionTemplateValue[]) =>
        dispatch({ type: "set_custom_params", params }),
      setEditorInputs: (inputs: EditorInputsState) =>
        dispatch({ type: "set_editor_inputs", inputs }),
      setSavedSessions: (sessions: SavedVisualizationSession[]) =>
        dispatch({ type: "set_saved_sessions", sessions }),
      setRestoreSource: (source: PendingWorkspaceExecution["source"] | null) =>
        dispatch({ type: "set_restore_source", source }),
      setActiveSavedSessionId: (id: string | null) =>
        dispatch({ type: "set_active_saved_session_id", id }),
      setShowOnboarding: (open: boolean) =>
        dispatch({ type: "set_show_onboarding", open }),
      setExecutionSpeed: (speed: number) =>
        dispatch({ type: "set_execution_speed", speed }),
      setEnableStepByStepAnimation: (enabled: boolean) =>
        dispatch({ type: "set_step_animation", enabled }),
      setEnableMemoization: (enabled: boolean) =>
        dispatch({ type: "set_memoization", enabled }),
      setComparisonState: (comparisonState: ComparisonState) =>
        dispatch({ type: "set_comparison_state", comparisonState }),
      resetComparisonState: () => dispatch({ type: "reset_comparison_state" }),
      applySessionState: (
        session: VisualizationSession,
        restoreSource: PendingWorkspaceExecution["source"] | null
      ) => dispatch({ type: "apply_session", session, restoreSource }),
      selectTemplateState: (payload: {
        templateName: string
        code: string
        customParams: RecursionTemplateValue[]
        editorInputs: EditorInputsState
      }) => dispatch({ type: "select_template", ...payload }),
      setDraftPersistence: (draftPersistence: DraftPersistenceState) =>
        dispatch({ type: "set_draft_persistence", draftPersistence }),
    }),
    []
  )

  return { state, actions }
}
