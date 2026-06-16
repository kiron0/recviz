"use client"

import * as React from "react"
import { Config } from "@/config"
import type { SavedVisualizationSession } from "@/utils"
import {
  Download,
  FolderOpen,
  Save,
  Share2,
  Trash2,
  Upload,
} from "lucide-react"

import { cn } from "@/lib/utils"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select"
import { Textarea } from "@/components/ui/textarea"
import { AlertDialogHelper } from "@/components/alert-dialog-helper"
import { DialogHelper } from "@/components/dialog-helper"

interface EditorSnapshot {
  parameters: Array<{ name: string; value: string }>
  globals: Array<{ name: string; value: string }>
}

interface WorkspacePanelProps {
  editorState: EditorSnapshot
  hasVisualization: boolean
  isLoading?: boolean
  draftPersistence?: {
    status: "idle" | "saving" | "saved" | "restored" | "error"
    message: string
    updatedAt: string | null
  }
  hasStoredDraft?: boolean
  onClearStoredDraft?: () => void
  onReloadStoredDraft?: () => void
  savedSessions: SavedVisualizationSession[]
  selectedSavedSessionId: string | null
  onSelectedSavedSessionIdChange: (id: string | null) => void
  onSaveSession: (name: string, state: EditorSnapshot) => string
  onLoadSession: (id: string) => string
  onDeleteSession: (id: string) => string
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

function escapeRegExp(value: string) {
  return value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")
}

function getSuggestedWorkspaceName(
  savedSessions: SavedVisualizationSession[],
  preferredName: string
) {
  const fallbackName = preferredName.trim() || "recursion-run"
  const suffixMatch = fallbackName.match(/^(.*?)(?:\s*-(\d+)|\s+(\d+))?$/)
  const baseName = suffixMatch?.[1]?.trim() || fallbackName
  const pattern = new RegExp(
    `^${escapeRegExp(baseName)}(?:\\s*-(\\d+)|\\s+(\\d+))?$`,
    "i"
  )
  const usedSuffixes = new Set<number>()

  for (const session of savedSessions) {
    const match = session.name.trim().match(pattern)
    if (!match) continue

    usedSuffixes.add(match[1] || match[2] ? Number(match[1] ?? match[2]) : 1)
  }

  if (!usedSuffixes.has(1)) {
    return baseName
  }

  let nextSuffix = 2
  while (usedSuffixes.has(nextSuffix)) {
    nextSuffix += 1
  }

  return `${baseName}-${nextSuffix}`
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
  draftPersistence,
  hasStoredDraft = false,
  onClearStoredDraft,
  onReloadStoredDraft,
  savedSessions,
  selectedSavedSessionId,
  onSelectedSavedSessionIdChange,
  onSaveSession,
  onLoadSession,
  onDeleteSession,
  onCreateShareUrl,
  onExportSession,
  onImportSession,
}: WorkspacePanelProps) {
  const [workspaceNotice, setWorkspaceNotice] =
    React.useState<WorkspaceNotice | null>(null)
  const [isSaveDialogOpen, setIsSaveDialogOpen] = React.useState(false)
  const [saveName, setSaveName] = React.useState("recursion-run")
  const [isImportDialogOpen, setIsImportDialogOpen] = React.useState(false)
  const [isDeleteDialogOpen, setIsDeleteDialogOpen] = React.useState(false)
  const [isManualShareDialogOpen, setIsManualShareDialogOpen] =
    React.useState(false)
  const [manualShareUrl, setManualShareUrl] = React.useState("")
  const [isImportDragging, setIsImportDragging] = React.useState(false)
  const [isImportingFile, setIsImportingFile] = React.useState(false)
  const [manualImportValue, setManualImportValue] = React.useState("")
  const importInputRef = React.useRef<HTMLInputElement | null>(null)

  React.useEffect(() => {
    if (
      selectedSavedSessionId &&
      savedSessions.some((session) => session.id === selectedSavedSessionId)
    ) {
      return
    }

    onSelectedSavedSessionIdChange(savedSessions[0]?.id ?? null)
  }, [onSelectedSavedSessionIdChange, savedSessions, selectedSavedSessionId])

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

  const currentSession = savedSessions.find(
    (session) => session.id === selectedSavedSessionId
  )

  const openSaveDialog = () => {
    setSaveName(
      getSuggestedWorkspaceName(
        savedSessions,
        currentSession?.name ?? "recursion-run"
      )
    )
    setIsSaveDialogOpen(true)
  }

  const handleSaveWorkspace = () => {
    if (!saveName.trim()) return

    try {
      publishWorkspaceNotice(
        onSaveSession(saveName.trim(), editorState),
        "success"
      )
      setIsSaveDialogOpen(false)
    } catch (error) {
      publishWorkspaceNotice(
        error instanceof Error
          ? error.message
          : "Failed to save visualization.",
        "error"
      )
    }
  }

  const handleLoadWorkspace = () => {
    if (!selectedSavedSessionId) return

    try {
      publishWorkspaceNotice(onLoadSession(selectedSavedSessionId), "info")
    } catch (error) {
      publishWorkspaceNotice(
        error instanceof Error
          ? error.message
          : "Failed to load visualization.",
        "error"
      )
    }
  }

  const handleDeleteWorkspace = () => {
    if (!selectedSavedSessionId) return

    try {
      publishWorkspaceNotice(onDeleteSession(selectedSavedSessionId), "info")
      setIsDeleteDialogOpen(false)
    } catch (error) {
      publishWorkspaceNotice(
        error instanceof Error
          ? error.message
          : "Failed to delete visualization.",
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
          Save named runs, reload them later, or import/export a visualization
          snapshot.
        </p>
        <p className="text-muted-foreground text-xs">
          Load restores the editor inputs, options, and reruns the saved
          visualization. Save, share, and export are available after the canvas
          has a rendered run.
        </p>
      </div>

      {draftPersistence ? (
        <div className="border-border/60 bg-muted/20 rounded-lg border p-3 text-sm">
          <div className="flex items-center justify-between gap-3">
            <div className="space-y-1">
              <p className="font-medium">Draft status</p>
              <p className="text-muted-foreground">
                {draftPersistence.message}
              </p>
            </div>
            {draftPersistence.updatedAt ? (
              <span className="text-muted-foreground text-xs">
                {draftPersistence.updatedAt}
              </span>
            ) : null}
          </div>
          <div className="mt-3 flex flex-wrap gap-2">
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={onReloadStoredDraft}
              disabled={!hasStoredDraft || !onReloadStoredDraft}
            >
              Reload draft
            </Button>
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={onClearStoredDraft}
              disabled={!hasStoredDraft || !onClearStoredDraft}
            >
              Clear draft
            </Button>
          </div>
        </div>
      ) : null}

      <div className="grid gap-2 sm:grid-cols-2 md:grid-cols-1">
        <DialogHelper
          open={isSaveDialogOpen}
          setOpen={setIsSaveDialogOpen}
          title="Save Visualization"
          description="Save the current rendered recursion run to your workspace."
          trigger={
            <Button
              type="button"
              variant="outline"
              onClick={openSaveDialog}
              disabled={isLoading || !hasVisualization}
              className="justify-start gap-2"
            >
              <Save className="size-4" />
              Save
            </Button>
          }
        >
          <div className="space-y-4">
            <div className="space-y-2">
              <Label htmlFor="workspace-save-name">Workspace name</Label>
              <Input
                id="workspace-save-name"
                value={saveName}
                onChange={(event) => setSaveName(event.currentTarget.value)}
                placeholder="recursion-run"
                autoFocus
              />
            </div>
            <Button
              type="button"
              onClick={handleSaveWorkspace}
              disabled={!saveName.trim()}
              className="w-full"
            >
              Save workspace
            </Button>
          </div>
        </DialogHelper>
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

      <div className="grid gap-2">
        <Select
          value={selectedSavedSessionId ?? ""}
          onValueChange={(value) => {
            const nextId = value || null
            if (nextId === selectedSavedSessionId) return
            onSelectedSavedSessionIdChange(nextId)
          }}
          disabled={isLoading || savedSessions.length === 0}
        >
          <SelectTrigger aria-label="Saved visualizations" className="w-full">
            <SelectValue
              placeholder={
                savedSessions.length > 0
                  ? "Choose a saved visualization"
                  : "No saved visualizations yet"
              }
            />
          </SelectTrigger>
          <SelectContent>
            {savedSessions.map((session) => (
              <SelectItem key={session.id} value={session.id}>
                {session.name}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
        <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
          <AlertDialogHelper
            open={isDeleteDialogOpen}
            setOpen={setIsDeleteDialogOpen}
            title="Delete saved visualization?"
            description={
              currentSession
                ? `This will remove "${currentSession.name}" from your workspace.`
                : "This will remove the selected visualization from your workspace."
            }
            func={handleDeleteWorkspace}
            confirmText="Delete workspace"
            trigger={
              <Button
                type="button"
                variant="outline"
                disabled={isLoading || !selectedSavedSessionId}
                className="w-full"
              >
                <Trash2 className="size-4" />
                Delete
              </Button>
            }
          />
          <Button
            type="button"
            variant="outline"
            onClick={handleLoadWorkspace}
            disabled={isLoading || !selectedSavedSessionId}
            className="w-full"
          >
            <FolderOpen className="size-4" />
            Load
          </Button>
        </div>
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
