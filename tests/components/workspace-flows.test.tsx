// @vitest-environment jsdom

import * as React from "react"
import { fireEvent, render, screen, waitFor } from "@testing-library/react"
import { beforeEach, describe, expect, it, vi } from "vitest"

import { Config } from "@/config"
import {
  buildVisualizationSession,
  decodeVisualizationSession,
  encodeVisualizationSession,
  getSavedVisualizationSessionsStorageKey,
  removeSavedVisualizationSession,
  upsertSavedVisualizationSession,
  type SavedVisualizationSession,
  type VisualizationSession,
  type VisualizationSessionDraftInput,
} from "@/lib/visualization-session"
import { WorkspacePanel } from "@/components/visualize/workspace-panel"

vi.mock("@/components/ui/select", () => {
  let currentValue = ""
  let onValueChange: ((value: string) => void) | undefined

  return {
    Select: ({
      value,
      onValueChange: handleValueChange,
      children,
    }: {
      value: string
      onValueChange?: (value: string) => void
      children: React.ReactNode
    }) => {
      currentValue = value
      onValueChange = handleValueChange
      return <div>{children}</div>
    },
    SelectTrigger: ({
      children,
      ...props
    }: {
      children: React.ReactNode
    }) => (
      <button
        type="button"
        role="combobox"
        aria-controls="workspace-sessions"
        aria-expanded="false"
        {...props}
      >
        {children}
      </button>
    ),
    SelectValue: ({ placeholder }: { placeholder?: string }) => (
      <span>{currentValue || placeholder}</span>
    ),
    SelectContent: ({ children }: { children: React.ReactNode }) => (
      <div id="workspace-sessions">{children}</div>
    ),
    SelectItem: ({
      value,
      children,
    }: {
      value: string
      children: React.ReactNode
    }) => (
      <button
        type="button"
        role="option"
        aria-selected={currentValue === value}
        onClick={() => onValueChange?.(value)}
      >
        {children}
      </button>
    ),
  }
})

vi.mock("@/components/dialog-helper", () => ({
  DialogHelper: ({
    trigger,
    children,
    open,
    setOpen,
  }: {
    trigger?: React.ReactElement<{ onClick?: () => void }>
    children: React.ReactNode
    open?: boolean
    setOpen?: (value: boolean) => void
  }) => (
    <div>
      {trigger
        ? React.cloneElement(trigger, {
            onClick: () => {
              trigger.props.onClick?.()
              setOpen?.(true)
            },
          })
        : null}
      {open ? <div>{children}</div> : null}
    </div>
  ),
}))

vi.mock("@/components/alert-dialog-helper", () => ({
  AlertDialogHelper: ({
    trigger,
    children,
    open,
    setOpen,
    func,
    confirmText,
  }: {
    trigger?: React.ReactElement<{ onClick?: () => void }>
    children?: React.ReactNode
    open?: boolean
    setOpen?: (value: boolean) => void
    func?: () => void
    confirmText?: string
  }) => (
    <div>
      {trigger
        ? React.cloneElement(trigger, {
            onClick: () => {
              trigger.props.onClick?.()
              setOpen?.(true)
            },
          })
        : null}
      {open ? (
        <div>
          {children}
          <button type="button" onClick={() => func?.()}>
            {confirmText ?? "Continue"}
          </button>
        </div>
      ) : null}
    </div>
  ),
}))

interface EditorSnapshot {
  parameters: Array<{ name: string; value: string }>
  globals: Array<{ name: string; value: string }>
}

function WorkspaceHarness() {
  const [selectedTemplate, setSelectedTemplate] = React.useState("fibonacci")
  const [code, setCode] = React.useState("function fibonacci(n) { return n }")
  const [editorState, setEditorState] = React.useState<EditorSnapshot>({
    parameters: [{ name: "n", value: "6" }],
    globals: [{ name: "", value: "" }],
  })
  const [savedSessions, setSavedSessions] = React.useState<
    SavedVisualizationSession[]
  >([])
  const [selectedSavedSessionId, setSelectedSavedSessionId] = React.useState<
    string | null
  >(null)

  React.useEffect(() => {
    localStorage.setItem(
      getSavedVisualizationSessionsStorageKey(Config.keys.storageKey),
      JSON.stringify(savedSessions)
    )
  }, [savedSessions])

  const buildDraft = React.useCallback(
    (inputs: EditorSnapshot): VisualizationSessionDraftInput => ({
      selectedTemplate,
      code,
      customParams: [],
      parameters: inputs.parameters,
      globals: inputs.globals,
      settings: {
        enableStepByStepAnimation: true,
        enableMemoization: false,
        executionSpeed: 1,
      },
    }),
    [code, selectedTemplate]
  )

  const applySession = React.useCallback((session: VisualizationSession) => {
    setSelectedTemplate(session.selectedTemplate)
    setCode(session.code)
    setEditorState({
      parameters: session.parameters,
      globals: session.globals,
    })
  }, [])

  const handleSaveSession = React.useCallback(
    (name: string, inputs: EditorSnapshot) => {
      const normalizedName = name.trim()
      const existing = savedSessions.find(
        (session) => session.id === selectedSavedSessionId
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
      setSelectedSavedSessionId(session.id)

      return shouldUpdateExisting
        ? `Updated "${normalizedName}" in your RecViz workspace.`
        : `Saved "${normalizedName}" to your RecViz workspace.`
    },
    [buildDraft, savedSessions, selectedSavedSessionId]
  )

  const handleLoadSession = React.useCallback(
    (id: string) => {
      const session = savedSessions.find((entry) => entry.id === id)
      if (!session) {
        throw new Error("That saved visualization no longer exists.")
      }

      applySession(session)
      setSelectedSavedSessionId(session.id)
      return `Loaded "${session.name}".`
    },
    [applySession, savedSessions]
  )

  const handleDeleteSession = React.useCallback(
    (id: string) => {
      const session = savedSessions.find((entry) => entry.id === id)
      if (!session) {
        throw new Error("That saved visualization no longer exists.")
      }

      setSavedSessions((current) => removeSavedVisualizationSession(current, id))
      if (selectedSavedSessionId === id) {
        setSelectedSavedSessionId(null)
      }

      return `Deleted "${session.name}".`
    },
    [savedSessions, selectedSavedSessionId]
  )

  const handleCreateShareUrl = React.useCallback(
    (inputs: EditorSnapshot) => {
      const session = buildVisualizationSession(buildDraft(inputs))
      const shareCode = encodeVisualizationSession(session)
      const url = new URL("/visualize", window.location.origin)
      url.searchParams.set(Config.keys.shareParam, shareCode)
      return url.toString()
    },
    [buildDraft]
  )

  const handleExportSession = React.useCallback(
    (inputs: EditorSnapshot) =>
      JSON.stringify(buildVisualizationSession(buildDraft(inputs)), null, 2),
    [buildDraft]
  )

  const handleImportSession = React.useCallback((rawValue: string) => {
    const session = buildVisualizationSession(
      JSON.parse(rawValue) as VisualizationSessionDraftInput
    )

    applySession(session)
    setSelectedSavedSessionId(null)

    return `Imported "${session.name ?? session.selectedTemplate}" into the editor.`
  }, [applySession])

  return (
    <div>
      <label>
        Harness code
        <textarea
          aria-label="Harness code"
          value={code}
          onChange={(event) => setCode(event.currentTarget.value)}
        />
      </label>
      <label>
        Harness parameter
        <input
          aria-label="Harness parameter"
          value={editorState.parameters[0]?.value ?? ""}
          onChange={(event) => {
            const nextValue = event.currentTarget.value
            setEditorState((current) => ({
              ...current,
              parameters: [{ name: "n", value: nextValue }],
            }))
          }}
        />
      </label>
      <label>
        Harness global name
        <input
          aria-label="Harness global name"
          value={editorState.globals[0]?.name ?? ""}
          onChange={(event) => {
            const nextName = event.currentTarget.value
            setEditorState((current) => ({
              ...current,
              globals: [
                {
                  name: nextName,
                  value: current.globals[0]?.value ?? "",
                },
              ],
            }))
          }}
        />
      </label>
      <label>
        Harness global value
        <input
          aria-label="Harness global value"
          value={editorState.globals[0]?.value ?? ""}
          onChange={(event) => {
            const nextValue = event.currentTarget.value
            setEditorState((current) => ({
              ...current,
              globals: [
                {
                  name: current.globals[0]?.name ?? "",
                  value: nextValue,
                },
              ],
            }))
          }}
        />
      </label>
      <div data-testid="harness-template">{selectedTemplate}</div>
      <WorkspacePanel
        editorState={editorState}
        hasVisualization
        savedSessions={savedSessions}
        selectedSavedSessionId={selectedSavedSessionId}
        onSelectedSavedSessionIdChange={setSelectedSavedSessionId}
        onSaveSession={handleSaveSession}
        onLoadSession={handleLoadSession}
        onDeleteSession={handleDeleteSession}
        onCreateShareUrl={handleCreateShareUrl}
        onExportSession={handleExportSession}
        onImportSession={handleImportSession}
      />
    </div>
  )
}

describe("workspace flows", () => {
  beforeEach(() => {
    localStorage.clear()
    window.history.pushState({}, "", "/visualize")
    vi.restoreAllMocks()
  })

  it(
    "saves, loads, and deletes workspaces with the latest editor state",
    async () => {
      render(<WorkspaceHarness />)

      fireEvent.change(screen.getByLabelText("Harness code"), {
        target: { value: "function fibonacci(n) { return n + 1 }" },
      })
      fireEvent.change(screen.getByLabelText("Harness parameter"), {
        target: { value: "11" },
      })
      fireEvent.change(screen.getByLabelText("Harness global name"), {
        target: { value: "memo" },
      })
      fireEvent.change(screen.getByLabelText("Harness global value"), {
        target: { value: "[1,2,3]" },
      })

      fireEvent.click(screen.getByRole("button", { name: /^save$/i }))
      fireEvent.change(screen.getByLabelText(/workspace name/i), {
        target: { value: "Workspace A" },
      })
      fireEvent.click(screen.getByRole("button", { name: /save workspace/i }))

      await waitFor(() =>
        expect(screen.getByRole("status")).toHaveTextContent(
          'Saved "Workspace A" to your RecViz workspace.'
        )
      )

      const savedSessions = JSON.parse(
        localStorage.getItem(
          getSavedVisualizationSessionsStorageKey(Config.keys.storageKey)
        ) ?? "[]"
      )

      expect(savedSessions).toHaveLength(1)
      expect(savedSessions[0]?.name).toBe("Workspace A")
      expect(savedSessions[0]?.code).toBe(
        "function fibonacci(n) { return n + 1 }"
      )
      expect(savedSessions[0]?.parameters).toEqual([{ name: "n", value: "11" }])
      expect(savedSessions[0]?.globals).toEqual([
        { name: "memo", value: "[1,2,3]" },
      ])

      fireEvent.change(screen.getByLabelText("Harness code"), {
        target: { value: "function fibonacci(n) { return n - 1 }" },
      })
      fireEvent.change(screen.getByLabelText("Harness parameter"), {
        target: { value: "2" },
      })
      fireEvent.change(screen.getByLabelText("Harness global value"), {
        target: { value: "[]" },
      })

      fireEvent.click(screen.getByRole("button", { name: /^load$/i }))

      await waitFor(() =>
        expect(screen.getByLabelText("Harness code")).toHaveValue(
          "function fibonacci(n) { return n + 1 }"
        )
      )
      expect(screen.getByLabelText("Harness parameter")).toHaveValue("11")
      expect(screen.getByLabelText("Harness global name")).toHaveValue("memo")
      expect(screen.getByLabelText("Harness global value")).toHaveValue(
        "[1,2,3]"
      )

      fireEvent.click(screen.getByRole("button", { name: /^delete$/i }))
      fireEvent.click(screen.getByRole("button", { name: /delete workspace/i }))

      await waitFor(() =>
        expect(screen.getByRole("status")).toHaveTextContent(
          'Deleted "Workspace A".'
        )
      )
      expect(
        JSON.parse(
          localStorage.getItem(
            getSavedVisualizationSessionsStorageKey(Config.keys.storageKey)
          ) ?? "[]"
        )
      ).toEqual([])
    },
    15_000
  )

  it(
    "creates a new workspace when saving with a different name",
    async () => {
      render(<WorkspaceHarness />)

      fireEvent.change(screen.getByLabelText("Harness code"), {
        target: { value: "function fibonacci(n) { return n + 1 }" },
      })

      fireEvent.click(screen.getByRole("button", { name: /^save$/i }))
      fireEvent.change(screen.getByLabelText(/workspace name/i), {
        target: { value: "Workspace A" },
      })
      fireEvent.click(screen.getByRole("button", { name: /save workspace/i }))

      await waitFor(() =>
        expect(screen.getByRole("status")).toHaveTextContent(
          'Saved "Workspace A" to your RecViz workspace.'
        )
      )

      fireEvent.change(screen.getByLabelText("Harness code"), {
        target: { value: "function fibonacci(n) { return n + 2 }" },
      })

      fireEvent.click(screen.getByRole("button", { name: /^save$/i }))
      fireEvent.change(screen.getByLabelText(/workspace name/i), {
        target: { value: "Workspace B" },
      })
      fireEvent.click(screen.getByRole("button", { name: /save workspace/i }))

      await waitFor(() =>
        expect(screen.getByRole("status")).toHaveTextContent(
          'Saved "Workspace B" to your RecViz workspace.'
        )
      )

      const savedSessions = JSON.parse(
        localStorage.getItem(
          getSavedVisualizationSessionsStorageKey(Config.keys.storageKey)
        ) ?? "[]"
      )

      expect(savedSessions).toHaveLength(2)
      expect(savedSessions.map((session: { name: string }) => session.name)).toEqual(
        expect.arrayContaining(["Workspace A", "Workspace B"])
      )
    },
    15_000
  )

  it(
    "shares, exports, and imports workspace payloads",
    async () => {
    const clipboardWriteText = vi.fn().mockResolvedValue(undefined)
    const createObjectURLSpy = vi
      .spyOn(URL, "createObjectURL")
      .mockReturnValue("blob:recviz")
    vi.spyOn(URL, "revokeObjectURL").mockImplementation(() => {})
    Object.defineProperty(navigator, "clipboard", {
      configurable: true,
      value: {
        writeText: clipboardWriteText,
      },
    })

    const clickSpy = vi.fn()
    const originalCreateElement = document.createElement.bind(document)
    const createElementSpy = vi
      .spyOn(document, "createElement")
      .mockImplementation((tagName: string) => {
        if (tagName === "a") {
          const anchor = originalCreateElement("a")
          vi.spyOn(anchor, "click").mockImplementation(clickSpy)
          return anchor
        }

        return originalCreateElement(tagName)
      })

    const { container } = render(<WorkspaceHarness />)

    fireEvent.change(screen.getByLabelText("Harness code"), {
      target: { value: "function fibonacci(n) { return n * 2 }" },
    })
    fireEvent.change(screen.getByLabelText("Harness parameter"), {
      target: { value: "9" },
    })
    fireEvent.change(screen.getByLabelText("Harness global name"), {
      target: { value: "cache" },
    })
    fireEvent.change(screen.getByLabelText("Harness global value"), {
      target: { value: "[3,4]" },
    })

    fireEvent.click(screen.getByRole("button", { name: /copy share url/i }))

    await waitFor(() =>
      expect(clipboardWriteText).toHaveBeenCalledWith(expect.stringContaining("rec="))
    )

    const sharedUrl = new URL(clipboardWriteText.mock.calls[0]?.[0] as string)
    const shareCode = sharedUrl.searchParams.get(Config.keys.shareParam)
    expect(shareCode).toBeTruthy()

    const sharedSession = decodeVisualizationSession(shareCode as string)
    expect(sharedSession.code).toBe("function fibonacci(n) { return n * 2 }")
    expect(sharedSession.parameters).toEqual([{ name: "n", value: "9" }])
    expect(sharedSession.globals).toEqual([{ name: "cache", value: "[3,4]" }])

    fireEvent.click(screen.getByRole("button", { name: /export json/i }))

    expect(clickSpy).toHaveBeenCalled()
    const exportedBlob = createObjectURLSpy.mock.calls[0]?.[0] as Blob
    const exportedSession = JSON.parse(await exportedBlob.text())
    expect(exportedSession.code).toBe("function fibonacci(n) { return n * 2 }")
    expect(exportedSession.parameters).toEqual([{ name: "n", value: "9" }])
    expect(exportedSession.globals).toEqual([{ name: "cache", value: "[3,4]" }])

    const importedSession = buildVisualizationSession(
      {
        selectedTemplate: "custom",
        code: "function importedSolve(n) { return n }",
        customParams: [{ name: "n", type: "number", defaultValue: 4 }],
        parameters: [{ name: "n", value: "4" }],
        globals: [{ name: "memo", value: "[8]" }],
        settings: {
          enableStepByStepAnimation: true,
          enableMemoization: false,
          executionSpeed: 1,
        },
      },
      {
        name: "Imported demo",
      }
    )

    const importFile = new File([JSON.stringify(importedSession)], "import.json", {
      type: "application/json",
    })

    fireEvent.click(screen.getByRole("button", { name: /^import$/i }))
    const fileInput = container.querySelector(
      'input[type="file"]'
    ) as HTMLInputElement | null
    expect(fileInput).not.toBeNull()
    fireEvent.change(fileInput as HTMLInputElement, {
      target: { files: [importFile] },
    })

    await waitFor(() =>
      expect(screen.getByLabelText("Harness code")).toHaveValue(
        "function importedSolve(n) { return n }"
      )
    )
    expect(screen.getByLabelText("Harness parameter")).toHaveValue("4")
    expect(screen.getByLabelText("Harness global name")).toHaveValue("memo")
    expect(screen.getByLabelText("Harness global value")).toHaveValue("[8]")
    expect(screen.getByTestId("harness-template")).toHaveTextContent("custom")
      createElementSpy.mockRestore()
    },
    12_000
  )
})
