"use client"

import { Config } from "@/config"
import type { EditorInputsState } from "@/types"
import type { RecursionTemplateValue, SavedVisualizationSession } from "@/utils"
import {
  CUSTOM_BOILERPLATE_CODE,
  getSavedVisualizationSessionsStorageKey,
  parseSavedVisualizationSessions,
  type VisualizationSession,
} from "@/utils"

const LS_CUSTOM_CODE = Config.keys.customCode
const LS_CUSTOM_PARAMS = Config.keys.customParams

export function loadCustomCode(): string {
  try {
    return localStorage.getItem(LS_CUSTOM_CODE) ?? CUSTOM_BOILERPLATE_CODE
  } catch {
    return CUSTOM_BOILERPLATE_CODE
  }
}

export function loadCustomParams(): RecursionTemplateValue[] {
  try {
    const raw = localStorage.getItem(LS_CUSTOM_PARAMS)
    if (!raw) return []
    return JSON.parse(raw) as RecursionTemplateValue[]
  } catch {
    return []
  }
}

export function persistCustomDraft(
  code: string,
  customParams: RecursionTemplateValue[]
) {
  try {
    localStorage.setItem(LS_CUSTOM_CODE, code)
    localStorage.setItem(LS_CUSTOM_PARAMS, JSON.stringify(customParams))
  } catch {}
}

export function loadSavedSessions(): SavedVisualizationSession[] {
  try {
    const storageKey = getSavedVisualizationSessionsStorageKey(
      Config.keys.storageKey
    )
    const raw = localStorage.getItem(storageKey)
    return raw ? parseSavedVisualizationSessions(JSON.parse(raw)) : []
  } catch {
    return []
  }
}

export function persistSavedSessions(
  storageKey: string,
  sessions: SavedVisualizationSession[]
) {
  try {
    localStorage.setItem(storageKey, JSON.stringify(sessions))
  } catch {}
}

export function loadStoredDraft(): VisualizationSession | null {
  try {
    const raw = localStorage.getItem(Config.keys.storageKey)
    return raw ? (JSON.parse(raw) as VisualizationSession) : null
  } catch {
    return null
  }
}

export function persistDraft(session: VisualizationSession) {
  try {
    localStorage.setItem(Config.keys.storageKey, JSON.stringify(session))
  } catch {}
}

export function loadOnboardingVisibility(): boolean {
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

export function persistOnboardingCompletion() {
  try {
    localStorage.setItem(
      Config.keys.onboarding,
      JSON.stringify({
        expiresAt: Date.now() + Config.keys.onboardingTtl,
      })
    )
  } catch {}
}

export function parseImportedSession(rawValue: string): VisualizationSession {
  const trimmed = rawValue.trim()
  if (!trimmed) {
    throw new Error("Provide an exported JSON snapshot.")
  }

  if (!trimmed.startsWith("{")) {
    throw new Error("Imports only support exported JSON snapshots.")
  }

  return JSON.parse(trimmed) as VisualizationSession
}

export function buildInitialEditorInputsState(
  initialState: EditorInputsState
): EditorInputsState {
  return {
    parameters: [...initialState.parameters],
    globals: [...initialState.globals],
  }
}
