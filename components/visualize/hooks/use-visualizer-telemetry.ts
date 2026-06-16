"use client"

import * as React from "react"

export function useVisualizerTelemetry() {
  return React.useCallback(
    (event: string, detail?: Record<string, unknown>) => {
      if (process.env.NODE_ENV !== "development") return
      // Dev-only breadcrumb for UI state regressions.
      console.debug(`[RecViz] ${event}`, detail ?? {})
    },
    []
  )
}
