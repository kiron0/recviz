// @vitest-environment jsdom

import * as React from "react"
import { fireEvent, render, screen, waitFor } from "@testing-library/react"
import userEvent from "@testing-library/user-event"
import { beforeEach, describe, expect, it, vi } from "vitest"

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
    SelectTrigger: ({ children }: { children: React.ReactNode }) => (
      <button
        type="button"
        role="combobox"
        aria-controls="workspace-sessions"
        aria-expanded="false"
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
          <button
            type="button"
            onClick={() => {
              func?.()
            }}
          >
            {confirmText ?? "Continue"}
          </button>
        </div>
      ) : null}
    </div>
  ),
}))

function createProps() {
  return {
    editorState: {
      parameters: [{ name: "n", value: "6" }],
      globals: [{ name: "arr", value: "[1,2,3]" }],
    },
    hasVisualization: true,
    isLoading: false,
    draftPersistence: {
      status: "saved" as const,
      message: "Draft saved locally.",
      updatedAt: "6:45 PM",
    },
    hasStoredDraft: true,
    onClearStoredDraft: vi.fn(),
    onReloadStoredDraft: vi.fn(),
    savedSessions: [
      {
        version: 1 as const,
        id: "session-1",
        name: "Saved fib",
        selectedTemplate: "fibonacci",
        code: "function fibonacci(n) { return n }",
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
    ],
    selectedSavedSessionId: "session-1" as string | null,
    onSelectedSavedSessionIdChange: vi.fn(),
    onSaveSession: vi.fn(() => 'Saved "Fib run" to your RecViz workspace.'),
    onLoadSession: vi.fn(() => 'Loaded "Saved fib".'),
    onDeleteSession: vi.fn(() => 'Deleted "Saved fib".'),
    onCreateShareUrl: vi.fn(() => "https://example.com/visualize?rec=abc"),
    onExportSession: vi.fn(() => '{"version":1}'),
    onImportSession: vi.fn(() => 'Imported "Shared run" into the editor.'),
  }
}

describe("WorkspacePanel", () => {
  let clipboardWriteText: ReturnType<typeof vi.fn>
  let execCommandSpy: ReturnType<typeof vi.fn>

  beforeEach(() => {
    vi.restoreAllMocks()
    clipboardWriteText = vi.fn().mockResolvedValue(undefined)
    execCommandSpy = vi.fn(() => true)
    Object.defineProperty(navigator, "clipboard", {
      configurable: true,
      value: {
        writeText: clipboardWriteText,
      },
    })
    Object.defineProperty(document, "execCommand", {
      configurable: true,
      value: execCommandSpy,
    })
    vi.spyOn(URL, "createObjectURL").mockReturnValue("blob:recviz")
    vi.spyOn(URL, "revokeObjectURL").mockImplementation(() => {})
  })

  it("saves the current workspace", async () => {
    const props = createProps()

    render(<WorkspacePanel {...props} />)

    fireEvent.click(screen.getByRole("button", { name: /^save$/i }))
    fireEvent.change(screen.getByLabelText(/workspace name/i), {
      target: { value: "Fib run" },
    })
    fireEvent.click(screen.getByRole("button", { name: /save workspace/i }))

    expect(props.onSaveSession).toHaveBeenCalledWith(
      "Fib run",
      props.editorState
    )
    expect(screen.getByRole("status")).toHaveTextContent(
      'Saved "Fib run" to your RecViz workspace.'
    )
  }, 10_000)

  it("suggests the next workspace name when the current name is already used", () => {
    const props = createProps()

    render(<WorkspacePanel {...props} />)

    fireEvent.click(screen.getByRole("button", { name: /^save$/i }))

    expect(screen.getByLabelText(/workspace name/i)).toHaveValue("Saved fib-2")
  })

  it("increments the numeric suffix when similar workspace names already exist", () => {
    const props = createProps()
    props.savedSessions = [
      ...props.savedSessions,
      {
        ...props.savedSessions[0],
        id: "session-2",
        name: "Saved fib-2",
      },
    ]

    render(<WorkspacePanel {...props} />)

    fireEvent.click(screen.getByRole("button", { name: /^save$/i }))

    expect(screen.getByLabelText(/workspace name/i)).toHaveValue("Saved fib-3")
  })

  it("loads and deletes the selected workspace", async () => {
    const user = userEvent.setup()
    const props = createProps()

    render(<WorkspacePanel {...props} />)

    await user.click(screen.getByRole("button", { name: /^load$/i }))
    expect(props.onLoadSession).toHaveBeenCalledWith("session-1")

    await user.click(screen.getByRole("button", { name: /^delete$/i }))
    await user.click(screen.getByRole("button", { name: /delete workspace/i }))
    expect(props.onDeleteSession).toHaveBeenCalledWith("session-1")
  })

  it("shows draft status and recovery actions", async () => {
    const user = userEvent.setup()
    const props = createProps()

    render(<WorkspacePanel {...props} />)

    expect(screen.getByText(/draft status/i)).toBeInTheDocument()
    expect(screen.getByText(/draft saved locally/i)).toBeInTheDocument()

    await user.click(screen.getByRole("button", { name: /reload draft/i }))
    await user.click(screen.getByRole("button", { name: /clear draft/i }))

    expect(props.onReloadStoredDraft).toHaveBeenCalled()
    expect(props.onClearStoredDraft).toHaveBeenCalled()
  })

  it("copies a share URL to the clipboard", async () => {
    const props = createProps()

    render(<WorkspacePanel {...props} />)

    fireEvent.click(screen.getByRole("button", { name: /copy share url/i }))

    expect(props.onCreateShareUrl).toHaveBeenCalledWith(props.editorState)
    await waitFor(() => {
      expect(
        clipboardWriteText.mock.calls.length > 0 ||
          execCommandSpy.mock.calls.length > 0
      ).toBe(true)
    })

    const status = screen.getByRole("status")
    expect(status).toHaveTextContent(/share url copied|ready to copy manually/i)
  })

  it("falls back to manual copy when clipboard APIs are unavailable", async () => {
    const user = userEvent.setup()
    const props = createProps()

    Object.defineProperty(navigator, "clipboard", {
      configurable: true,
      value: undefined,
    })
    Object.defineProperty(document, "execCommand", {
      configurable: true,
      value: vi.fn(() => false),
    })

    render(<WorkspacePanel {...props} />)

    await user.click(screen.getByRole("button", { name: /copy share url/i }))

    expect(
      screen.getByDisplayValue("https://example.com/visualize?rec=abc")
    ).toBeInTheDocument()
    expect(screen.getByRole("button", { name: /^close$/i })).toBeInTheDocument()
    expect(screen.getByRole("status")).toHaveTextContent(
      "Share URL is ready to copy manually."
    )
  })

  it("exports the current workspace as JSON", async () => {
    const user = userEvent.setup()
    const props = createProps()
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

    render(<WorkspacePanel {...props} />)

    await user.click(screen.getByRole("button", { name: /export json/i }))

    expect(props.onExportSession).toHaveBeenCalledWith(props.editorState)
    expect(URL.createObjectURL).toHaveBeenCalled()
    const exportedBlob = vi.mocked(URL.createObjectURL).mock
      .calls[0]?.[0] as Blob
    expect(JSON.parse(await exportedBlob.text())).toEqual({ version: 1 })
    expect(clickSpy).toHaveBeenCalled()
    expect(URL.revokeObjectURL).toHaveBeenCalledWith("blob:recviz")
    createElementSpy.mockRestore()
  })

  it("imports a json file and auto-loads it", async () => {
    const user = userEvent.setup()
    const props = createProps()
    const file = new File(['{"version":1}'], "shared-run.json", {
      type: "application/json",
    })

    const { container } = render(<WorkspacePanel {...props} />)

    await user.click(screen.getByRole("button", { name: /^import$/i }))
    const fileInput = container.querySelector(
      'input[type="file"]'
    ) as HTMLInputElement | null
    expect(fileInput).not.toBeNull()
    fireEvent.change(fileInput as HTMLInputElement, {
      target: { files: [file] },
    })

    await waitFor(() =>
      expect(props.onImportSession).toHaveBeenCalledWith('{"version":1}')
    )
    await waitFor(() =>
      expect(screen.getByRole("status")).toHaveTextContent(
        'Imported "Shared run" into the editor.'
      )
    )
  })

  it("imports pasted json", async () => {
    const user = userEvent.setup()
    const props = createProps()

    render(<WorkspacePanel {...props} />)

    await user.click(screen.getByRole("button", { name: /^import$/i }))
    fireEvent.change(screen.getByLabelText(/paste exported json/i), {
      target: { value: '{"version":1}' },
    })
    await user.click(
      screen.getByRole("button", { name: /import pasted json/i })
    )

    expect(props.onImportSession).toHaveBeenCalledWith('{"version":1}')
    expect(screen.getByRole("status")).toHaveTextContent(
      'Imported "Shared run" into the editor.'
    )
  })

  it("rejects non-json imports", async () => {
    const user = userEvent.setup()
    const props = createProps()
    const file = new File(["hello"], "notes.txt", { type: "text/plain" })

    const { container } = render(<WorkspacePanel {...props} />)

    await user.click(screen.getByRole("button", { name: /^import$/i }))
    const fileInput = container.querySelector(
      'input[type="file"]'
    ) as HTMLInputElement | null
    expect(fileInput).not.toBeNull()
    fireEvent.change(fileInput as HTMLInputElement, {
      target: { files: [file] },
    })

    expect(props.onImportSession).not.toHaveBeenCalled()
    expect(screen.getByRole("status")).toHaveTextContent(
      "Only JSON files can be imported."
    )
  })

  it("disables save, share, and export when there is no rendered visualization", () => {
    const props = createProps()
    props.hasVisualization = false

    render(<WorkspacePanel {...props} />)

    expect(screen.getByRole("button", { name: /^save$/i })).toBeDisabled()
    expect(
      screen.getByRole("button", { name: /copy share url/i })
    ).toBeDisabled()
    expect(screen.getByRole("button", { name: /export json/i })).toBeDisabled()
    expect(screen.getByRole("button", { name: /^load$/i })).toBeEnabled()
  })

  it("auto-selects the first saved workspace when nothing is selected", () => {
    const props = createProps()
    props.selectedSavedSessionId = null

    render(<WorkspacePanel {...props} />)

    expect(props.onSelectedSavedSessionIdChange).toHaveBeenCalledWith(
      "session-1"
    )
  })
})
