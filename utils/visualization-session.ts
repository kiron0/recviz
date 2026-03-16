import { z } from "zod"

import { EXECUTION_LANGUAGES } from "@/utils/languages"

import type { RecursionTemplateValue } from "@/utils"

export const VISUALIZATION_SESSION_VERSION = 2

const sessionValueSchema = z.object({
  name: z.string(),
  type: z.enum(["number", "string", "array"]),
  defaultValue: z.union([z.string(), z.number()]),
})

const sessionInputRowSchema = z.object({
  name: z.string(),
  value: z.string(),
})

const visualizationSessionV1Schema = z.object({
  version: z.literal(1),
  id: z.string().min(1),
  name: z.string().trim().min(1).max(80).optional(),
  selectedTemplate: z.string().min(1),
  code: z.string().min(1),
  customParams: z.array(sessionValueSchema),
  parameters: z.array(sessionInputRowSchema),
  globals: z.array(sessionInputRowSchema),
  settings: z.object({
    enableStepByStepAnimation: z.boolean(),
    enableMemoization: z.boolean(),
    executionSpeed: z.number().min(0.5).max(6),
  }),
  createdAt: z.string().min(1),
  updatedAt: z.string().min(1),
})

const visualizationSessionSchema = z.object({
  version: z.literal(VISUALIZATION_SESSION_VERSION),
  id: z.string().min(1),
  name: z.string().trim().min(1).max(80).optional(),
  language: z.enum(EXECUTION_LANGUAGES),
  selectedTemplate: z.string().min(1),
  code: z.string().min(1),
  customParams: z.array(sessionValueSchema),
  parameters: z.array(sessionInputRowSchema),
  globals: z.array(sessionInputRowSchema),
  settings: z.object({
    enableStepByStepAnimation: z.boolean(),
    enableMemoization: z.boolean(),
    executionSpeed: z.number().min(0.5).max(6),
  }),
  createdAt: z.string().min(1),
  updatedAt: z.string().min(1),
})

const savedVisualizationSessionSchema = visualizationSessionSchema.extend({
  name: z.string().trim().min(1).max(80),
})

export interface VisualizationSessionDraftInput {
  language: (typeof EXECUTION_LANGUAGES)[number]
  selectedTemplate: string
  code: string
  customParams: RecursionTemplateValue[]
  parameters: Array<{ name: string; value: string }>
  globals: Array<{ name: string; value: string }>
  settings: {
    enableStepByStepAnimation: boolean
    enableMemoization: boolean
    executionSpeed: number
  }
}

export type VisualizationSession = z.infer<typeof visualizationSessionSchema>
export type SavedVisualizationSession = z.infer<
  typeof savedVisualizationSessionSchema
>

function createSessionId() {
  return `session-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`
}

function toBase64Url(value: string) {
  if (typeof Buffer !== "undefined") {
    return Buffer.from(value, "utf8")
      .toString("base64")
      .replace(/\+/g, "-")
      .replace(/\//g, "_")
      .replace(/=+$/g, "")
  }

  const bytes = new TextEncoder().encode(value)
  let binary = ""
  for (const byte of bytes) {
    binary += String.fromCharCode(byte)
  }

  return btoa(binary)
    .replace(/\+/g, "-")
    .replace(/\//g, "_")
    .replace(/=+$/g, "")
}

function fromBase64Url(value: string) {
  const normalized = value.replace(/-/g, "+").replace(/_/g, "/")
  const padded = normalized.padEnd(Math.ceil(normalized.length / 4) * 4, "=")

  if (typeof Buffer !== "undefined") {
    return Buffer.from(padded, "base64").toString("utf8")
  }

  const binary = atob(padded)
  const bytes = Uint8Array.from(binary, (char) => char.charCodeAt(0))
  return new TextDecoder().decode(bytes)
}

export function buildVisualizationSession(
  input: VisualizationSessionDraftInput,
  overrides?: Partial<Pick<VisualizationSession, "id" | "name" | "createdAt">>
): VisualizationSession {
  const timestamp = new Date().toISOString()

  return visualizationSessionSchema.parse({
    version: VISUALIZATION_SESSION_VERSION,
    id: overrides?.id ?? createSessionId(),
    name: overrides?.name?.trim() || undefined,
    language: input.language,
    selectedTemplate: input.selectedTemplate,
    code: input.code,
    customParams: input.customParams,
    parameters: input.parameters,
    globals: input.globals,
    settings: input.settings,
    createdAt: overrides?.createdAt ?? timestamp,
    updatedAt: timestamp,
  })
}

export function parseVisualizationSession(
  rawValue: unknown
): VisualizationSession {
  const parsedV2 = visualizationSessionSchema.safeParse(rawValue)
  if (parsedV2.success) {
    return parsedV2.data
  }

  const parsedV1 = visualizationSessionV1Schema.safeParse(rawValue)
  if (parsedV1.success) {
    return visualizationSessionSchema.parse({
      ...parsedV1.data,
      version: VISUALIZATION_SESSION_VERSION,
      language: "node",
    })
  }

  return visualizationSessionSchema.parse(rawValue)
}

export function encodeVisualizationSession(session: VisualizationSession) {
  return toBase64Url(JSON.stringify(session))
}

export function decodeVisualizationSession(
  value: string
): VisualizationSession {
  return parseVisualizationSession(JSON.parse(fromBase64Url(value)))
}

export function parseSavedVisualizationSessions(
  rawValue: unknown
): SavedVisualizationSession[] {
  if (!Array.isArray(rawValue)) {
    return []
  }

  return rawValue
    .flatMap((entry) => {
      try {
        const session = parseVisualizationSession(entry)
        if (!session.name?.trim()) {
          return []
        }

        return [
          savedVisualizationSessionSchema.parse({
            ...session,
            name: session.name,
          }),
        ]
      } catch {
        return []
      }
    })
    .sort((a, b) => b.updatedAt.localeCompare(a.updatedAt))
}

export function upsertSavedVisualizationSession(
  sessions: SavedVisualizationSession[],
  session: VisualizationSession,
  name: string
) {
  const savedSession = savedVisualizationSessionSchema.parse({
    ...session,
    name: name.trim(),
  })

  const nextSessions = sessions.filter((entry) => entry.id !== savedSession.id)
  nextSessions.unshift(savedSession)

  return nextSessions.sort((a, b) => b.updatedAt.localeCompare(a.updatedAt))
}

export function removeSavedVisualizationSession(
  sessions: SavedVisualizationSession[],
  id: string
) {
  return sessions.filter((session) => session.id !== id)
}

export function getSavedVisualizationSessionsStorageKey(baseKey: string) {
  return `${baseKey}:saved`
}
