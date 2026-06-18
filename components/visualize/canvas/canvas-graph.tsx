import * as React from "react"
import type { ExecutionTrace, RecursionNode } from "@/utils"
import {
  formatNodeValue,
  getBezierPath,
  getEdgeGeometry,
  getNodeAriaLabel,
  getNodeDisplayValue,
  getNodeTone,
  isNearlyStraightEdge,
  type NodeFontSize,
  type ViewerGraphData,
} from "@/utils"

import { cn } from "@/lib/utils"
import {
  Tooltip,
  TooltipContent,
  TooltipTrigger,
} from "@/components/ui/tooltip"
import { DialogHelper } from "@/components/dialog-helper"

export interface CanvasGraphTheme {
  primaryText: string
  callEdge: string
  returnEdge: string
  activeEdge: string
  nodeBackground: string
  currentNodeBackground: string
  memoizedBorder: string
  baseBorder: string
  recursiveBorder: string
  nodeShadow: string
  activeNodeShadow: string
}

interface CanvasGraphProps {
  graph: ViewerGraphData
  trace: ExecutionTrace
  currentStep: number
  readOnly?: boolean
  visibleNodeIds: Set<string>
  nodeRadius: number
  nodeDiameter: number
  nodeBorderWidth: number
  edgeLabelSize: number
  nodeFontSize: NodeFontSize
  canvasTheme: CanvasGraphTheme
  onNodeClick: (node: RecursionNode) => void
  onNodeDialogOpenChange?: (open: boolean) => void
}

export function CanvasGraph({
  graph,
  trace,
  currentStep,
  readOnly = false,
  visibleNodeIds,
  nodeRadius,
  nodeDiameter,
  nodeBorderWidth,
  edgeLabelSize,
  nodeFontSize,
  canvasTheme,
  onNodeClick,
  onNodeDialogOpenChange,
}: CanvasGraphProps) {
  const [supportsHover, setSupportsHover] = React.useState(false)
  const [openTouchNodeId, setOpenTouchNodeId] = React.useState<string | null>(
    null
  )
  const activeTouchNodeId = !readOnly && !supportsHover ? openTouchNodeId : null

  React.useEffect(() => {
    if (
      typeof window === "undefined" ||
      typeof window.matchMedia !== "function"
    ) {
      return
    }

    const mediaQuery = window.matchMedia("(hover: hover) and (pointer: fine)")
    const update = () => setSupportsHover(mediaQuery.matches)

    update()

    mediaQuery.addEventListener("change", update)
    return () => mediaQuery.removeEventListener("change", update)
  }, [])

  React.useEffect(() => {
    onNodeDialogOpenChange?.(activeTouchNodeId !== null)
  }, [activeTouchNodeId, onNodeDialogOpenChange])

  return (
    <>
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
                      className="recviz-edge-flow motion-reduce:animate-none"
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
                      className="recviz-edge-flow motion-reduce:animate-none"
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

      {trace.nodes.map((node) => {
        const graphNode = graph.nodes[node.id]
        if (!graphNode || !visibleNodeIds.has(node.id)) return null

        const tone = getNodeTone(node)
        const isCurrent = graphNode.times.includes(currentStep)
        const displayValue = getNodeDisplayValue(node, graphNode.argsLabel)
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
        const nodeSurface = getNodeSurface({
          tone,
          borderColor,
          isCurrent,
          nodeBackground: canvasTheme.nodeBackground,
          currentNodeBackground: canvasTheme.currentNodeBackground,
        })

        const nodeContent = (
          <span
            className="relative z-10 leading-none font-semibold"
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
        )

        const sharedNodeStyle = {
          left: graphNode.coord[0] - nodeRadius,
          top: graphNode.coord[1] - nodeRadius,
          width: nodeDiameter,
          height: nodeDiameter,
          borderWidth: nodeBorderWidth,
          color: isCurrent ? "#ffffff" : canvasTheme.primaryText,
          background: nodeSurface.background,
          borderColor,
          boxShadow: isCurrent
            ? canvasTheme.activeNodeShadow.replace(
                "VAR_RING",
                `${Math.max(2, Math.round(nodeDiameter * 0.045))}px`
              )
            : [
                `0 ${Math.max(8, Math.round(nodeDiameter * 0.11))}px ${Math.max(16, Math.round(nodeDiameter * 0.28))}px color-mix(in oklab, ${borderColor} 26%, transparent)`,
                `0 ${Math.max(3, Math.round(nodeDiameter * 0.04))}px ${Math.max(7, Math.round(nodeDiameter * 0.1))}px color-mix(in oklab, ${borderColor} 16%, transparent)`,
                `inset 0 1px 0 rgb(255 255 255 / 0.84)`,
                `inset 0 -${Math.max(7, Math.round(nodeDiameter * 0.14))}px ${Math.max(12, Math.round(nodeDiameter * 0.2))}px color-mix(in oklab, ${borderColor} 18%, transparent)`,
                canvasTheme.nodeShadow,
              ].join(", "),
        } as const

        const nodeShellClassName =
          "absolute flex items-center justify-center overflow-hidden rounded-full border transition-all duration-200 [transform-style:preserve-3d]"
        const nodeDepthShadow = (
          <span
            aria-hidden="true"
            className="pointer-events-none absolute inset-[7%] rounded-full opacity-90"
            style={{
              background:
                "linear-gradient(180deg, rgb(255 255 255 / 0.14) 0%, transparent 34%, rgb(15 23 42 / 0.18) 100%)",
            }}
          />
        )
        const nodeInnerLens = (
          <span
            aria-hidden="true"
            className="pointer-events-none absolute inset-[15%] rounded-full"
            style={{
              background:
                "radial-gradient(circle at 34% 30%, rgb(255 255 255 / 0.28) 0%, rgb(255 255 255 / 0.12) 24%, transparent 58%)",
              boxShadow:
                "inset 0 1px 0 rgb(255 255 255 / 0.42), inset 0 -10px 16px rgb(15 23 42 / 0.08)",
            }}
          />
        )
        const nodeSpecular = (
          <span
            aria-hidden="true"
            className="pointer-events-none absolute left-[15%] top-[9%] h-[36%] w-[56%] rounded-full blur-[1px]"
            style={{
              background:
                "linear-gradient(180deg, rgb(255 255 255 / 0.92) 0%, rgb(255 255 255 / 0.42) 48%, transparent 100%)",
              transform: "rotate(-20deg)",
            }}
          />
        )
        const nodeRimLight = (
          <span
            aria-hidden="true"
            className="pointer-events-none absolute inset-[4%] rounded-full"
            style={{
              boxShadow:
                "inset 0 1px 0 rgb(255 255 255 / 0.9), inset 0 -1px 0 rgb(15 23 42 / 0.08)",
            }}
          />
        )
        const nodeLowerRim = (
          <span
            aria-hidden="true"
            className="pointer-events-none absolute bottom-[7%] left-[15%] h-[24%] w-[70%] rounded-full blur-[2px]"
            style={{
              background:
                "linear-gradient(180deg, transparent 0%, rgb(15 23 42 / 0.08) 28%, rgb(15 23 42 / 0.28) 100%)",
            }}
          />
        )

        if (readOnly) {
          return (
            <div
              key={node.id}
              className={cn(
                nodeShellClassName,
                isCurrent && "recviz-node-active z-10 scale-[1.06]"
              )}
              style={sharedNodeStyle}
            >
              {nodeDepthShadow}
              {nodeInnerLens}
              {nodeSpecular}
              {nodeRimLight}
              {nodeLowerRim}
              {nodeContent}
            </div>
          )
        }

        const nodeButton = (
          <button
            data-node-button="true"
            type="button"
            onClick={() => onNodeClick(node)}
            aria-label={getNodeAriaLabel(node, toneLabel, isCurrent)}
            className={cn(
              nodeShellClassName,
              isCurrent
                ? "recviz-node-active z-10 scale-[1.06]"
                : "hover:scale-[1.04]"
            )}
            style={sharedNodeStyle}
          >
            {nodeDepthShadow}
            {nodeInnerLens}
            {nodeSpecular}
            {nodeRimLight}
            {nodeLowerRim}
            {nodeContent}
          </button>
        )

        const detailsContent = (
          <NodeTooltipDetails node={node} tone={tone} toneLabel={toneLabel} />
        )

        if (!supportsHover) {
          return (
            <DialogHelper
              key={node.id}
              trigger={nodeButton}
              open={activeTouchNodeId === node.id}
              setOpen={(open) => setOpenTouchNodeId(open ? node.id : null)}
              title={node.functionName}
              description="Inspect this recursion node."
              className="max-w-sm"
            >
              {detailsContent}
            </DialogHelper>
          )
        }

        return (
          <Tooltip key={node.id}>
            <TooltipTrigger asChild>{nodeButton}</TooltipTrigger>
            <TooltipContent
              side="top"
              className="bg-background dark:bg-foreground dark:text-background text-foreground border shadow-lg"
              arrowClassName="bg-background dark:bg-foreground dark:fill-foreground fill-background"
            >
              {detailsContent}
            </TooltipContent>
          </Tooltip>
        )
      })}
    </>
  )
}

function getNodeSurface({
  tone,
  borderColor,
  isCurrent,
  nodeBackground,
  currentNodeBackground,
}: {
  tone: ReturnType<typeof getNodeTone>
  borderColor: string
  isCurrent: boolean
  nodeBackground: string
  currentNodeBackground: string
}) {
  if (isCurrent) {
    return {
      background: [
        "radial-gradient(circle at 28% 24%, rgb(255 255 255 / 0.56) 0%, rgb(255 255 255 / 0.22) 18%, transparent 38%)",
        `radial-gradient(circle at 50% 115%, rgb(2 132 199 / 0.36) 0%, transparent 54%)`,
        `radial-gradient(circle at 34% 28%, color-mix(in oklab, white 18%, ${currentNodeBackground}) 0%, ${currentNodeBackground} 50%, color-mix(in oklab, black 18%, ${currentNodeBackground}) 100%)`,
      ].join(", "),
    }
  }

  const toneGlow =
    tone === "memoized"
      ? "color-mix(in oklab, var(--chart-2) 14%, transparent)"
      : tone === "base"
        ? "color-mix(in oklab, var(--foreground) 10%, transparent)"
        : "color-mix(in oklab, var(--primary) 8%, transparent)"

  return {
    background: [
      "radial-gradient(circle at 28% 24%, rgb(255 255 255 / 0.95) 0%, rgb(255 255 255 / 0.52) 16%, transparent 38%)",
      `radial-gradient(circle at 34% 30%, rgb(255 255 255 / 0.22) 0%, transparent 30%)`,
      `radial-gradient(circle at 50% 120%, color-mix(in oklab, ${borderColor} 20%, transparent) 0%, transparent 56%)`,
      `linear-gradient(180deg, color-mix(in oklab, white 20%, ${nodeBackground}) 0%, ${nodeBackground} 44%, color-mix(in oklab, ${toneGlow} 66%, ${nodeBackground}) 100%)`,
    ].join(", "),
  }
}

function NodeTooltipDetails({
  node,
  tone,
  toneLabel,
}: {
  node: RecursionNode
  tone: ReturnType<typeof getNodeTone>
  toneLabel: string
}) {
  return (
    <div className="space-y-2.5 p-3">
      <div className="flex flex-wrap items-center gap-1.5">
        <span className="font-semibold">{node.functionName}</span>
        <span
          className={cn(
            "rounded border px-1.5 py-0.5 text-[10px] font-medium",
            tone === "memoized" &&
              "border-chart-2 bg-chart-2/20 text-chart-2 dark:bg-chart-2/25",
            tone === "base" && "bg-secondary text-secondary-foreground",
            tone === "recursive" && "bg-muted/25 border-muted-foreground/25"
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
            {node.returnValue !== null && node.returnValue !== undefined
              ? formatNodeValue(node.returnValue)
              : "pending"}
          </code>
        </div>
      </div>
      <div className="border-border/60 grid grid-cols-2 gap-1.5 border-t pt-2 text-[10px]">
        <p>Depth</p>
        <p className="font-medium">{node.depth}</p>
        <p>Execution</p>
        <div className="font-medium">{node.executionOrder + 1}</div>
        <p>Child calls</p>
        <p className="font-medium">{node.children.length}</p>
      </div>
    </div>
  )
}
