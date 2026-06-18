"use client"

import { Config } from "@/config"
import { getSavedVisualizationSessionsStorageKey } from "@/utils"
import {
  AlertTriangle,
  ArrowLeft,
  Copy,
  RefreshCw,
  RotateCcw,
  Trash2,
} from "lucide-react"
import Link from "next/link"
import * as React from "react"

import { Button } from "@/components/ui/button"
import { ScrollArea } from "@/components/ui/scroll-area"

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
        <main className="bg-background text-foreground relative min-h-dvh overflow-hidden">
          <div className="bg-primary/10 absolute -top-40 -left-20 h-72 w-72 rounded-full blur-3xl" />
          <div className="bg-primary/12 absolute -right-28 -bottom-32 h-80 w-80 rounded-full blur-3xl" />
          <div
            className="absolute inset-0 opacity-60"
            style={{
              backgroundImage:
                "linear-gradient(to right, color-mix(in oklab, var(--border) 24%, transparent) 1px, transparent 1px), linear-gradient(to bottom, color-mix(in oklab, var(--border) 24%, transparent) 1px, transparent 1px)",
              backgroundSize: "28px 28px",
              maskImage:
                "radial-gradient(circle at center, black 42%, transparent 92%)",
            }}
          />

          <div className="relative z-10 flex min-h-dvh items-center justify-center p-0 sm:p-6">
            <section className="sm:border-border/70 sm:bg-card/55 w-full max-w-xl overflow-hidden sm:rounded-3xl sm:border sm:shadow-xl sm:backdrop-blur-xl">
              <div className="min-h-dvh p-6 sm:min-h-0 sm:p-7">
                <div className="bg-primary/10 text-primary mb-5 flex size-12 items-center justify-center rounded-2xl border border-current/15">
                  <AlertTriangle className="size-5" />
                </div>

                <div className="space-y-3">
                  <h1 className="max-w-lg text-xl font-semibold tracking-tight text-balance sm:text-2xl">
                    {Config.title} hit unexpected client error
                  </h1>
                  <p className="text-muted-foreground max-w-xl text-sm leading-6">
                    State or rendered view broke during interaction. Retry
                    render first. If issue persists, reload app or clear local
                    draft state.
                  </p>
                </div>

                <div className="mt-6 flex flex-wrap gap-3">
                  <Button
                    type="button"
                    onClick={this.handleReset}
                    className="rounded-full px-5"
                  >
                    <RotateCcw className="size-4" />
                    Try again
                  </Button>
                  <Button
                    type="button"
                    variant="outline"
                    onClick={this.handleReload}
                    className="rounded-full px-5"
                  >
                    <RefreshCw className="size-4" />
                    Reload app
                  </Button>
                  <Button asChild variant="ghost" className="rounded-full px-5">
                    <Link href="/">
                      <ArrowLeft className="size-4" />
                      Back home
                    </Link>
                  </Button>
                </div>

                <div className="border-border/60 mt-6 space-y-3 border-t pt-5">
                  <div className="space-y-1">
                    <h2 className="text-sm font-semibold tracking-[0.18em] uppercase">
                      Recovery tools
                    </h2>
                    <p className="text-muted-foreground text-sm leading-6">
                      Use reset first. Clear persisted data only if crash
                      repeats.
                    </p>
                  </div>

                  <div className="flex flex-wrap gap-3">
                    <button
                      type="button"
                      onClick={this.handleClearDraftAndReload}
                      className="border-border/70 bg-card/70 hover:bg-card inline-flex items-center gap-2 rounded-full border px-4 py-2 text-sm font-medium transition-colors"
                    >
                      <Trash2 className="text-destructive size-4" />
                      Clear draft
                    </button>

                    {this.state.errorMessage ? (
                      <button
                        type="button"
                        onClick={() => void this.handleCopyError()}
                        className="border-border/70 bg-card/70 hover:bg-card inline-flex items-center gap-2 rounded-full border px-4 py-2 text-sm font-medium transition-colors"
                      >
                        <Copy className="text-primary size-4" />
                        Copy error
                      </button>
                    ) : null}
                  </div>

                  {this.state.errorMessage ? (
                    <div className="border-border/70 bg-background/75 rounded-2xl border p-4">
                      <p className="text-muted-foreground mb-2 text-xs font-medium tracking-[0.18em] uppercase">
                        Error snapshot
                      </p>
                      <ScrollArea>
                        <pre className="text-foreground/85 max-h-40 pr-3 text-xs leading-5 wrap-break-word whitespace-pre-wrap">
                          {this.state.errorMessage}
                        </pre>
                      </ScrollArea>
                    </div>
                  ) : (
                    <div className="border-border/70 bg-background/75 rounded-2xl border p-4">
                      <p className="text-muted-foreground text-sm leading-6">
                        No stack trace available. If crash repeats, open dev
                        tools, reproduce once, capture console output.
                      </p>
                    </div>
                  )}
                </div>
              </div>
            </section>
          </div>
        </main>
      )
    }

    return this.props.children
  }
}
