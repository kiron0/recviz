"use client"

import { Config } from "@/config"
import type { RecursionTemplateValue, SavedVisualizationSession } from "@/utils"
import {
  CUSTOM_BOILERPLATE_CODE,
  getSavedVisualizationSessionsStorageKey,
  parseSavedVisualizationSessions,
  parseVisualizationSession,
  type VisualizationSession,
} from "@/utils"
import { z } from "zod"

const LS_CUSTOM_CODE = Config.keys.customCode
const LS_CUSTOM_PARAMS = Config.keys.customParams
const PERSISTED_DRAFT_VERSION = 1
const PERSISTED_SAVED_SESSIONS_VERSION = 1

const persistedDraftSchema = z.object({
  version: z.literal(PERSISTED_DRAFT_VERSION),
  session: z.unknown(),
})

const persistedSavedSessionsSchema = z.object({
  version: z.literal(PERSISTED_SAVED_SESSIONS_VERSION),
  sessions: z.array(z.unknown()),
})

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
    if (!raw) return []

    const parsed = JSON.parse(raw) as unknown
    const envelope = persistedSavedSessionsSchema.safeParse(parsed)
    if (envelope.success) {
      return parseSavedVisualizationSessions(envelope.data.sessions)
    }

    return parseSavedVisualizationSessions(parsed)
  } catch {
    return []
  }
}

export function persistSavedSessions(
  storageKey: string,
  sessions: SavedVisualizationSession[]
) {
  try {
    localStorage.setItem(
      storageKey,
      JSON.stringify({
        version: PERSISTED_SAVED_SESSIONS_VERSION,
        sessions,
      })
    )
  } catch {}
}

export function loadStoredDraft(): VisualizationSession | null {
  try {
    const raw = localStorage.getItem(Config.keys.storageKey)
    if (!raw) return null

    const parsed = JSON.parse(raw) as unknown
    const envelope = persistedDraftSchema.safeParse(parsed)
    if (envelope.success) {
      return parseVisualizationSession(envelope.data.session)
    }

    return parseVisualizationSession(parsed)
  } catch {
    return null
  }
}

export function persistDraft(session: VisualizationSession) {
  try {
    localStorage.setItem(
      Config.keys.storageKey,
      JSON.stringify({
        version: PERSISTED_DRAFT_VERSION,
        session,
      })
    )
  } catch {}
}

export function clearStoredDraft() {
  try {
    localStorage.removeItem(Config.keys.storageKey)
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

  return parseVisualizationSession(JSON.parse(trimmed))
}
