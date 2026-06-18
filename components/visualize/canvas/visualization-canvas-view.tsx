"use client"

import type {
    CanvasBackgroundStyle,
    CanvasViewportCommand,
} from "@/types/app"
import type { ExecutionTrace, RecursionNode } from "@/utils"
import {
    buildExportSvg,
    buildStructuredTraceExport,
    buildViewerGraph,
    clamp,
    getDistance,
    getNodeFontSize,
    lerp,
} from "@/utils"
import { useTheme } from "next-themes"
import * as React from "react"

import { cn } from "@/lib/utils"

import { useReducedMotion } from "../hooks/use-reduced-motion"
import { CanvasGraph } from "./canvas-graph"
import { CanvasHeader } from "./canvas-header"

const NODE_DIAMETER_MIN = 52
const NODE_DIAMETER_MAX = 86
const MIN_ZOOM = 0.7
const MAX_ZOOM = 2.75
const INERTIA_DAMPING = 0.92
const INERTIA_MIN_SPEED = 0.02
const DRAG_CLICK_THRESHOLD = 6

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
  showHeader?: boolean
  showGridPattern?: boolean
  backgroundStyle?: CanvasBackgroundStyle
  readOnly?: boolean
  viewportCommand?: CanvasViewportCommand | null
  onReplay?: () => void
  onNodeClick: (node: RecursionNode) => void
  onStepChange: (step: number) => void
}

export function VisualizationCanvasView({
  viewportElement,
  onViewportElementChange,
  viewportSize,
  isCompactViewport,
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
}: VisualizationCanvasViewProps) {
  const { resolvedTheme } = useTheme()
  const isDark = resolvedTheme === "dark"
  const prefersReducedMotion = useReducedMotion()
  const transformFrameRef = React.useRef<number | null>(null)
  const inertiaFrameRef = React.useRef<number | null>(null)
  const activePointersRef = React.useRef(
    new Map<number, { x: number; y: number }>()
  )
  const velocityRef = React.useRef({ x: 0, y: 0 })
  const suppressNodeClickRef = React.useRef(false)
  const lastDragSampleRef = React.useRef<{
    x: number
    y: number
    timeStamp: number
  } | null>(null)
  const dragRef = React.useRef<{
    pointerId: number
    startX: number
    startY: number
    panStartX: number
    panStartY: number
  } | null>(null)
  const pendingNodePressRef = React.useRef<{
    pointerId: number
    nodeId: string
    startX: number
    startY: number
  } | null>(null)
  const pinchRef = React.useRef<{
    distance: number
    zoom: number
    anchorX: number
    anchorY: number
    panStartX: number
    panStartY: number
  } | null>(null)
  const [viewTransform, setViewTransform] = React.useState(() => ({
    zoom: 1,
    pan: { x: 0, y: 0 },
  }))
  const viewTransformRef = React.useRef(viewTransform)
  const [isDragging, setIsDragging] = React.useState(false)
  const canvasTheme = React.useMemo(
    () => ({
      isDark,
      headerBackground: "color-mix(in oklab, var(--card) 80%, transparent)",
      border: "color-mix(in oklab, var(--border) 88%, transparent)",
      primaryText: "var(--foreground)",
      secondaryText: "color-mix(in oklab, var(--foreground) 62%, transparent)",
      callEdge: "color-mix(in oklab, var(--foreground) 28%, transparent)",
      returnEdge: "color-mix(in oklab, var(--foreground) 70%, transparent)",
      activeEdge: "var(--primary)",
      nodeBackground: isDark
        ? "color-mix(in oklab, white 10%, color-mix(in oklab, var(--card) 82%, rgb(15 23 42)))"
        : "color-mix(in oklab, var(--card) 78%, color-mix(in oklab, var(--foreground) 12%, var(--background)))",
      currentNodeBackground: isDark ? "rgb(3 105 161)" : "rgb(14 165 233)",
      memoizedBorder: isDark
        ? "color-mix(in oklab, var(--chart-2) 88%, white)"
        : "var(--chart-2)",
      baseBorder: isDark
        ? "color-mix(in oklab, white 42%, var(--foreground))"
        : "color-mix(in oklab, var(--foreground) 78%, var(--background))",
      recursiveBorder: isDark
        ? "color-mix(in oklab, white 24%, var(--foreground))"
        : "color-mix(in oklab, var(--foreground) 66%, var(--background))",
      nodeShadow: isDark
        ? "0 12px 28px rgb(0 0 0 / 0.42), 0 3px 8px rgb(15 23 42 / 0.34)"
        : "0 8px 20px color-mix(in oklab, var(--background) 56%, transparent), 0 2px 6px color-mix(in oklab, var(--foreground) 14%, transparent)",
      activeNodeShadow: isDark
        ? "0 0 0 1px rgb(56 189 248 / 0.3), 0 0 0 VAR_RING rgb(14 165 233 / 0.34), 0 10px 28px rgb(14 165 233 / 0.22), 0 18px 34px rgb(2 6 23 / 0.34)"
        : "0 0 0 1px color-mix(in oklab, rgb(14 165 233) 22%, transparent), 0 0 0 VAR_RING rgb(14 165 233 / 0.28), 0 8px 24px rgb(14 165 233 / 0.25), 0 20px 30px rgb(14 165 233 / 0.12)",
      labelStroke: "var(--background)",
      dotGridColor: isDark
        ? "color-mix(in oklab, white 10%, transparent)"
        : "color-mix(in oklab, var(--foreground) 6%, transparent)",
    }),
    [isDark]
  )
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
  const graph = React.useMemo(() => buildViewerGraph(trace), [trace])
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
  const { zoom, pan } = viewTransform
  const effectiveScale = baseScale * zoom
  const graphBottomRight = graph?.bottomRight ?? [0, 0]
  const scaledWidth = graphBottomRight[0] * effectiveScale
  const scaledHeight = graphBottomRight[1] * effectiveScale
  const timelineLabelId = "recviz-timeline-label"
  const canvasDescriptionId = "recviz-canvas-description"
  const canvasKeyboardHelpId = "recviz-canvas-keyboard-help"

  const stopInertia = React.useCallback(() => {
    if (inertiaFrameRef.current !== null) {
      cancelAnimationFrame(inertiaFrameRef.current)
      inertiaFrameRef.current = null
    }
    velocityRef.current = { x: 0, y: 0 }
    lastDragSampleRef.current = null
  }, [])

  const scheduleTransform = React.useCallback(
    (nextZoom: number, nextPan: { x: number; y: number }) => {
      viewTransformRef.current = {
        zoom: nextZoom,
        pan: nextPan,
      }

      if (transformFrameRef.current !== null) {
        return
      }

      transformFrameRef.current = requestAnimationFrame(() => {
        transformFrameRef.current = null
        setViewTransform(viewTransformRef.current)
      })
    },
    []
  )

  const getViewportAnchor = React.useCallback(
    () => ({
      x: viewportSize.width / 2,
      y: isCompactViewport ? viewportPadding : viewportSize.height / 2,
    }),
    [
      isCompactViewport,
      viewportPadding,
      viewportSize.height,
      viewportSize.width,
    ]
  )

  const getRelativeViewportPoint = React.useCallback(
    (clientX: number, clientY: number) => {
      if (!viewportElement) {
        return getViewportAnchor()
      }

      const rect = viewportElement.getBoundingClientRect()

      return {
        x: clientX - rect.left,
        y: clientY - rect.top,
      }
    },
    [getViewportAnchor, viewportElement]
  )

  const getAnchoredPan = React.useCallback(
    (
      focalPoint: { x: number; y: number },
      nextZoom: number,
      startZoom: number,
      startPan: { x: number; y: number }
    ) => {
      if (startZoom === nextZoom) {
        return startPan
      }

      const anchor = getViewportAnchor()
      const ratio = nextZoom / startZoom

      return {
        x: startPan.x * ratio + (focalPoint.x - anchor.x) * (1 - ratio),
        y: startPan.y * ratio + (focalPoint.y - anchor.y) * (1 - ratio),
      }
    },
    [getViewportAnchor]
  )

  const applyViewportAction = React.useCallback(
    (action: CanvasViewportCommand["action"]) => {
      stopInertia()

      if (action === "fit") {
        scheduleTransform(1, { x: 0, y: 0 })
        return
      }

      const focalPoint = getViewportAnchor()
      const { zoom: currentZoom, pan: currentPan } = viewTransformRef.current
      const zoomDelta = action === "zoom-in" ? 0.2 : -0.2
      const nextZoom = clamp(currentZoom + zoomDelta, MIN_ZOOM, MAX_ZOOM)
      const nextPan = getAnchoredPan(
        focalPoint,
        nextZoom,
        currentZoom,
        currentPan
      )

      scheduleTransform(nextZoom, nextPan)
    },
    [getAnchoredPan, getViewportAnchor, scheduleTransform, stopInertia]
  )

  React.useEffect(() => {
    if (!viewportCommand) return

    applyViewportAction(viewportCommand.action)
  }, [applyViewportAction, viewportCommand])

  const startInertia = React.useCallback(() => {
    if (prefersReducedMotion) {
      stopInertia()
      return
    }

    if (Math.hypot(velocityRef.current.x, velocityRef.current.y) < 0.08) {
      return
    }

    stopInertia()

    const tick = () => {
      const { zoom: currentZoom, pan: currentPan } = viewTransformRef.current
      const nextVelocity = {
        x: velocityRef.current.x * INERTIA_DAMPING,
        y: velocityRef.current.y * INERTIA_DAMPING,
      }

      if (
        Math.abs(nextVelocity.x) < INERTIA_MIN_SPEED &&
        Math.abs(nextVelocity.y) < INERTIA_MIN_SPEED
      ) {
        stopInertia()
        return
      }

      velocityRef.current = nextVelocity
      scheduleTransform(currentZoom, {
        x: currentPan.x + nextVelocity.x * 16,
        y: currentPan.y + nextVelocity.y * 16,
      })

      inertiaFrameRef.current = requestAnimationFrame(tick)
    }

    inertiaFrameRef.current = requestAnimationFrame(tick)
  }, [prefersReducedMotion, scheduleTransform, stopInertia])

  const handleWheel = React.useEffectEvent((event: WheelEvent) => {
    if (readOnly) {
      return
    }

    event.preventDefault()
    stopInertia()

    const focalPoint = getRelativeViewportPoint(event.clientX, event.clientY)
    const { zoom: currentZoom, pan: currentPan } = viewTransformRef.current
    const zoomDelta = event.deltaY < 0 ? 0.12 : -0.12
    const nextZoom = clamp(currentZoom + zoomDelta, MIN_ZOOM, MAX_ZOOM)
    const nextPan = getAnchoredPan(
      focalPoint,
      nextZoom,
      currentZoom,
      currentPan
    )

    scheduleTransform(nextZoom, nextPan)
  })

  React.useEffect(() => {
    const onWheel = (event: WheelEvent) => {
      handleWheel(event)
    }

    if (!viewportElement || readOnly) return

    viewportElement.addEventListener("wheel", onWheel, { passive: false })

    return () => {
      viewportElement.removeEventListener("wheel", onWheel)
    }
  }, [readOnly, viewportElement])

  React.useEffect(() => {
    return () => {
      if (transformFrameRef.current !== null) {
        cancelAnimationFrame(transformFrameRef.current)
      }

      if (inertiaFrameRef.current !== null) {
        cancelAnimationFrame(inertiaFrameRef.current)
      }
    }
  }, [])

  const maxTime = Math.max(graph?.maxTime ?? 0, 0)
  const visibleNodeIds = React.useMemo(
    () =>
      new Set(
        Object.values(graph?.nodes ?? {})
          .filter((node) => node.times.some((time) => time <= currentStep))
          .map((node) => node.id)
      ),
    [currentStep, graph]
  )
  const currentLog = graph
    ? graph.logs[currentStep] || graph.logs[graph.logs.length - 1] || "Ready"
    : "Ready"
  const nodeById = React.useMemo(
    () => new Map(trace.nodes.map((node) => [node.id, node])),
    [trace.nodes]
  )

  const handlePointerDown = (event: React.PointerEvent<HTMLDivElement>) => {
    if (readOnly) {
      return
    }

    stopInertia()
    suppressNodeClickRef.current = false
    activePointersRef.current.set(event.pointerId, {
      x: event.clientX,
      y: event.clientY,
    })

    const target = event.target as HTMLElement | null
    const nodeButton = target?.closest("[data-node-id]") as HTMLElement | null
    const nodeId = nodeButton?.dataset.nodeId

    pendingNodePressRef.current = nodeId
      ? {
          pointerId: event.pointerId,
          nodeId,
          startX: event.clientX,
          startY: event.clientY,
        }
      : null

    event.currentTarget.setPointerCapture(event.pointerId)

    if (activePointersRef.current.size === 1) {
      const currentPan = viewTransformRef.current.pan

      dragRef.current = {
        pointerId: event.pointerId,
        startX: event.clientX,
        startY: event.clientY,
        panStartX: currentPan.x,
        panStartY: currentPan.y,
      }
      lastDragSampleRef.current = {
        x: event.clientX,
        y: event.clientY,
        timeStamp: event.timeStamp,
      }
      velocityRef.current = { x: 0, y: 0 }
      pinchRef.current = null
      setIsDragging(true)
      return
    }

    if (activePointersRef.current.size === 2) {
      const [firstPoint, secondPoint] = Array.from(
        activePointersRef.current.values()
      )
      const anchorPoint = getRelativeViewportPoint(
        (firstPoint.x + secondPoint.x) / 2,
        (firstPoint.y + secondPoint.y) / 2
      )
      const { zoom: currentZoom, pan: currentPan } = viewTransformRef.current

      pinchRef.current = {
        distance: getDistance(firstPoint, secondPoint),
        zoom: currentZoom,
        anchorX: anchorPoint.x,
        anchorY: anchorPoint.y,
        panStartX: currentPan.x,
        panStartY: currentPan.y,
      }
      velocityRef.current = { x: 0, y: 0 }
      lastDragSampleRef.current = null
      dragRef.current = null
      pendingNodePressRef.current = null
      setIsDragging(false)
    }
  }

  const handlePointerMove = (event: React.PointerEvent<HTMLDivElement>) => {
    if (readOnly) {
      return
    }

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
      const focalPoint = getRelativeViewportPoint(
        (firstPoint.x + secondPoint.x) / 2,
        (firstPoint.y + secondPoint.y) / 2
      )
      const nextZoom = clamp(
        pinchRef.current.zoom * (distance / pinchRef.current.distance),
        MIN_ZOOM,
        MAX_ZOOM
      )
      const anchoredPan = getAnchoredPan(
        { x: pinchRef.current.anchorX, y: pinchRef.current.anchorY },
        nextZoom,
        pinchRef.current.zoom,
        {
          x: pinchRef.current.panStartX,
          y: pinchRef.current.panStartY,
        }
      )

      scheduleTransform(nextZoom, {
        x: anchoredPan.x + (focalPoint.x - pinchRef.current.anchorX),
        y: anchoredPan.y + (focalPoint.y - pinchRef.current.anchorY),
      })
      return
    }

    if (dragRef.current?.pointerId === event.pointerId) {
      if (
        Math.hypot(
          event.clientX - dragRef.current.startX,
          event.clientY - dragRef.current.startY
        ) > DRAG_CLICK_THRESHOLD
      ) {
        suppressNodeClickRef.current = true
        pendingNodePressRef.current = null
      }

      const nextPan = {
        x: dragRef.current.panStartX + (event.clientX - dragRef.current.startX),
        y: dragRef.current.panStartY + (event.clientY - dragRef.current.startY),
      }
      const lastSample = lastDragSampleRef.current

      if (lastSample) {
        const elapsed = Math.max(event.timeStamp - lastSample.timeStamp, 1)
        const sampleVelocityX = (event.clientX - lastSample.x) / elapsed
        const sampleVelocityY = (event.clientY - lastSample.y) / elapsed

        velocityRef.current = {
          x: velocityRef.current.x * 0.65 + sampleVelocityX * 0.35,
          y: velocityRef.current.y * 0.65 + sampleVelocityY * 0.35,
        }
      }

      lastDragSampleRef.current = {
        x: event.clientX,
        y: event.clientY,
        timeStamp: event.timeStamp,
      }

      scheduleTransform(viewTransformRef.current.zoom, nextPan)
    }
  }

  const handlePointerEnd = (event: React.PointerEvent<HTMLDivElement>) => {
    if (readOnly) {
      return
    }

    const pendingNodePress = pendingNodePressRef.current

    if (
      pendingNodePress &&
      pendingNodePress.pointerId === event.pointerId &&
      !suppressNodeClickRef.current
    ) {
      const node = nodeById.get(pendingNodePress.nodeId)

      if (
        node &&
        Math.hypot(
          event.clientX - pendingNodePress.startX,
          event.clientY - pendingNodePress.startY
        ) <= DRAG_CLICK_THRESHOLD
      ) {
        onNodeClick(node)
      }
    }

    if (
      pendingNodePress &&
      pendingNodePress.pointerId === event.pointerId
    ) {
      pendingNodePressRef.current = null
    }

    if (event.currentTarget.hasPointerCapture(event.pointerId)) {
      event.currentTarget.releasePointerCapture(event.pointerId)
    }

    activePointersRef.current.delete(event.pointerId)

    if (activePointersRef.current.size < 2) {
      pinchRef.current = null
    }

    if (dragRef.current?.pointerId === event.pointerId) {
      dragRef.current = null
    }

    if (activePointersRef.current.size === 0) {
      setIsDragging(false)
      startInertia()
      return
    }

    if (activePointersRef.current.size === 1) {
      const [remainingPointerId, remainingPoint] = Array.from(
        activePointersRef.current.entries()
      )[0]
      const currentPan = viewTransformRef.current.pan

      dragRef.current = {
        pointerId: remainingPointerId,
        startX: remainingPoint.x,
        startY: remainingPoint.y,
        panStartX: currentPan.x,
        panStartY: currentPan.y,
      }
      lastDragSampleRef.current = {
        x: remainingPoint.x,
        y: remainingPoint.y,
        timeStamp: event.timeStamp,
      }
      velocityRef.current = { x: 0, y: 0 }
      setIsDragging(true)
    }
  }

  const handleDoubleClick = () => {
    if (readOnly) {
      return
    }

    stopInertia()
    scheduleTransform(1, { x: 0, y: 0 })
  }

  const handleClickCapture = (event: React.MouseEvent<HTMLDivElement>) => {
    if (!suppressNodeClickRef.current) return

    event.preventDefault()
    event.stopPropagation()
    suppressNodeClickRef.current = false
  }

  const buildCurrentExportSvg = React.useCallback(() => {
    if (!graph) {
      return ""
    }

    return buildExportSvg({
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
  }, [
    currentStep,
    edgeLabelSize,
    graph,
    nodeBorderWidth,
    nodeDiameter,
    nodeFontSize,
    nodeRadius,
    trace,
    visibleNodeIds,
  ])

  const downloadBlob = React.useCallback((blob: Blob, fileName: string) => {
    const url = URL.createObjectURL(blob)
    const a = document.createElement("a")
    a.href = url
    a.download = fileName
    document.body.appendChild(a)
    a.click()
    a.remove()
    URL.revokeObjectURL(url)
  }, [])

  const handleDownloadSvg = React.useCallback(() => {
    if (!graph) {
      return
    }

    const svgText = buildCurrentExportSvg()
    downloadBlob(
      new Blob([svgText], { type: "image/svg+xml;charset=utf-8" }),
      "recviz-canvas.svg"
    )
  }, [buildCurrentExportSvg, downloadBlob, graph])

  const handleDownloadPng = React.useCallback(async () => {
    if (!graph) {
      return
    }

    const svgText = buildCurrentExportSvg()
    const svgBlob = new Blob([svgText], { type: "image/svg+xml;charset=utf-8" })
    const svgUrl = URL.createObjectURL(svgBlob)
    const image = new Image()

    try {
      const loadedImage = await new Promise<HTMLImageElement>(
        (resolve, reject) => {
          image.onload = () => resolve(image)
          image.onerror = () =>
            reject(new Error("Failed to rasterize canvas SVG export."))
          image.src = svgUrl
        }
      )

      const scale = window.devicePixelRatio > 1 ? 2 : 1
      const canvas = document.createElement("canvas")
      canvas.width = loadedImage.width * scale
      canvas.height = loadedImage.height * scale

      const context = canvas.getContext("2d")
      if (!context) {
        throw new Error("Canvas 2D context is not available for PNG export.")
      }

      context.fillStyle = "#ffffff"
      context.fillRect(0, 0, canvas.width, canvas.height)
      context.scale(scale, scale)
      context.drawImage(loadedImage, 0, 0)

      const pngBlob = await new Promise<Blob>((resolve, reject) => {
        canvas.toBlob((blob) => {
          if (blob) {
            resolve(blob)
            return
          }

          reject(new Error("Failed to encode PNG export."))
        }, "image/png")
      })

      downloadBlob(pngBlob, "recviz-canvas.png")
    } finally {
      URL.revokeObjectURL(svgUrl)
    }
  }, [buildCurrentExportSvg, downloadBlob, graph])

  const handleExportTrace = React.useCallback(() => {
    if (!graph) {
      return
    }

    const traceExport = buildStructuredTraceExport({
      trace,
      currentStep,
    })

    downloadBlob(
      new Blob([JSON.stringify(traceExport, null, 2)], {
        type: "application/json;charset=utf-8",
      }),
      "recviz-trace.json"
    )
  }, [currentStep, downloadBlob, graph, trace])

  if (!graph) return null

  const handleKeyboardNavigation = (
    event: React.KeyboardEvent<HTMLDivElement>
  ) => {
    if (readOnly) {
      return
    }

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
      case "+":
      case "=":
        event.preventDefault()
        applyViewportAction("zoom-in")
        break
      case "-":
      case "_":
        event.preventDefault()
        applyViewportAction("zoom-out")
        break
      case "0":
        event.preventDefault()
        applyViewportAction("fit")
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
      {showHeader && (
        <CanvasHeader
          currentStep={currentStep}
          maxTime={maxTime}
          onStepChange={onStepChange}
          onReplay={onReplay}
          onDownloadSvg={handleDownloadSvg}
          onDownloadPng={handleDownloadPng}
          onExportTrace={handleExportTrace}
          currentLog={currentLog}
          timelineLabelId={timelineLabelId}
          canvasTheme={canvasTheme}
        />
      )}

      <div
        ref={onViewportElementChange}
        aria-describedby={`${canvasDescriptionId} ${canvasKeyboardHelpId}`}
        aria-keyshortcuts={
          readOnly
            ? undefined
            : "ArrowLeft ArrowRight Home End + - 0"
        }
        tabIndex={readOnly ? -1 : 0}
        className={cn(
          "focus-visible:ring-offset-background focus-visible:ring-primary/70 relative flex-1 touch-none overflow-hidden outline-none select-none focus-visible:ring-2 focus-visible:ring-offset-2",
          readOnly
            ? "cursor-default"
            : isDragging
              ? "cursor-grabbing"
              : "cursor-grab"
        )}
        style={{
          backgroundColor: backgroundStyle === "transparent"
            ? "transparent"
            : canvasTheme.isDark
              ? "color-mix(in oklab, var(--card) 30%, var(--background))"
              : "transparent",
          backgroundImage: showGridPattern
            ? canvasTheme.isDark
              ? `radial-gradient(circle at 50% 50%, color-mix(in oklab, white 3%, transparent) 0%, transparent 62%), radial-gradient(circle, ${canvasTheme.dotGridColor} 1.2px, transparent 1.2px)`
              : `radial-gradient(circle, ${canvasTheme.dotGridColor} 1.2px, transparent 1.2px)`
            : "none",
          backgroundSize: "28px 28px",
          overscrollBehavior: "none",
        }}
        onKeyDown={readOnly ? undefined : handleKeyboardNavigation}
        onPointerDownCapture={readOnly ? undefined : handlePointerDown}
        onPointerMoveCapture={readOnly ? undefined : handlePointerMove}
        onPointerUpCapture={readOnly ? undefined : handlePointerEnd}
        onPointerCancelCapture={readOnly ? undefined : handlePointerEnd}
        onClickCapture={readOnly ? undefined : handleClickCapture}
        onDoubleClick={readOnly ? undefined : handleDoubleClick}
      >
        <p id={canvasDescriptionId} className="sr-only">
          Interactive recursion graph. Use the timeline controls to move through
          execution steps. Focus a node button to hear its call details, then
          press Enter or Space to inspect it in the details panel.
        </p>
        <p id={canvasKeyboardHelpId} className="sr-only">
          When the canvas is focused, press Left Arrow for the previous step,
          Right Arrow for the next step, Home for the first step, or End for the
          last step. Press plus to zoom in, minus to zoom out, or zero to fit
          the graph back to center.
        </p>
        <div className="absolute inset-0 overflow-hidden">
          <div
            className="absolute will-change-transform"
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
              className="will-change-transform"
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
                readOnly={readOnly}
                visibleNodeIds={visibleNodeIds}
                nodeRadius={nodeRadius}
                nodeDiameter={nodeDiameter}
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
