"use client"

import * as React from "react"
import type { VisualizationCanvasProps } from "@/types"

import { buildExportSvg } from "@/lib/export-svg"
import { buildViewerGraph } from "@/lib/recursion-visualizer"
import type { ExecutionTrace, RecursionNode } from "@/lib/tree-builder"
import { cn } from "@/lib/utils"

import { CanvasGraph } from "./canvas-graph"
import { CanvasHeader } from "./canvas-header"
import { clamp, getDistance, getNodeFontSize, lerp } from "./helpers"

const NODE_DIAMETER_MIN = 52
const NODE_DIAMETER_MAX = 86

export function VisualizationCanvas({
  executionId,
  trace,
  currentStep,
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
      onNodeClick={onNodeClick}
      onStepChange={onStepChange}
    />
  )
}

interface VisualizationCanvasViewProps {
  viewportElement: HTMLDivElement | null
  onViewportElementChange: (element: HTMLDivElement | null) => void
  viewportSize: {
    width: number
    height: number
  }
  isCompactViewport: boolean
  trace: ExecutionTrace
  currentStep: number
  onNodeClick: (node: RecursionNode) => void
  onStepChange: (step: number) => void
}

function VisualizationCanvasView({
  viewportElement,
  onViewportElementChange,
  viewportSize,
  isCompactViewport,
  trace,
  currentStep,
  onNodeClick,
  onStepChange,
}: VisualizationCanvasViewProps) {
  const activePointersRef = React.useRef(
    new Map<number, { x: number; y: number }>()
  )
  const dragRef = React.useRef<{
    pointerId: number
    startX: number
    startY: number
    panStartX: number
    panStartY: number
  } | null>(null)
  const pinchRef = React.useRef<{
    distance: number
    zoom: number
    midX: number
    midY: number
    panStartX: number
    panStartY: number
  } | null>(null)
  const [zoom, setZoom] = React.useState(1)
  const [pan, setPan] = React.useState({ x: 0, y: 0 })
  const [isDragging, setIsDragging] = React.useState(false)
  const canvasTheme = {
    headerBackground: "color-mix(in oklab, var(--card) 80%, transparent)",
    border: "color-mix(in oklab, var(--border) 88%, transparent)",
    primaryText: "var(--foreground)",
    secondaryText: "color-mix(in oklab, var(--foreground) 62%, transparent)",
    callEdge: "color-mix(in oklab, var(--foreground) 28%, transparent)",
    returnEdge: "color-mix(in oklab, var(--foreground) 70%, transparent)",
    activeEdge: "rgb(14 165 233)",
    nodeBackground: "color-mix(in oklab, var(--card) 82%, var(--background))",
    currentNodeBackground: "rgb(14 165 233)",
    memoizedBorder: "var(--chart-2)",
    baseBorder: "color-mix(in oklab, var(--foreground) 72%, var(--background))",
    recursiveBorder:
      "color-mix(in oklab, var(--foreground) 56%, var(--background))",
    nodeShadow:
      "0 4px 12px color-mix(in oklab, var(--foreground) 8%, transparent), 0 1px 3px color-mix(in oklab, var(--foreground) 12%, transparent)",
    activeNodeShadow:
      "0 0 0 1px color-mix(in oklab, rgb(14 165 233) 22%, transparent), 0 0 0 VAR_RING rgb(14 165 233 / 0.28), 0 8px 24px rgb(14 165 233 / 0.25), 0 20px 30px rgb(14 165 233 / 0.12)",
    labelStroke: "var(--background)",
    dotGridColor: "color-mix(in oklab, var(--foreground) 6%, transparent)",
  }
  const responsiveNodeScale = clamp(
    Math.min(
      viewportSize.width > 0 ? viewportSize.width / 960 : 1,
      viewportSize.height > 0 ? viewportSize.height / 760 : 1
    ),
    0.6,
    1
  )
  const nodeDiameter = lerp(
    NODE_DIAMETER_MIN,
    NODE_DIAMETER_MAX,
    responsiveNodeScale
  )
  const nodeRadius = nodeDiameter / 2
  const edgeLabelSize = lerp(14, 22, responsiveNodeScale)
  const nodeFontSize = getNodeFontSize(nodeDiameter)
  const nodeBorderWidth = Math.max(2, Math.round(nodeDiameter * 0.045))
  const viewportPadding = isCompactViewport ? 12 : 32
  const graph = buildViewerGraph(trace)
  const fitWidth = Math.max(viewportSize.width - viewportPadding * 2, 0)
  const fitHeight = Math.max(viewportSize.height - viewportPadding * 2, 0)
  const baseScale =
    graph && fitWidth > 0 && fitHeight > 0
      ? Math.min(
          fitWidth / graph.bottomRight[0],
          fitHeight / graph.bottomRight[1],
          1
        )
      : 1
  const effectiveScale = baseScale * zoom
  const graphBottomRight = graph?.bottomRight ?? [0, 0]
  const scaledWidth = graphBottomRight[0] * effectiveScale
  const scaledHeight = graphBottomRight[1] * effectiveScale
  const timelineLabelId = "recviz-timeline-label"
  const canvasDescriptionId = "recviz-canvas-description"
  const canvasKeyboardHelpId = "recviz-canvas-keyboard-help"

  const handleWheel = React.useEffectEvent((event: WheelEvent) => {
    event.preventDefault()
    const zoomDelta = event.deltaY < 0 ? 0.12 : -0.12
    setZoom((currentZoom) => clamp(currentZoom + zoomDelta, 0.7, 2.75))
  })

  React.useEffect(() => {
    const onWheel = (event: WheelEvent) => {
      handleWheel(event)
    }

    if (!viewportElement) return

    viewportElement.addEventListener("wheel", onWheel, { passive: false })

    return () => {
      viewportElement.removeEventListener("wheel", onWheel)
    }
  }, [viewportElement])

  if (!graph) return null

  const maxTime = Math.max(graph.maxTime, 0)
  const visibleNodeIds = new Set(
    Object.values(graph.nodes)
      .filter((node) => node.times.some((time) => time <= currentStep))
      .map((node) => node.id)
  )
  const currentLog =
    graph.logs[currentStep] || graph.logs[graph.logs.length - 1] || "Ready"

  const handlePointerDown = (event: React.PointerEvent<HTMLDivElement>) => {
    const target = event.target as HTMLElement
    if (target.closest('[data-node-button="true"]')) {
      return
    }

    activePointersRef.current.set(event.pointerId, {
      x: event.clientX,
      y: event.clientY,
    })

    event.currentTarget.setPointerCapture(event.pointerId)

    if (activePointersRef.current.size === 1) {
      dragRef.current = {
        pointerId: event.pointerId,
        startX: event.clientX,
        startY: event.clientY,
        panStartX: pan.x,
        panStartY: pan.y,
      }
      pinchRef.current = null
      setIsDragging(true)
      return
    }

    if (activePointersRef.current.size === 2) {
      const [firstPoint, secondPoint] = Array.from(
        activePointersRef.current.values()
      )
      pinchRef.current = {
        distance: getDistance(firstPoint, secondPoint),
        zoom,
        midX: (firstPoint.x + secondPoint.x) / 2,
        midY: (firstPoint.y + secondPoint.y) / 2,
        panStartX: pan.x,
        panStartY: pan.y,
      }
      dragRef.current = null
      setIsDragging(false)
    }
  }

  const handlePointerMove = (event: React.PointerEvent<HTMLDivElement>) => {
    if (!activePointersRef.current.has(event.pointerId)) return

    activePointersRef.current.set(event.pointerId, {
      x: event.clientX,
      y: event.clientY,
    })

    if (activePointersRef.current.size === 2 && pinchRef.current) {
      const [firstPoint, secondPoint] = Array.from(
        activePointersRef.current.values()
      )
      const distance = getDistance(firstPoint, secondPoint)
      const midX = (firstPoint.x + secondPoint.x) / 2
      const midY = (firstPoint.y + secondPoint.y) / 2

      setZoom(
        clamp(
          pinchRef.current.zoom * (distance / pinchRef.current.distance),
          0.7,
          2.75
        )
      )
      setPan({
        x: pinchRef.current.panStartX + (midX - pinchRef.current.midX),
        y: pinchRef.current.panStartY + (midY - pinchRef.current.midY),
      })
      return
    }

    if (dragRef.current?.pointerId === event.pointerId) {
      setPan({
        x: dragRef.current.panStartX + (event.clientX - dragRef.current.startX),
        y: dragRef.current.panStartY + (event.clientY - dragRef.current.startY),
      })
    }
  }

  const handlePointerEnd = (event: React.PointerEvent<HTMLDivElement>) => {
    activePointersRef.current.delete(event.pointerId)

    if (activePointersRef.current.size < 2) {
      pinchRef.current = null
    }

    if (dragRef.current?.pointerId === event.pointerId) {
      dragRef.current = null
    }

    if (activePointersRef.current.size === 0) {
      setIsDragging(false)
      return
    }

    if (activePointersRef.current.size === 1) {
      const [remainingPointerId, remainingPoint] = Array.from(
        activePointersRef.current.entries()
      )[0]
      dragRef.current = {
        pointerId: remainingPointerId,
        startX: remainingPoint.x,
        startY: remainingPoint.y,
        panStartX: pan.x,
        panStartY: pan.y,
      }
      setIsDragging(true)
    }
  }

  const handleDownloadSvg = () => {
    const svgText = buildExportSvg({
      graph,
      trace,
      currentStep,
      nodeRadius,
      nodeDiameter,
      nodeBorderWidth,
      nodeFontSize,
      edgeLabelSize,
      visibleNodeIds,
    })

    const blob = new Blob([svgText], { type: "image/svg+xml;charset=utf-8" })
    const url = URL.createObjectURL(blob)
    const a = document.createElement("a")
    a.href = url
    a.download = "recviz-canvas.svg"
    document.body.appendChild(a)
    a.click()
    a.remove()
    URL.revokeObjectURL(url)
  }

  const handleKeyboardNavigation = (
    event: React.KeyboardEvent<HTMLDivElement>
  ) => {
    const target = event.target as HTMLElement
    if (target.closest('[data-node-button="true"]')) {
      return
    }

    switch (event.key) {
      case "ArrowLeft":
        event.preventDefault()
        onStepChange(Math.max(0, currentStep - 1))
        break
      case "ArrowRight":
        event.preventDefault()
        onStepChange(Math.min(maxTime, currentStep + 1))
        break
      case "Home":
        event.preventDefault()
        onStepChange(0)
        break
      case "End":
        event.preventDefault()
        onStepChange(maxTime)
        break
      default:
        break
    }
  }

  return (
    <div
      role="region"
      aria-label="Recursion visualization"
      className="relative flex h-full flex-col overflow-hidden transition-colors"
      style={{
        color: canvasTheme.primaryText,
      }}
    >
      <CanvasHeader
        currentStep={currentStep}
        maxTime={maxTime}
        onStepChange={onStepChange}
        onDownloadSvg={handleDownloadSvg}
        currentLog={currentLog}
        timelineLabelId={timelineLabelId}
        canvasTheme={canvasTheme}
      />

      <div
        ref={onViewportElementChange}
        aria-describedby={`${canvasDescriptionId} ${canvasKeyboardHelpId}`}
        aria-keyshortcuts="ArrowLeft ArrowRight Home End"
        tabIndex={0}
        className={cn(
          "focus-visible:ring-offset-background relative flex-1 touch-none overflow-hidden outline-none focus-visible:ring-2 focus-visible:ring-sky-500/70 focus-visible:ring-offset-2",
          isDragging ? "cursor-grabbing" : "cursor-grab"
        )}
        style={{
          backgroundImage: `radial-gradient(circle, ${canvasTheme.dotGridColor} 1.2px, transparent 1.2px)`,
          backgroundSize: "28px 28px",
        }}
        onKeyDown={handleKeyboardNavigation}
        onPointerDown={handlePointerDown}
        onPointerMove={handlePointerMove}
        onPointerUp={handlePointerEnd}
        onPointerCancel={handlePointerEnd}
      >
        <p id={canvasDescriptionId} className="sr-only">
          Interactive recursion graph. Use the timeline controls to move through
          execution steps. Focus a node button to hear its call details, then
          press Enter or Space to inspect it in the details panel.
        </p>
        <p id={canvasKeyboardHelpId} className="sr-only">
          When the canvas is focused, press Left Arrow for the previous step,
          Right Arrow for the next step, Home for the first step, or End for the
          last step.
        </p>
        <div className="absolute inset-0 overflow-hidden">
          <div
            className="absolute"
            style={{
              left: `calc(50% + ${pan.x}px)`,
              top: isCompactViewport
                ? `${viewportPadding + pan.y}px`
                : `calc(50% + ${pan.y}px)`,
              width: scaledWidth,
              height: scaledHeight,
              transform: isCompactViewport
                ? "translateX(-50%)"
                : "translate(-50%, -50%)",
            }}
          >
            <div
              style={{
                width: graph.bottomRight[0],
                height: graph.bottomRight[1],
                transform: `scale(${effectiveScale})`,
                transformOrigin: "top left",
              }}
            >
              <CanvasGraph
                graph={graph}
                trace={trace}
                currentStep={currentStep}
                visibleNodeIds={visibleNodeIds}
                nodeRadius={nodeRadius}
                nodeDiameter={nodeDiameter}
                nodeBorderWidth={nodeBorderWidth}
                edgeLabelSize={edgeLabelSize}
                nodeFontSize={nodeFontSize}
                canvasTheme={canvasTheme}
                onNodeClick={onNodeClick}
              />
            </div>
          </div>
        </div>
      </div>
    </div>
  )
}
