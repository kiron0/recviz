import { Loader2 } from "lucide-react"

import type { PendingWorkspaceExecution } from "@/types"

interface VisualizationBusyStateProps {
  isRestoringSession: boolean
  restoreSource: PendingWorkspaceExecution["source"] | null
}

export function VisualizationBusyState({
  isRestoringSession,
  restoreSource,
}: VisualizationBusyStateProps) {
  return (
    <div
      role="status"
      aria-live="polite"
      className="flex h-full flex-col items-center justify-center gap-4"
    >
      <Loader2 className="text-primary size-8 animate-spin" />
      <p className="text-sm font-medium">
        {isRestoringSession
          ? "Loading visualization…"
          : "Processing recursion…"}
      </p>
      <p className="text-xs">
        {restoreSource === "shared"
          ? "Opening the shared recursion run"
          : restoreSource === "import"
            ? "Importing the saved recursion snapshot"
            : restoreSource === "saved"
              ? "Loading the saved workspace"
              : "Building execution trace"}
      </p>
    </div>
  )
}
