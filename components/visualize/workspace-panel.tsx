"use client"

import * as React from "react"
import { Config } from "@/config"
import { Download, Share2, Upload } from "lucide-react"

import { cn } from "@/lib/utils"
import { Button } from "@/components/ui/button"
import { Label } from "@/components/ui/label"
import { Textarea } from "@/components/ui/textarea"
import { DialogHelper } from "@/components/dialog-helper"

interface EditorSnapshot {
  parameters: Array<{ name: string; value: string }>
  globals: Array<{ name: string; value: string }>
}

interface WorkspacePanelProps {
  editorState: EditorSnapshot
  hasVisualization: boolean
  isLoading?: boolean
  onCreateShareUrl: (state: EditorSnapshot) => string
  onExportSession: (state: EditorSnapshot) => string
  onImportSession: (rawValue: string) => string
}

type WorkspaceNotice = {
  message: string
  tone: "error" | "info" | "success"
}

function resolveNoticeClasses(tone: WorkspaceNotice["tone"]) {
  if (tone === "error") {
    return "border-destructive/30 bg-destructive/10 text-destructive"
  }

  if (tone === "success") {
    return "border-emerald-500/25 bg-emerald-500/10 text-emerald-700 dark:text-emerald-300"
  }

  return "border-border/60 bg-muted/30 text-muted-foreground"
}

function isJsonFile(file: File) {
  return (
    file.type === "application/json" ||
    file.name.toLowerCase().endsWith(".json")
  )
}

async function copyToClipboard(value: string) {
  if (
    typeof navigator !== "undefined" &&
    navigator.clipboard &&
    typeof navigator.clipboard.writeText === "function"
  ) {
    await navigator.clipboard.writeText(value)
    return
  }

  if (typeof document !== "undefined") {
    const textarea = document.createElement("textarea")
    textarea.value = value
    textarea.setAttribute("readonly", "")
    textarea.style.position = "fixed"
    textarea.style.opacity = "0"
    textarea.style.pointerEvents = "none"
    document.body.appendChild(textarea)
    textarea.focus()
    textarea.select()
    textarea.setSelectionRange(0, textarea.value.length)

    try {
      const copied = document.execCommand("copy")
      if (copied) {
        return
      }
    } finally {
      textarea.remove()
    }
  }

  throw new Error("Clipboard access is not available in this browser.")
}

export function WorkspacePanel({
  editorState,
  hasVisualization,
  isLoading = false,
  onCreateShareUrl,
  onExportSession,
  onImportSession,
}: WorkspacePanelProps) {
  const [workspaceNotice, setWorkspaceNotice] =
    React.useState<WorkspaceNotice | null>(null)
  const [isImportDialogOpen, setIsImportDialogOpen] = React.useState(false)
  const [isManualShareDialogOpen, setIsManualShareDialogOpen] =
    React.useState(false)
  const [manualShareUrl, setManualShareUrl] = React.useState("")
  const [isImportDragging, setIsImportDragging] = React.useState(false)
  const [isImportingFile, setIsImportingFile] = React.useState(false)
  const [manualImportValue, setManualImportValue] = React.useState("")
  const importInputRef = React.useRef<HTMLInputElement | null>(null)

  const publishWorkspaceNotice = (
    message: string,
    tone: WorkspaceNotice["tone"] = "success"
  ) => {
    setWorkspaceNotice({ message, tone })
  }

  const importFromRawValue = (rawValue: string) => {
    try {
      publishWorkspaceNotice(onImportSession(rawValue), "success")
      setManualImportValue("")
      setIsImportDialogOpen(false)
      setIsImportDragging(false)
    } catch (error) {
      publishWorkspaceNotice(
        error instanceof Error
          ? error.message
          : "Failed to import visualization.",
        "error"
      )
    }
  }

  const handleShareWorkspace = async () => {
    let shareUrl: string | null = null

    try {
      shareUrl = onCreateShareUrl(editorState)
      await copyToClipboard(shareUrl)
      publishWorkspaceNotice("Share URL copied to clipboard.", "success")
    } catch (error) {
      if (shareUrl && typeof window !== "undefined") {
        setManualShareUrl(shareUrl)
        setIsManualShareDialogOpen(true)
        publishWorkspaceNotice("Share URL is ready to copy manually.", "info")
        return
      }

      publishWorkspaceNotice(
        error instanceof Error ? error.message : "Failed to create share URL.",
        "error"
      )
    }
  }

  const handleExportWorkspace = () => {
    try {
      const json = onExportSession(editorState)
      const blob = new Blob([json], { type: "application/json" })
      const url = URL.createObjectURL(blob)
      const anchor = document.createElement("a")
      anchor.href = url
      anchor.download = "recviz-visualization.json"
      document.body.appendChild(anchor)
      anchor.click()
      anchor.remove()
      URL.revokeObjectURL(url)
      publishWorkspaceNotice("Exported visualization JSON.", "success")
    } catch (error) {
      publishWorkspaceNotice(
        error instanceof Error
          ? error.message
          : "Failed to export visualization.",
        "error"
      )
    }
  }

  const handleImportWorkspace = () => {
    importInputRef.current?.click()
  }

  const handleImportFile = async (file: File | null) => {
    if (!file) return

    if (!isJsonFile(file)) {
      publishWorkspaceNotice("Only JSON files can be imported.", "error")
      return
    }

    setIsImportingFile(true)

    try {
      importFromRawValue(await file.text())
    } catch (error) {
      publishWorkspaceNotice(
        error instanceof Error
          ? error.message
          : "Failed to import visualization.",
        "error"
      )
    } finally {
      setIsImportingFile(false)
      if (importInputRef.current) {
        importInputRef.current.value = ""
      }
    }
  }

  return (
    <section
      data-onboarding-target="workspace-panel"
      className="border-border/70 bg-card/40 space-y-4 rounded-xl border p-4 shadow-sm backdrop-blur-sm"
    >
      <div className="space-y-1">
        <Label>Workspace</Label>
        <p className="text-muted-foreground text-sm">
          Share, export, or import visualization snapshot.
        </p>
        <p className="text-muted-foreground text-xs">
          Import restores editor inputs, options, reruns visualization.
        </p>
      </div>

      <div className="grid gap-2 sm:grid-cols-2 md:grid-cols-1">
        <Button
          type="button"
          variant="outline"
          onClick={() => void handleShareWorkspace()}
          disabled={isLoading || !hasVisualization}
          className="justify-start gap-2"
        >
          <Share2 className="size-4" />
          Copy share URL
        </Button>
        <Button
          type="button"
          variant="outline"
          onClick={handleExportWorkspace}
          disabled={isLoading || !hasVisualization}
          className="justify-start gap-2"
        >
          <Download className="size-4" />
          Export JSON
        </Button>
        <DialogHelper
          open={isImportDialogOpen}
          setOpen={setIsImportDialogOpen}
          title="Import Visualization"
          description={`Upload an exported ${Config.title} JSON snapshot. The editor and canvas will load immediately after import.`}
          trigger={
            <Button
              type="button"
              variant="outline"
              className="justify-start gap-2"
            >
              <Upload className="size-4" />
              Import
            </Button>
          }
        >
          <div className="space-y-4">
            <input
              ref={importInputRef}
              type="file"
              accept="application/json,.json"
              className="hidden"
              onChange={(event) => {
                const file = event.currentTarget.files?.[0] ?? null
                void handleImportFile(file)
              }}
            />
            <button
              type="button"
              onClick={handleImportWorkspace}
              onDragOver={(event) => {
                event.preventDefault()
                setIsImportDragging(true)
              }}
              onDragEnter={(event) => {
                event.preventDefault()
                setIsImportDragging(true)
              }}
              onDragLeave={(event) => {
                event.preventDefault()
                const nextTarget = event.relatedTarget
                if (
                  !(nextTarget instanceof Node) ||
                  !event.currentTarget.contains(nextTarget)
                ) {
                  setIsImportDragging(false)
                }
              }}
              onDrop={(event) => {
                event.preventDefault()
                setIsImportDragging(false)
                const file = event.dataTransfer.files?.[0] ?? null
                void handleImportFile(file)
              }}
              className={cn(
                "border-border/70 bg-muted/20 hover:bg-muted/35 flex min-h-40 w-full flex-col items-center justify-center rounded-lg border border-dashed px-4 py-6 text-center transition-colors",
                isImportDragging && "border-primary bg-primary/5"
              )}
            >
              <Upload className="text-muted-foreground size-6" />
              <div className="mt-3 space-y-1">
                <p className="text-sm font-medium">
                  Drag and drop a JSON file here
                </p>
                <p className="text-muted-foreground text-xs">
                  Or click to choose a `.json` export file.
                </p>
              </div>
            </button>
            <Button
              type="button"
              onClick={handleImportWorkspace}
              disabled={isImportingFile}
              className="w-full"
            >
              {isImportingFile ? "Importing..." : "Choose JSON file"}
            </Button>
            <div className="space-y-2">
              <Label htmlFor="workspace-import-json">Paste exported JSON</Label>
              <Textarea
                id="workspace-import-json"
                value={manualImportValue}
                onChange={(event) =>
                  setManualImportValue(event.currentTarget.value)
                }
                placeholder='{"version":1,"id":"..."}'
                className="min-h-32 font-mono text-xs"
              />
              <Button
                type="button"
                onClick={() => importFromRawValue(manualImportValue)}
                disabled={!manualImportValue.trim() || isImportingFile}
                className="w-full"
              >
                Import pasted JSON
              </Button>
            </div>
          </div>
        </DialogHelper>
        <DialogHelper
          open={isManualShareDialogOpen}
          setOpen={setIsManualShareDialogOpen}
          title="Copy Share URL"
          description="Clipboard access is unavailable in this browser. Copy the URL below manually."
        >
          <div className="space-y-4">
            <Textarea
              value={manualShareUrl}
              readOnly
              className="min-h-28 font-mono text-xs"
            />
            <Button
              type="button"
              onClick={() => setIsManualShareDialogOpen(false)}
              className="w-full"
            >
              Close
            </Button>
          </div>
        </DialogHelper>
      </div>

      {workspaceNotice && (
        <div
          role="status"
          aria-live="polite"
          className={cn(
            "rounded-lg border p-3 text-sm",
            resolveNoticeClasses(workspaceNotice.tone)
          )}
        >
          {workspaceNotice.message}
        </div>
      )}
    </section>
  )
}
