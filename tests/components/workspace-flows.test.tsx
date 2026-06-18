// @vitest-environment jsdom

import * as React from "react"
import { Config } from "@/config"
import {
  buildVisualizationSession,
  decodeVisualizationSession,
  encodeVisualizationSession,
  type VisualizationSessionDraftInput,
} from "@/utils"
import { fireEvent, render, screen, waitFor } from "@testing-library/react"
import userEvent from "@testing-library/user-event"
import { beforeEach, describe, expect, it, vi } from "vitest"

import { WorkspacePanel } from "@/components/visualize/workspace-panel"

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

    setSelectedTemplate(session.selectedTemplate)
    setCode(session.code)
    setEditorState({
      parameters: session.parameters,
      globals: session.globals,
    })

    return `Imported "${session.name ?? session.selectedTemplate}" and reran the visualization.`
  }, [])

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
        onCreateShareUrl={handleCreateShareUrl}
        onExportSession={handleExportSession}
        onImportSession={handleImportSession}
      />
    </div>
  )
}

describe("workspace flows", () => {
  beforeEach(() => {
    vi.restoreAllMocks()
    window.history.pushState({}, "", "/visualize")
    Object.defineProperty(navigator, "clipboard", {
      configurable: true,
      value: {
        writeText: vi.fn().mockResolvedValue(undefined),
      },
    })
    vi.spyOn(URL, "createObjectURL").mockReturnValue("blob:recviz")
    vi.spyOn(URL, "revokeObjectURL").mockImplementation(() => {})
  })

  it("imports pasted json and updates editor state", async () => {
    const user = userEvent.setup()
    render(<WorkspaceHarness />)

    const importedSession = JSON.stringify(
      buildVisualizationSession(
        {
          selectedTemplate: "factorial",
          code: "function factorial(n) { return n <= 1 ? 1 : n * factorial(n - 1) }",
          customParams: [],
          parameters: [{ name: "n", value: "5" }],
          globals: [{ name: "memo", value: "[1,2,3]" }],
          settings: {
            enableStepByStepAnimation: true,
            enableMemoization: false,
            executionSpeed: 1,
          },
        },
        {
          id: "import-1",
          name: "Imported demo",
          createdAt: "2026-06-16T12:00:00.000Z",
        }
      )
    )

    await user.click(screen.getByRole("button", { name: /^import$/i }))
    fireEvent.change(screen.getByLabelText(/paste exported json/i), {
      target: { value: importedSession },
    })
    await user.click(
      screen.getByRole("button", { name: /import pasted json/i })
    )

    await waitFor(() =>
      expect(screen.getByRole("status")).toHaveTextContent(
        'Imported "factorial" and reran the visualization.'
      )
    )
    expect(screen.getByTestId("harness-template")).toHaveTextContent(
      "factorial"
    )
    expect(screen.getByLabelText("Harness code")).toHaveValue(
      "function factorial(n) { return n <= 1 ? 1 : n * factorial(n - 1) }"
    )
    expect(screen.getByLabelText("Harness parameter")).toHaveValue("5")
    expect(screen.getByLabelText("Harness global name")).toHaveValue("memo")
    expect(screen.getByLabelText("Harness global value")).toHaveValue("[1,2,3]")
  })

  it("exports latest editor state as json", async () => {
    const user = userEvent.setup()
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

    await user.click(screen.getByRole("button", { name: /export json/i }))

    const exportedBlob = vi.mocked(URL.createObjectURL).mock.calls[0]?.[0] as
      | Blob
      | undefined
    expect(exportedBlob).toBeDefined()
    const exportedSession = JSON.parse(await exportedBlob!.text())
    expect(exportedSession.code).toBe("function fibonacci(n) { return n + 1 }")
    expect(exportedSession.parameters).toEqual([{ name: "n", value: "11" }])
    expect(exportedSession.globals).toEqual([
      { name: "memo", value: "[1,2,3]" },
    ])
    expect(clickSpy).toHaveBeenCalled()
    createElementSpy.mockRestore()
  })

  it("creates share url from latest editor state", async () => {
    const user = userEvent.setup()
    const clipboardWriteText = vi.fn().mockResolvedValue(undefined)

    Object.defineProperty(navigator, "clipboard", {
      configurable: true,
      value: {
        writeText: clipboardWriteText,
      },
    })

    render(<WorkspaceHarness />)

    fireEvent.change(screen.getByLabelText("Harness code"), {
      target: { value: "function fibonacci(n) { return n + 1 }" },
    })
    fireEvent.change(screen.getByLabelText("Harness parameter"), {
      target: { value: "13" },
    })

    await user.click(screen.getByRole("button", { name: /copy share url/i }))

    const sharedUrl = clipboardWriteText.mock.calls[0]?.[0] as string
    const url = new URL(sharedUrl)
    const shareCode = url.searchParams.get(Config.keys.shareParam)

    expect(url.pathname).toBe("/visualize")
    expect(shareCode).toBeTruthy()

    const decodedSession = decodeVisualizationSession(shareCode!)
    expect(decodedSession.code).toBe("function fibonacci(n) { return n + 1 }")
    expect(decodedSession.parameters).toEqual([{ name: "n", value: "13" }])
  })
})
