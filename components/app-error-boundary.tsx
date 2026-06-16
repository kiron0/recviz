"use client"

import * as React from "react"

interface AppErrorBoundaryState {
  hasError: boolean
}

export class AppErrorBoundary extends React.Component<
  React.PropsWithChildren,
  AppErrorBoundaryState
> {
  state: AppErrorBoundaryState = {
    hasError: false,
  }

  static getDerivedStateFromError() {
    return { hasError: true }
  }

  componentDidCatch(error: unknown) {
    if (process.env.NODE_ENV === "development") {
      console.error("[RecViz] app boundary caught error", error)
    }
  }

  handleReset = () => {
    this.setState({ hasError: false })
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
            <button
              type="button"
              onClick={this.handleReset}
              className="bg-primary text-primary-foreground inline-flex items-center justify-center rounded-full px-4 py-2 text-sm font-medium"
            >
              Try again
            </button>
          </div>
        </main>
      )
    }

    return this.props.children
  }
}
