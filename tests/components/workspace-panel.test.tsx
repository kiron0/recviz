// @vitest-environment jsdom

import * as React from "react"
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

function createProps() {
  return {
    editorState: {
      parameters: [{ name: "n", value: "6" }],
      globals: [{ name: "arr", value: "[1,2,3]" }],
    },
    hasVisualization: true,
    isLoading: false,
    onCreateShareUrl: vi.fn(() => "https://example.com/visualize?rec=abc"),
    onExportSession: vi.fn(() => '{"version":1}'),
    onImportSession: vi.fn(
      () => 'Imported "Shared run" and reran the visualization.'
    ),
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
    expect(screen.getByRole("status")).toHaveTextContent(/share url copied/i)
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

  it("exports current visualization as json", async () => {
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
    const exportedBlob = vi.mocked(URL.createObjectURL).mock.calls[0]?.[0] as
      | Blob
      | undefined
    expect(exportedBlob).toBeDefined()
    expect(JSON.parse(await exportedBlob!.text())).toEqual({ version: 1 })
    expect(clickSpy).toHaveBeenCalled()
    expect(URL.revokeObjectURL).toHaveBeenCalledWith("blob:recviz")
    createElementSpy.mockRestore()
  })

  it("imports json file and reruns it", async () => {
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
    expect(screen.getByRole("status")).toHaveTextContent(
      'Imported "Shared run" and reran the visualization.'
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
      'Imported "Shared run" and reran the visualization.'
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

  it("disables share and export when no visualization exists", () => {
    const props = createProps()
    props.hasVisualization = false

    render(<WorkspacePanel {...props} />)

    expect(
      screen.getByRole("button", { name: /copy share url/i })
    ).toBeDisabled()
    expect(screen.getByRole("button", { name: /export json/i })).toBeDisabled()
    expect(screen.getByRole("button", { name: /^import$/i })).not.toBeDisabled()
  })
})
