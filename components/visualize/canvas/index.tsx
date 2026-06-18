"use client"

import * as React from "react"
import type { VisualizationCanvasProps } from "@/types"

import { VisualizationCanvasView } from "./visualization-canvas-view"

export function VisualizationCanvas({
  executionId,
  trace,
  currentStep,
  showHeader = true,
  showGridPattern = true,
  backgroundStyle = "filled",
  readOnly = false,
  viewportCommand,
  onReplay,
  onNodeClick,
  onStepChange,
}: VisualizationCanvasProps) {
  const [viewportElement, setViewportElement] =
    React.useState<HTMLDivElement | null>(null)
  const [viewportSize, setViewportSize] = React.useState({
    width: 0,
    height: 0,
  })
  const isCompactViewport = viewportSize.width > 0 && viewportSize.width < 640

  React.useEffect(() => {
    if (!viewportElement) return

    const observer = new ResizeObserver(([entry]) => {
      setViewportSize((prev) => {
        const next = {
          width: entry.contentRect.width,
          height: entry.contentRect.height,
        }

        return prev.width === next.width && prev.height === next.height
          ? prev
          : next
      })
    })
    observer.observe(viewportElement)

    return () => {
      observer.disconnect()
    }
  }, [viewportElement])

  return (
    <VisualizationCanvasView
      key={`${executionId}-${isCompactViewport ? "compact" : "regular"}`}
      viewportElement={viewportElement}
      onViewportElementChange={setViewportElement}
      viewportSize={viewportSize}
      isCompactViewport={isCompactViewport}
      trace={trace}
      currentStep={currentStep}
      showHeader={showHeader}
      showGridPattern={showGridPattern}
      backgroundStyle={backgroundStyle}
      readOnly={readOnly}
      viewportCommand={viewportCommand}
      onReplay={onReplay}
      onNodeClick={onNodeClick}
      onStepChange={onStepChange}
    />
  )
}
