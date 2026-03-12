"use client"

import React, { useEffect, useEffectEvent, useRef, useState } from "react"
import {
  ChevronLeft,
  ChevronRight,
  ChevronsLeft,
  ChevronsRight,
  Download,
} from "lucide-react"

import {
  buildViewerGraph,
  formatNodeValue,
  getNodeTone,
  summarizeNodeValue,
} from "@/lib/recursion-visualizer"
import type { ExecutionTrace, RecursionNode } from "@/lib/tree-builder"
import { cn } from "@/lib/utils"
import { Button } from "@/components/ui/button"
import { Slider } from "@/components/ui/slider"
import {
  Tooltip,
  TooltipContent,
  TooltipProvider,
  TooltipTrigger,
} from "@/components/ui/tooltip"

interface VisualizationCanvasProps {
  executionId: number
  trace: ExecutionTrace
  currentStep: number
  onNodeClick: (node: RecursionNode) => void
  onStepChange: (step: number) => void
}

const NODE_DIAMETER_MIN = 52
const NODE_DIAMETER_MAX = 86
const STEPPER_BUTTON_CLASS =
  "text-foreground hover:bg-accent/70 hover:text-foreground disabled:opacity-100 disabled:text-muted-foreground disabled:hover:bg-transparent"
const SVG_EXPORT_THEME = {
  background: "#ffffff",
  primaryText: "#0f172a",
  secondaryText: "#475569",
  border: "#cbd5e1",
  callEdge: "#94a3b8",
  returnEdge: "#334155",
  activeEdge: "#0ea5e9",
  nodeBackground: "#ffffff",
  currentNodeBackground: "#0ea5e9",
  memoizedBorder: "#14b8a6",
  baseBorder: "#475569",
  recursiveBorder: "#64748b",
  labelBackground: "#ffffff",
  labelBorder: "#cbd5e1",
  currentNodeText: "#ffffff",
  nodeText: "#0f172a",
} as const

function getBezierPath(
  startX: number,
  startY: number,
  endX: number,
  endY: number
): string {
  const midY = (startY + endY) / 2
  return `M ${startX} ${startY} C ${startX} ${midY} ${endX} ${midY} ${endX} ${endY}`
}

export function VisualizationCanvas({
  executionId,
  trace,
  currentStep,
  onNodeClick,
  onStepChange,
}: VisualizationCanvasProps) {
  const [viewportElement, setViewportElement] = useState<HTMLDivElement | null>(
    null
  )
  const [viewportSize, setViewportSize] = useState({ width: 0, height: 0 })
  const isCompactViewport = viewportSize.width > 0 && viewportSize.width < 640

  useEffect(() => {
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
  const activePointersRef = useRef(new Map<number, { x: number; y: number }>())
  const dragRef = useRef<{
    pointerId: number
    startX: number
    startY: number
    panStartX: number
    panStartY: number
  } | null>(null)
  const pinchRef = useRef<{
    distance: number
    zoom: number
    midX: number
    midY: number
    panStartX: number
    panStartY: number
  } | null>(null)
  const [zoom, setZoom] = useState(1)
  const [pan, setPan] = useState({ x: 0, y: 0 })
  const [isDragging, setIsDragging] = useState(false)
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
  const nodeRingWidth = Math.max(2, Math.round(nodeDiameter * 0.045))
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

  const handleWheel = useEffectEvent((event: WheelEvent) => {
    event.preventDefault()
    const zoomDelta = event.deltaY < 0 ? 0.12 : -0.12
    setZoom((currentZoom) => clamp(currentZoom + zoomDelta, 0.7, 2.75))
  })

  useEffect(() => {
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

  return (
    <div
      role="region"
      aria-label="Recursion visualization"
      className="relative flex h-full flex-col overflow-hidden transition-colors"
      style={{
        color: canvasTheme.primaryText,
      }}
    >
      <div
        className="border-b px-3 py-3 backdrop-blur sm:px-5 sm:py-4"
        style={{
          borderColor: canvasTheme.border,
          backgroundColor: canvasTheme.headerBackground,
        }}
      >
        <div className="space-y-2 sm:space-y-0">
          <div
            className="text-[11px] sm:hidden"
            style={{ color: canvasTheme.secondaryText }}
          >
            Timeline
          </div>
          <div className="min-w-0 px-1 sm:hidden">
            <Slider
              aria-labelledby={timelineLabelId}
              value={[currentStep]}
              min={0}
              max={maxTime}
              step={1}
              onValueChange={(value) => onStepChange(value[0] ?? 0)}
              className="recviz-stepper"
            />
          </div>
          <div className="grid grid-cols-4 gap-2 sm:hidden">
            <Tooltip>
              <TooltipTrigger asChild>
                <Button
                  type="button"
                  variant="ghost"
                  size="icon"
                  className={cn("h-9 w-full", STEPPER_BUTTON_CLASS)}
                  onClick={() => onStepChange(0)}
                  disabled={currentStep <= 0}
                  aria-label="Go to first step"
                >
                  <ChevronsLeft className="size-4" />
                </Button>
              </TooltipTrigger>
              <TooltipContent side="top" sideOffset={8}>
                First step
              </TooltipContent>
            </Tooltip>
            <Tooltip>
              <TooltipTrigger asChild>
                <Button
                  type="button"
                  variant="ghost"
                  size="icon"
                  className={cn("h-9 w-full", STEPPER_BUTTON_CLASS)}
                  onClick={() => onStepChange(Math.max(0, currentStep - 1))}
                  disabled={currentStep <= 0}
                  aria-label="Go to previous step"
                >
                  <ChevronLeft className="size-4" />
                </Button>
              </TooltipTrigger>
              <TooltipContent side="top" sideOffset={8}>
                Previous step
              </TooltipContent>
            </Tooltip>
            <Tooltip>
              <TooltipTrigger asChild>
                <Button
                  type="button"
                  variant="ghost"
                  size="icon"
                  className={cn("h-9 w-full", STEPPER_BUTTON_CLASS)}
                  onClick={() =>
                    onStepChange(Math.min(maxTime, currentStep + 1))
                  }
                  disabled={currentStep >= maxTime}
                  aria-label="Go to next step"
                >
                  <ChevronRight className="size-4" />
                </Button>
              </TooltipTrigger>
              <TooltipContent side="top" sideOffset={8}>
                Next step
              </TooltipContent>
            </Tooltip>
            <Tooltip>
              <TooltipTrigger asChild>
                <Button
                  type="button"
                  variant="ghost"
                  size="icon"
                  className={cn("h-9 w-full", STEPPER_BUTTON_CLASS)}
                  onClick={() => onStepChange(maxTime)}
                  disabled={currentStep >= maxTime}
                  aria-label="Go to last step"
                >
                  <ChevronsRight className="size-4" />
                </Button>
              </TooltipTrigger>
              <TooltipContent side="top" sideOffset={8}>
                Last step
              </TooltipContent>
            </Tooltip>
          </div>

          <div className="hidden items-center gap-2 sm:flex">
            <Tooltip>
              <TooltipTrigger asChild>
                <Button
                  type="button"
                  variant="ghost"
                  size="icon"
                  className={cn("size-8", STEPPER_BUTTON_CLASS)}
                  onClick={() => onStepChange(0)}
                  disabled={currentStep <= 0}
                  aria-label="Go to first step"
                >
                  <ChevronsLeft className="size-4" />
                </Button>
              </TooltipTrigger>
              <TooltipContent side="bottom" sideOffset={8}>
                First step
              </TooltipContent>
            </Tooltip>
            <Tooltip>
              <TooltipTrigger asChild>
                <Button
                  type="button"
                  variant="ghost"
                  size="icon"
                  className={cn("size-8", STEPPER_BUTTON_CLASS)}
                  onClick={() => onStepChange(Math.max(0, currentStep - 1))}
                  disabled={currentStep <= 0}
                  aria-label="Go to previous step"
                >
                  <ChevronLeft className="size-4" />
                </Button>
              </TooltipTrigger>
              <TooltipContent side="bottom" sideOffset={8}>
                Previous step
              </TooltipContent>
            </Tooltip>
            <div className="min-w-0 flex-1 px-1">
              <Slider
                aria-labelledby={timelineLabelId}
                value={[currentStep]}
                min={0}
                max={maxTime}
                step={1}
                onValueChange={(value) => onStepChange(value[0] ?? 0)}
                className="recviz-stepper"
              />
            </div>
            <Tooltip>
              <TooltipTrigger asChild>
                <Button
                  type="button"
                  variant="ghost"
                  size="icon"
                  className={cn("size-8", STEPPER_BUTTON_CLASS)}
                  onClick={() =>
                    onStepChange(Math.min(maxTime, currentStep + 1))
                  }
                  disabled={currentStep >= maxTime}
                  aria-label="Go to next step"
                >
                  <ChevronRight className="size-4" />
                </Button>
              </TooltipTrigger>
              <TooltipContent side="bottom" sideOffset={8}>
                Next step
              </TooltipContent>
            </Tooltip>
            <Tooltip>
              <TooltipTrigger asChild>
                <Button
                  type="button"
                  variant="ghost"
                  size="icon"
                  className={cn("size-8", STEPPER_BUTTON_CLASS)}
                  onClick={() => onStepChange(maxTime)}
                  disabled={currentStep >= maxTime}
                  aria-label="Go to last step"
                >
                  <ChevronsRight className="size-4" />
                </Button>
              </TooltipTrigger>
              <TooltipContent side="bottom" sideOffset={8}>
                Last step
              </TooltipContent>
            </Tooltip>

            <div className="bg-border/60 ml-2 h-6 w-px" />
            <Tooltip>
              <TooltipTrigger asChild>
                <Button
                  type="button"
                  variant="ghost"
                  size="icon"
                  className={cn("size-8", STEPPER_BUTTON_CLASS)}
                  onClick={handleDownloadSvg}
                  aria-label="Download SVG"
                >
                  <Download className="size-4" />
                </Button>
              </TooltipTrigger>
              <TooltipContent side="bottom" sideOffset={8}>
                Download SVG
              </TooltipContent>
            </Tooltip>
          </div>
        </div>

        <div className="mt-3 flex justify-center">
          <div
            role="status"
            aria-live="polite"
            aria-atomic="true"
            className="inline-flex max-w-full items-center gap-2 rounded-full border px-3 py-1.5 text-xs font-medium"
            style={{
              borderColor:
                "color-mix(in oklab, var(--border) 60%, transparent)",
              backgroundColor:
                "color-mix(in oklab, var(--card) 60%, transparent)",
              color: canvasTheme.primaryText,
            }}
          >
            <span
              className="size-1.5 shrink-0 rounded-full"
              style={{ backgroundColor: canvasTheme.activeEdge }}
            />
            <span className="truncate font-mono text-[11px] sm:text-xs">
              {currentLog}
            </span>
          </div>
        </div>
        <span id={timelineLabelId} className="sr-only">
          Execution timeline
        </span>
      </div>

      <div
        ref={onViewportElementChange}
        aria-describedby={canvasDescriptionId}
        className={cn(
          "relative flex-1 touch-none overflow-hidden",
          isDragging ? "cursor-grabbing" : "cursor-grab"
        )}
        style={{
          backgroundImage: `radial-gradient(circle, ${canvasTheme.dotGridColor} 1.2px, transparent 1.2px)`,
          backgroundSize: "28px 28px",
        }}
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
              <svg
                aria-hidden="true"
                className="pointer-events-none absolute inset-0 overflow-visible"
                width={graph.bottomRight[0]}
                height={graph.bottomRight[1]}
                viewBox={`0 0 ${graph.bottomRight[0]} ${graph.bottomRight[1]}`}
                fill="none"
              >
                <defs>
                  <marker
                    id="tree-arrow"
                    markerWidth="10"
                    markerHeight="10"
                    refX="8"
                    refY="5"
                    orient="auto"
                    markerUnits="strokeWidth"
                  >
                    <path d="M 0 0 L 10 5 L 0 10 z" fill="currentColor" />
                  </marker>
                  <marker
                    id="tree-arrow-active"
                    markerWidth="10"
                    markerHeight="10"
                    refX="8"
                    refY="5"
                    orient="auto"
                    markerUnits="strokeWidth"
                  >
                    <path d="M 0 0 L 10 5 L 0 10 z" fill="rgb(14 165 233)" />
                  </marker>
                  <filter id="edge-glow">
                    <feGaussianBlur stdDeviation="2" result="blur" />
                    <feMerge>
                      <feMergeNode in="blur" />
                      <feMergeNode in="SourceGraphic" />
                    </feMerge>
                  </filter>
                </defs>

                {graph.edges.map((edge) => {
                  if (currentStep < edge.callStep) return null

                  const child = graph.nodes[edge.fromId]
                  const parent = graph.nodes[edge.toId]
                  if (
                    !child ||
                    !parent ||
                    !visibleNodeIds.has(edge.fromId) ||
                    !visibleNodeIds.has(edge.toId)
                  ) {
                    return null
                  }

                  const resolved =
                    edge.returnStep !== -1 && currentStep >= edge.returnStep
                  const isCurrentCall = currentStep === edge.callStep
                  const isCurrentReturn = currentStep === edge.returnStep
                  const callGeometry = getEdgeGeometry(
                    parent.coord,
                    child.coord,
                    nodeRadius
                  )
                  const returnGeometry = getEdgeGeometry(
                    child.coord,
                    parent.coord,
                    nodeRadius
                  )
                  const callPath = getBezierPath(
                    callGeometry.startX,
                    callGeometry.startY,
                    callGeometry.endX,
                    callGeometry.endY
                  )
                  const returnPath = getBezierPath(
                    returnGeometry.startX,
                    returnGeometry.startY,
                    returnGeometry.endX,
                    returnGeometry.endY
                  )
                  const isStraightEdge = isNearlyStraightEdge(
                    parent.coord,
                    child.coord,
                    nodeRadius
                  )
                  const baseEdgeStrokeWidth = isStraightEdge ? 3 : 2
                  const activeEdgeStrokeWidth = isStraightEdge ? 4 : 3

                  return (
                    <React.Fragment key={edge.id}>
                      {!resolved && (
                        <g>
                          <path
                            d={callPath}
                            stroke={
                              isCurrentCall
                                ? canvasTheme.activeEdge
                                : canvasTheme.callEdge
                            }
                            strokeWidth={
                              isCurrentCall
                                ? activeEdgeStrokeWidth
                                : baseEdgeStrokeWidth
                            }
                            strokeLinecap="round"
                            fill="none"
                            markerEnd={
                              isCurrentCall
                                ? "url(#tree-arrow-active)"
                                : "url(#tree-arrow)"
                            }
                            style={{
                              color: isCurrentCall
                                ? canvasTheme.activeEdge
                                : canvasTheme.callEdge,
                            }}
                          />
                          {isCurrentCall && (
                            <path
                              d={callPath}
                              stroke="rgb(14 165 233)"
                              strokeWidth={activeEdgeStrokeWidth}
                              strokeLinecap="round"
                              fill="none"
                              strokeDasharray="10 8"
                              className="recviz-edge-flow"
                              filter="url(#edge-glow)"
                            />
                          )}
                        </g>
                      )}

                      {resolved && (
                        <g>
                          <path
                            d={returnPath}
                            stroke={
                              isCurrentReturn
                                ? canvasTheme.activeEdge
                                : canvasTheme.returnEdge
                            }
                            strokeWidth={
                              isCurrentReturn
                                ? activeEdgeStrokeWidth
                                : baseEdgeStrokeWidth
                            }
                            strokeLinecap="round"
                            fill="none"
                            markerEnd={
                              isCurrentReturn
                                ? "url(#tree-arrow-active)"
                                : "url(#tree-arrow)"
                            }
                            style={{
                              color: isCurrentReturn
                                ? canvasTheme.activeEdge
                                : canvasTheme.returnEdge,
                            }}
                          />
                          {isCurrentReturn && (
                            <path
                              d={returnPath}
                              stroke="rgb(14 165 233)"
                              strokeWidth={activeEdgeStrokeWidth}
                              strokeLinecap="round"
                              fill="none"
                              strokeDasharray="10 8"
                              className="recviz-edge-flow"
                              filter="url(#edge-glow)"
                            />
                          )}
                          {edge.label && (
                            <g>
                              <rect
                                x={returnGeometry.labelX - edgeLabelSize * 1.2}
                                y={returnGeometry.labelY - edgeLabelSize * 0.75}
                                width={edgeLabelSize * 2.4}
                                height={edgeLabelSize * 1.4}
                                rx={edgeLabelSize * 0.35}
                                fill="color-mix(in oklab, var(--card) 90%, transparent)"
                                stroke="color-mix(in oklab, var(--border) 60%, transparent)"
                                strokeWidth="1"
                              />
                              <text
                                x={returnGeometry.labelX}
                                y={returnGeometry.labelY + edgeLabelSize * 0.05}
                                textAnchor="middle"
                                dominantBaseline="middle"
                                className="fill-current font-semibold"
                                style={{
                                  fontSize: `${edgeLabelSize * 1.5}px`,
                                  fill: isCurrentReturn
                                    ? canvasTheme.activeEdge
                                    : canvasTheme.returnEdge,
                                }}
                              >
                                {edge.label}
                              </text>
                            </g>
                          )}
                        </g>
                      )}
                    </React.Fragment>
                  )
                })}
              </svg>

              <TooltipProvider>
                {trace.nodes.map((node) => {
                  const graphNode = graph.nodes[node.id]
                  if (!graphNode || !visibleNodeIds.has(node.id)) return null

                  const tone = getNodeTone(node)
                  const isCurrent = graphNode.times.includes(currentStep)
                  const displayValue = getNodeDisplayValue(
                    node,
                    graphNode.argsLabel
                  )
                  const displayLength = displayValue.length
                  const toneLabel =
                    tone === "memoized"
                      ? "Memoized"
                      : tone === "base"
                        ? "Base case"
                        : "Recursive call"

                  const borderColor =
                    tone === "memoized"
                      ? canvasTheme.memoizedBorder
                      : tone === "base"
                        ? canvasTheme.baseBorder
                        : canvasTheme.recursiveBorder

                  return (
                    <Tooltip key={node.id}>
                      <TooltipTrigger asChild>
                        <button
                          data-node-button="true"
                          type="button"
                          onClick={() => onNodeClick(node)}
                          aria-label={getNodeAriaLabel(
                            node,
                            toneLabel,
                            isCurrent
                          )}
                          className={cn(
                            "absolute flex items-center justify-center rounded-full transition-all duration-200",
                            isCurrent
                              ? "recviz-node-active z-10 scale-[1.06]"
                              : "hover:scale-[1.04]"
                          )}
                          style={{
                            left: graphNode.coord[0] - nodeRadius,
                            top: graphNode.coord[1] - nodeRadius,
                            width: nodeDiameter,
                            height: nodeDiameter,
                            borderWidth: nodeBorderWidth,
                            color: isCurrent
                              ? "#ffffff"
                              : canvasTheme.primaryText,
                            backgroundColor: isCurrent
                              ? canvasTheme.currentNodeBackground
                              : canvasTheme.nodeBackground,
                            borderColor,
                            boxShadow: isCurrent
                              ? canvasTheme.activeNodeShadow.replace(
                                  "VAR_RING",
                                  `${nodeRingWidth}px`
                                )
                              : `0 4px 12px color-mix(in oklab, ${borderColor} 20%, transparent), ${canvasTheme.nodeShadow}`,
                          }}
                        >
                          <span
                            className="leading-none font-semibold"
                            style={{
                              fontSize:
                                displayLength <= 2
                                  ? `${nodeFontSize.large}px`
                                  : displayLength === 3
                                    ? `${nodeFontSize.medium}px`
                                    : `${nodeFontSize.small}px`,
                            }}
                          >
                            {displayValue}
                          </span>
                        </button>
                      </TooltipTrigger>
                      <TooltipContent
                        side="top"
                        className="bg-background dark:bg-foreground dark:text-background text-foreground border shadow-lg"
                        arrowClassName="bg-background dark:bg-foreground dark:fill-foreground fill-background"
                      >
                        <div className="space-y-2.5 p-3">
                          <div className="flex flex-wrap items-center gap-1.5">
                            <span className="font-semibold">
                              {node.functionName}
                            </span>
                            <span
                              className={cn(
                                "rounded border px-1.5 py-0.5 text-[10px] font-medium",
                                tone === "memoized" &&
                                  "border-chart-2 bg-chart-2/20 text-chart-2 dark:bg-chart-2/25",
                                tone === "base" &&
                                  "bg-secondary text-secondary-foreground",
                                tone === "recursive" &&
                                  "bg-muted/25 border-muted-foreground/25"
                              )}
                            >
                              {toneLabel}
                            </span>
                          </div>
                          <div className="space-y-1 text-xs">
                            <div>
                              Arguments:{" "}
                              <code className="rounded border px-1 py-0.5 font-mono text-[11px] break-all">
                                {formatNodeValue(node.arguments)}
                              </code>
                            </div>
                            <div>
                              Return:{" "}
                              <code className="rounded border px-1 py-0.5 font-mono text-[11px] break-all">
                                {node.returnValue !== null &&
                                node.returnValue !== undefined
                                  ? formatNodeValue(node.returnValue)
                                  : "pending"}
                              </code>
                            </div>
                          </div>
                          <div className="border-border/60 grid grid-cols-2 gap-1.5 border-t pt-2 text-[10px]">
                            <p>Depth</p>
                            <p className="font-medium">{node.depth}</p>
                            <p>Execution</p>
                            <div className="font-medium">
                              {node.executionOrder + 1}
                            </div>
                            <p>Child calls</p>
                            <p className="font-medium">
                              {node.children.length}
                            </p>
                          </div>
                        </div>
                      </TooltipContent>
                    </Tooltip>
                  )
                })}
              </TooltipProvider>
            </div>
          </div>
        </div>
      </div>
    </div>
  )
}

function getEdgeGeometry(
  from: [number, number],
  to: [number, number],
  nodeRadius: number
) {
  const dx = to[0] - from[0]
  const dy = to[1] - from[1]
  const length = Math.max(Math.hypot(dx, dy), 1)
  const ux = dx / length
  const uy = dy / length

  const startX = from[0] + ux * nodeRadius
  const startY = from[1] + uy * nodeRadius
  const endX = to[0] - ux * nodeRadius
  const endY = to[1] - uy * nodeRadius
  const midX = (startX + endX) / 2
  const midY = (startY + endY) / 2

  return {
    startX,
    startY,
    endX,
    endY,
    labelX: midX - uy * 20,
    labelY: midY + ux * 20,
  }
}

function isNearlyStraightEdge(
  from: [number, number],
  to: [number, number],
  nodeRadius: number
) {
  return Math.abs(to[0] - from[0]) <= nodeRadius * 0.6
}

function getDistance(
  firstPoint: { x: number; y: number },
  secondPoint: { x: number; y: number }
) {
  return Math.hypot(secondPoint.x - firstPoint.x, secondPoint.y - firstPoint.y)
}

function getNodeDisplayValue(node: RecursionNode, argsLabel: string) {
  if (node.arguments.length === 1) {
    const arg = node.arguments[0]
    if (Array.isArray(arg)) return stripQuotes(formatNodeValue(arg))
    return stripQuotes(summarizeNodeValue(arg, 6))
  }

  if (node.arguments.length > 1) {
    return stripQuotes(formatNodeValue(node.arguments))
  }

  if (node.arguments.length === 0) {
    return node.functionName.slice(0, 2).toUpperCase()
  }

  return argsLabel
}

function stripQuotes(value: string) {
  return value.startsWith('"') && value.endsWith('"')
    ? value.slice(1, -1)
    : value
}

function clamp(value: number, min: number, max: number) {
  return Math.min(Math.max(value, min), max)
}

function lerp(min: number, max: number, amount: number) {
  return min + (max - min) * amount
}

function getNodeFontSize(nodeDiameter: number) {
  return {
    large: Math.round(nodeDiameter * 0.56),
    medium: Math.round(nodeDiameter * 0.44),
    small: Math.round(nodeDiameter * 0.3),
  }
}

function getNodeAriaLabel(
  node: RecursionNode,
  toneLabel: string,
  isCurrent: boolean
) {
  const args = formatNodeValue(node.arguments)
  const returnValue =
    node.returnValue !== null && node.returnValue !== undefined
      ? formatNodeValue(node.returnValue)
      : "pending"
  const currentSuffix = isCurrent ? " Current step." : ""

  return `${node.functionName}. ${toneLabel}. Arguments ${args}. Return value ${returnValue}. Depth ${node.depth}. Execution ${node.executionOrder + 1}.${currentSuffix}`
}

function buildExportSvg({
  graph,
  trace,
  currentStep,
  nodeRadius,
  nodeDiameter,
  nodeBorderWidth,
  nodeFontSize,
  edgeLabelSize,
  visibleNodeIds,
}: {
  graph: NonNullable<ReturnType<typeof buildViewerGraph>>
  trace: ExecutionTrace
  currentStep: number
  nodeRadius: number
  nodeDiameter: number
  nodeBorderWidth: number
  nodeFontSize: ReturnType<typeof getNodeFontSize>
  edgeLabelSize: number
  visibleNodeIds: Set<string>
}) {
  const header = `<?xml version="1.0" encoding="UTF-8"?>`
  const markers = [
    `<marker id="tree-arrow-export" markerWidth="10" markerHeight="10" refX="8" refY="5" orient="auto" markerUnits="strokeWidth">`,
    `<path d="M 0 0 L 10 5 L 0 10 z" fill="currentColor" />`,
    `</marker>`,
    `<marker id="tree-arrow-export-active" markerWidth="10" markerHeight="10" refX="8" refY="5" orient="auto" markerUnits="strokeWidth">`,
    `<path d="M 0 0 L 10 5 L 0 10 z" fill="${SVG_EXPORT_THEME.activeEdge}" />`,
    `</marker>`,
  ].join("")

  const edgesMarkup = graph.edges
    .map((edge) => {
      if (currentStep < edge.callStep) return ""

      const child = graph.nodes[edge.fromId]
      const parent = graph.nodes[edge.toId]
      if (
        !child ||
        !parent ||
        !visibleNodeIds.has(edge.fromId) ||
        !visibleNodeIds.has(edge.toId)
      ) {
        return ""
      }

      const resolved = edge.returnStep !== -1 && currentStep >= edge.returnStep
      const isCurrentCall = currentStep === edge.callStep
      const isCurrentReturn = currentStep === edge.returnStep
      const callGeometry = getEdgeGeometry(
        parent.coord,
        child.coord,
        nodeRadius
      )
      const returnGeometry = getEdgeGeometry(
        child.coord,
        parent.coord,
        nodeRadius
      )
      const callPath = getBezierPath(
        callGeometry.startX,
        callGeometry.startY,
        callGeometry.endX,
        callGeometry.endY
      )
      const returnPath = getBezierPath(
        returnGeometry.startX,
        returnGeometry.startY,
        returnGeometry.endX,
        returnGeometry.endY
      )
      const isStraightEdge = isNearlyStraightEdge(
        parent.coord,
        child.coord,
        nodeRadius
      )
      const baseEdgeStrokeWidth = isStraightEdge ? 3 : 2
      const activeEdgeStrokeWidth = isStraightEdge ? 4 : 3

      if (!resolved) {
        const stroke = isCurrentCall
          ? SVG_EXPORT_THEME.activeEdge
          : SVG_EXPORT_THEME.callEdge
        return [
          `<path d="${callPath}" stroke="${stroke}" stroke-width="${isCurrentCall ? activeEdgeStrokeWidth : baseEdgeStrokeWidth}" stroke-linecap="round" fill="none" marker-end="${isCurrentCall ? "url(#tree-arrow-export-active)" : "url(#tree-arrow-export)"}" color="${stroke}" />`,
        ].join("")
      }

      const stroke = isCurrentReturn
        ? SVG_EXPORT_THEME.activeEdge
        : SVG_EXPORT_THEME.returnEdge
      const labelMarkup = edge.label
        ? [
            `<rect x="${returnGeometry.labelX - edgeLabelSize * 1.2}" y="${returnGeometry.labelY - edgeLabelSize * 0.75}" width="${edgeLabelSize * 2.4}" height="${edgeLabelSize * 1.4}" rx="${edgeLabelSize * 0.35}" fill="${SVG_EXPORT_THEME.labelBackground}" stroke="${SVG_EXPORT_THEME.labelBorder}" stroke-width="1" />`,
            `<text x="${returnGeometry.labelX}" y="${returnGeometry.labelY + edgeLabelSize * 0.05}" text-anchor="middle" dominant-baseline="middle" font-family="ui-sans-serif, system-ui, sans-serif" font-weight="600" font-size="${edgeLabelSize * 1.5}" fill="${stroke}">${escapeXml(edge.label)}</text>`,
          ].join("")
        : ""

      return [
        `<path d="${returnPath}" stroke="${stroke}" stroke-width="${isCurrentReturn ? activeEdgeStrokeWidth : baseEdgeStrokeWidth}" stroke-linecap="round" fill="none" marker-end="${isCurrentReturn ? "url(#tree-arrow-export-active)" : "url(#tree-arrow-export)"}" color="${stroke}" />`,
        labelMarkup,
      ].join("")
    })
    .join("")

  const nodesMarkup = trace.nodes
    .map((node) => {
      const graphNode = graph.nodes[node.id]
      if (!graphNode || !visibleNodeIds.has(node.id)) return ""

      const tone = getNodeTone(node)
      const isCurrent = graphNode.times.includes(currentStep)
      const displayValue = getNodeDisplayValue(node, graphNode.argsLabel)
      const displayLength = displayValue.length
      const borderColor =
        tone === "memoized"
          ? SVG_EXPORT_THEME.memoizedBorder
          : tone === "base"
            ? SVG_EXPORT_THEME.baseBorder
            : SVG_EXPORT_THEME.recursiveBorder
      const fontSize =
        displayLength <= 2
          ? nodeFontSize.large
          : displayLength === 3
            ? nodeFontSize.medium
            : nodeFontSize.small

      return [
        `<g data-recviz-node="true" data-node-tone="${tone}" transform="translate(${graphNode.coord[0]} ${graphNode.coord[1]})">`,
        `<circle r="${nodeDiameter / 2}" fill="${isCurrent ? SVG_EXPORT_THEME.currentNodeBackground : SVG_EXPORT_THEME.nodeBackground}" stroke="${borderColor}" stroke-width="${nodeBorderWidth}" />`,
        `<text x="0" y="0" text-anchor="middle" dominant-baseline="middle" font-family="ui-sans-serif, system-ui, sans-serif" font-weight="700" font-size="${fontSize}" fill="${isCurrent ? SVG_EXPORT_THEME.currentNodeText : SVG_EXPORT_THEME.nodeText}">${escapeXml(displayValue)}</text>`,
        `</g>`,
      ].join("")
    })
    .join("")

  return [
    header,
    `<svg xmlns="http://www.w3.org/2000/svg" width="${graph.bottomRight[0]}" height="${graph.bottomRight[1]}" viewBox="0 0 ${graph.bottomRight[0]} ${graph.bottomRight[1]}" fill="none">`,
    `<defs>${markers}</defs>`,
    `<rect data-recviz-background="true" width="${graph.bottomRight[0]}" height="${graph.bottomRight[1]}" fill="${SVG_EXPORT_THEME.background}" />`,
    edgesMarkup,
    nodesMarkup,
    `</svg>`,
    ``,
  ].join("\n")
}

function escapeXml(value: string) {
  return value
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&apos;")
}
