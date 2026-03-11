"use client"

import React, { useEffect, useEffectEvent, useRef, useState } from "react"
import {
  ChevronLeft,
  ChevronRight,
  ChevronsLeft,
  ChevronsRight,
} from "lucide-react"

import {
  buildViewerGraph,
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
    stageBackground:
      "radial-gradient(circle at top, rgb(14 165 233 / 0.18), transparent 22%), linear-gradient(180deg, color-mix(in oklab, var(--card) 88%, var(--background)) 0%, var(--background) 100%)",
    headerBackground: "color-mix(in oklab, var(--card) 76%, transparent)",
    border: "color-mix(in oklab, var(--border) 88%, transparent)",
    primaryText: "var(--foreground)",
    secondaryText: "color-mix(in oklab, var(--foreground) 62%, transparent)",
    callEdge: "color-mix(in oklab, var(--foreground) 42%, transparent)",
    returnEdge: "color-mix(in oklab, var(--foreground) 82%, transparent)",
    activeEdge: "rgb(14 165 233)",
    nodeBackground: "color-mix(in oklab, var(--card) 82%, var(--background))",
    currentNodeBackground: "rgb(14 165 233)",
    memoizedBorder: "var(--chart-2)",
    baseBorder: "color-mix(in oklab, var(--foreground) 72%, var(--background))",
    recursiveBorder:
      "color-mix(in oklab, var(--foreground) 56%, var(--background))",
    nodeShadow:
      "0 18px 28px color-mix(in oklab, var(--foreground) 14%, transparent)",
    activeNodeShadow:
      "0 0 0 1px color-mix(in oklab, rgb(14 165 233) 22%, transparent), 0 0 0 VAR_RING rgb(14 165 233 / 0.24), 0 20px 30px rgb(14 165 233 / 0.18)",
    labelStroke: "var(--background)",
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

  return (
    <div
      className="relative flex h-full flex-col overflow-hidden transition-colors"
      style={{
        background: canvasTheme.stageBackground,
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
              value={[currentStep]}
              min={0}
              max={maxTime}
              step={1}
              onValueChange={(value) => onStepChange(value[0] ?? 0)}
              className="recviz-stepper"
            />
          </div>
          <div className="grid grid-cols-4 gap-2 sm:hidden">
            <Button
              type="button"
              variant="ghost"
              size="icon"
              className={`h-9 w-full ${STEPPER_BUTTON_CLASS}`}
              onClick={() => onStepChange(0)}
              disabled={currentStep <= 0}
              aria-label="Go to first step"
            >
              <ChevronsLeft className="size-4" />
            </Button>
            <Button
              type="button"
              variant="ghost"
              size="icon"
              className={`h-9 w-full ${STEPPER_BUTTON_CLASS}`}
              onClick={() => onStepChange(Math.max(0, currentStep - 1))}
              disabled={currentStep <= 0}
              aria-label="Go to previous step"
            >
              <ChevronLeft className="size-4" />
            </Button>
            <Button
              type="button"
              variant="ghost"
              size="icon"
              className={`h-9 w-full ${STEPPER_BUTTON_CLASS}`}
              onClick={() => onStepChange(Math.min(maxTime, currentStep + 1))}
              disabled={currentStep >= maxTime}
              aria-label="Go to next step"
            >
              <ChevronRight className="size-4" />
            </Button>
            <Button
              type="button"
              variant="ghost"
              size="icon"
              className={`h-9 w-full ${STEPPER_BUTTON_CLASS}`}
              onClick={() => onStepChange(maxTime)}
              disabled={currentStep >= maxTime}
              aria-label="Go to last step"
            >
              <ChevronsRight className="size-4" />
            </Button>
          </div>

          <div className="hidden items-center gap-2 sm:flex">
            <Button
              type="button"
              variant="ghost"
              size="icon"
              className={`size-8 ${STEPPER_BUTTON_CLASS}`}
              onClick={() => onStepChange(0)}
              disabled={currentStep <= 0}
              aria-label="Go to first step"
            >
              <ChevronsLeft className="size-4" />
            </Button>
            <Button
              type="button"
              variant="ghost"
              size="icon"
              className={`size-8 ${STEPPER_BUTTON_CLASS}`}
              onClick={() => onStepChange(Math.max(0, currentStep - 1))}
              disabled={currentStep <= 0}
              aria-label="Go to previous step"
            >
              <ChevronLeft className="size-4" />
            </Button>
            <div className="min-w-0 flex-1 px-1">
              <Slider
                value={[currentStep]}
                min={0}
                max={maxTime}
                step={1}
                onValueChange={(value) => onStepChange(value[0] ?? 0)}
                className="recviz-stepper"
              />
            </div>
            <Button
              type="button"
              variant="ghost"
              size="icon"
              className={`size-8 ${STEPPER_BUTTON_CLASS}`}
              onClick={() => onStepChange(Math.min(maxTime, currentStep + 1))}
              disabled={currentStep >= maxTime}
              aria-label="Go to next step"
            >
              <ChevronRight className="size-4" />
            </Button>
            <Button
              type="button"
              variant="ghost"
              size="icon"
              className={`size-8 ${STEPPER_BUTTON_CLASS}`}
              onClick={() => onStepChange(maxTime)}
              disabled={currentStep >= maxTime}
              aria-label="Go to last step"
            >
              <ChevronsRight className="size-4" />
            </Button>
          </div>
        </div>

        <div className="mt-4 space-y-2 text-center">
          <div className="font-mono text-xs font-semibold wrap-break-word sm:text-sm">
            {currentLog}
          </div>
        </div>
      </div>

      <div
        ref={onViewportElementChange}
        className={cn(
          "relative flex-1 touch-none overflow-hidden",
          isDragging ? "cursor-grabbing" : "cursor-grab"
        )}
        onPointerDown={handlePointerDown}
        onPointerMove={handlePointerMove}
        onPointerUp={handlePointerEnd}
        onPointerCancel={handlePointerEnd}
      >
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

                  return (
                    <React.Fragment key={edge.id}>
                      {!resolved && (
                        <g
                          style={{
                            color: isCurrentCall
                              ? canvasTheme.activeEdge
                              : canvasTheme.callEdge,
                          }}
                        >
                          <path
                            d={`M ${callGeometry.startX} ${callGeometry.startY} L ${callGeometry.endX} ${callGeometry.endY}`}
                            stroke="currentColor"
                            strokeWidth={isCurrentCall ? 3.5 : 2.5}
                            strokeLinecap="round"
                            fill="none"
                            markerEnd="url(#tree-arrow)"
                          />
                        </g>
                      )}

                      {resolved && (
                        <g
                          style={{
                            color: isCurrentReturn
                              ? canvasTheme.activeEdge
                              : canvasTheme.returnEdge,
                          }}
                        >
                          <path
                            d={`M ${returnGeometry.startX} ${returnGeometry.startY} L ${returnGeometry.endX} ${returnGeometry.endY}`}
                            stroke="currentColor"
                            strokeWidth={isCurrentReturn ? 3.5 : 2.5}
                            strokeLinecap="round"
                            fill="none"
                            markerEnd="url(#tree-arrow)"
                          />
                          {edge.label && (
                            <text
                              x={returnGeometry.labelX}
                              y={returnGeometry.labelY}
                              textAnchor="middle"
                              className="fill-current font-semibold"
                              paintOrder="stroke"
                              stroke={canvasTheme.labelStroke}
                              strokeWidth="6"
                              style={{ fontSize: `${edgeLabelSize}px` }}
                            >
                              {edge.label}
                            </text>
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
                  const tooltipText = `${node.functionName}(${graphNode.argsLabel}) -> ${
                    node.returnValue !== null && node.returnValue !== undefined
                      ? summarizeNodeValue(node.returnValue, 24)
                      : "pending"
                  }`

                  return (
                    <Tooltip key={node.id}>
                      <TooltipTrigger asChild>
                        <button
                          data-node-button="true"
                          type="button"
                          onClick={() => onNodeClick(node)}
                          className={cn(
                            "absolute flex items-center justify-center rounded-full transition-all duration-200",
                            isCurrent
                              ? "z-10 scale-[1.04]"
                              : "hover:scale-[1.03]"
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
                            borderColor:
                              tone === "memoized"
                                ? canvasTheme.memoizedBorder
                                : tone === "base"
                                  ? canvasTheme.baseBorder
                                  : canvasTheme.recursiveBorder,
                            boxShadow: isCurrent
                              ? canvasTheme.activeNodeShadow.replace(
                                  "VAR_RING",
                                  `${nodeRingWidth}px`
                                )
                              : canvasTheme.nodeShadow,
                          }}
                        >
                          <span
                            className="leading-none font-semibold tracking-tight"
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
                      <TooltipContent side="top" sideOffset={8}>
                        {tooltipText}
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

function getDistance(
  firstPoint: { x: number; y: number },
  secondPoint: { x: number; y: number }
) {
  return Math.hypot(secondPoint.x - firstPoint.x, secondPoint.y - firstPoint.y)
}

function getNodeDisplayValue(node: RecursionNode, argsLabel: string) {
  if (node.arguments.length === 1) {
    return stripQuotes(summarizeNodeValue(node.arguments[0], 6))
  }

  if (node.arguments.length > 1) {
    return compactArgsLabel(argsLabel)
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

function compactArgsLabel(argsLabel: string) {
  const compact = argsLabel.replace(/\s+/g, "")
  if (compact.length <= 10) {
    return stripQuotes(compact)
  }

  const parts = compact.split(",")
  const shortened = parts
    .slice(0, 2)
    .map((part) => stripQuotes(part.length > 4 ? `${part.slice(0, 4)}…` : part))
    .join(",")

  return shortened.length <= 10 ? shortened : `${shortened.slice(0, 9)}…`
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
