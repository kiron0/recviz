"use client"

import * as React from "react"
import { Config } from "@/config"
import { getSavedVisualizationSessionsStorageKey } from "@/utils"

interface AppErrorBoundaryState {
  hasError: boolean
  errorMessage: string | null
}

export class AppErrorBoundary extends React.Component<
  React.PropsWithChildren,
  AppErrorBoundaryState
> {
  state: AppErrorBoundaryState = {
    hasError: false,
    errorMessage: null,
  }

  static getDerivedStateFromError() {
    return { hasError: true }
  }

  componentDidCatch(error: unknown) {
    const errorMessage =
      error instanceof Error ? (error.stack ?? error.message) : String(error)
    this.setState({ errorMessage })

    if (process.env.NODE_ENV === "development") {
      console.error("[RecViz] app boundary caught error", error)
    }
  }

  handleReset = () => {
    this.setState({ hasError: false, errorMessage: null })
  }

  handleReload = () => {
    window.location.reload()
  }

  handleClearDraftAndReload = () => {
    try {
      localStorage.removeItem(Config.keys.storageKey)
      localStorage.removeItem(
        getSavedVisualizationSessionsStorageKey(Config.keys.storageKey)
      )
    } catch {}

    window.location.reload()
  }

  handleCopyError = async () => {
    if (!this.state.errorMessage) return

    try {
      await navigator.clipboard.writeText(this.state.errorMessage)
    } catch {
      console.error(this.state.errorMessage)
    }
  }

  render() {
    if (this.state.hasError) {
      return (
        <main className="bg-background text-foreground flex min-h-dvh items-center justify-center p-6">
          <div className="border-border bg-card/80 max-w-md space-y-3 rounded-2xl border p-6 text-center shadow-sm">
            <h1 className="text-xl font-semibold">Something went wrong</h1>
            <p className="text-muted-foreground text-sm">
              The app hit an unexpected client error. Try rendering the view
              again.
            </p>
            <div className="flex flex-wrap justify-center gap-2">
              <button
                type="button"
                onClick={this.handleReset}
                className="bg-primary text-primary-foreground inline-flex items-center justify-center rounded-full px-4 py-2 text-sm font-medium"
              >
                Try again
              </button>
              <button
                type="button"
                onClick={this.handleReload}
                className="border-border bg-background inline-flex items-center justify-center rounded-full border px-4 py-2 text-sm font-medium"
              >
                Reload app
              </button>
              <button
                type="button"
                onClick={this.handleClearDraftAndReload}
                className="border-border bg-background inline-flex items-center justify-center rounded-full border px-4 py-2 text-sm font-medium"
              >
                Clear draft
              </button>
              {this.state.errorMessage ? (
                <button
                  type="button"
                  onClick={() => void this.handleCopyError()}
                  className="border-border bg-background inline-flex items-center justify-center rounded-full border px-4 py-2 text-sm font-medium"
                >
                  Copy error
                </button>
              ) : null}
            </div>
          </div>
        </main>
      )
    }

    return this.props.children
  }
}
