import {
  buildVisualizationSession,
  decodeVisualizationSession,
  encodeVisualizationSession,
  parseSavedVisualizationSessions,
  removeSavedVisualizationSession,
  upsertSavedVisualizationSession,
} from "@/utils"
import { describe, expect, it } from "vitest"

function createDraft() {
  return {
    language: "node" as const,
    selectedTemplate: "fibonacci",
    code: "function fibonacci(n) { if (n <= 1) return n; return fibonacci(n - 1) + fibonacci(n - 2) }",
    customParams: [],
    parameters: [{ name: "n", value: "6" }],
    globals: [{ name: "", value: "" }],
    settings: {
      enableStepByStepAnimation: true,
      enableMemoization: false,
      executionSpeed: 1,
    },
  }
}

describe("visualization session helpers", () => {
  it("round-trips a session through share encoding", () => {
    const session = buildVisualizationSession(createDraft(), {
      name: "Fib demo",
    })

    expect(
      decodeVisualizationSession(encodeVisualizationSession(session))
    ).toEqual(session)
  })

  it("upserts and removes saved sessions", () => {
    const baseSession = buildVisualizationSession(createDraft(), {
      id: "session-1",
      createdAt: "2026-03-12T10:00:00.000Z",
      name: "Fib demo",
    })

    const sessions = upsertSavedVisualizationSession(
      [],
      baseSession,
      "Fib demo"
    )
    expect(sessions).toHaveLength(1)
    expect(sessions[0]?.name).toBe("Fib demo")

    const updatedSession = buildVisualizationSession(createDraft(), {
      id: "session-1",
      createdAt: baseSession.createdAt,
      name: "Updated fib demo",
    })

    const updatedSessions = upsertSavedVisualizationSession(
      sessions,
      updatedSession,
      "Updated fib demo"
    )

    expect(updatedSessions).toHaveLength(1)
    expect(updatedSessions[0]?.name).toBe("Updated fib demo")
    expect(
      removeSavedVisualizationSession(updatedSessions, "session-1")
    ).toEqual([])
  })

  it("drops invalid saved-session payloads instead of throwing", () => {
    expect(parseSavedVisualizationSessions([{ nope: true }])).toEqual([])
  })

  it("migrates version 1 sessions to node language", () => {
    const migrated = parseSavedVisualizationSessions([
      {
        version: 1,
        id: "session-legacy",
        name: "Legacy fib",
        selectedTemplate: "fibonacci",
        code: createDraft().code,
        customParams: [],
        parameters: [{ name: "n", value: "6" }],
        globals: [{ name: "", value: "" }],
        settings: {
          enableStepByStepAnimation: true,
          enableMemoization: false,
          executionSpeed: 1,
        },
        createdAt: "2026-03-12T10:00:00.000Z",
        updatedAt: "2026-03-12T10:00:00.000Z",
      },
    ])

    expect(migrated[0]?.language).toBe("node")
    expect(migrated[0]?.version).toBe(2)
  })
})
