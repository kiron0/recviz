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
  isDark: boolean
  primaryText: string
  callEdge: string
  returnEdge: string
  activeEdge: string
  nodeBackground: string
  currentNodeBackground: string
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
  const traceNodeById = React.useMemo(
    () => new Map(trace.nodes.map((node) => [node.id, node])),
    [trace.nodes]
  )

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
          const childTraceNode = traceNodeById.get(edge.fromId)
          const edgeTone = childTraceNode
            ? getNodeTone(childTraceNode)
            : "recursive"
          const edgeColors = getEdgeColors({
            tone: edgeTone,
            isDark: canvasTheme.isDark,
            isCurrent: isCurrentCall || isCurrentReturn,
            fallbackCall: canvasTheme.callEdge,
            fallbackReturn: canvasTheme.returnEdge,
            activeEdge: canvasTheme.activeEdge,
          })
          const baseEdgeStrokeWidth = isStraightEdge ? 3 : 2
          const activeEdgeStrokeWidth = isStraightEdge ? 4 : 3

          return (
            <React.Fragment key={edge.id}>
              {!resolved && (
                <g>
                  <path
                    d={callPath}
                    stroke={isCurrentCall ? edgeColors.active : edgeColors.call}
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
                        ? edgeColors.active
                        : edgeColors.call,
                    }}
                  />
                  {isCurrentCall && (
                    <path
                      d={callPath}
                      stroke={edgeColors.glow}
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
                      isCurrentReturn ? edgeColors.active : edgeColors.return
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
                        ? edgeColors.active
                        : edgeColors.return,
                    }}
                  />
                  {isCurrentReturn && (
                    <path
                      d={returnPath}
                      stroke={edgeColors.glow}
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
                            ? edgeColors.active
                            : edgeColors.return,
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
            ? canvasTheme.isDark
              ? "color-mix(in oklab, var(--chart-2) 88%, white)"
              : "var(--chart-2)"
            : tone === "base"
              ? canvasTheme.isDark
                ? "color-mix(in oklab, white 42%, var(--foreground))"
                : "color-mix(in oklab, var(--foreground) 78%, var(--background))"
              : canvasTheme.isDark
                ? "color-mix(in oklab, white 24%, var(--foreground))"
                : "color-mix(in oklab, var(--foreground) 66%, var(--background))"
        const darkToneAccent = getDarkToneAccent(tone, isCurrent)
        const nodeSurface = getNodeSurface({
          tone,
          borderColor,
          isCurrent,
          isDark: canvasTheme.isDark,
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
              textShadow: isCurrent
                ? "0 1px 0 rgb(255 255 255 / 0.18), 0 2px 6px rgb(2 132 199 / 0.28)"
                : canvasTheme.isDark
                  ? `0 1px 0 rgb(255 255 255 / 0.08), 0 0 14px ${darkToneAccent.labelGlow}`
                  : "0 1px 0 color-mix(in oklab, var(--background) 92%, transparent), 0 0 10px color-mix(in oklab, var(--foreground) 10%, transparent)",
              transform: "translateY(-1px)",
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
          borderWidth: 0,
          color: isCurrent ? "#ffffff" : canvasTheme.primaryText,
          background: nodeSurface.background,
          borderColor: "transparent",
          boxShadow: isCurrent
            ? canvasTheme.activeNodeShadow.replace(
                "VAR_RING",
                `${Math.max(2, Math.round(nodeDiameter * 0.045))}px`
              )
            : [
                `0 ${Math.max(8, Math.round(nodeDiameter * 0.11))}px ${Math.max(16, Math.round(nodeDiameter * 0.28))}px ${canvasTheme.isDark ? darkToneAccent.outerGlow : `color-mix(in oklab, ${borderColor} 26%, transparent)`}`,
                `0 ${Math.max(3, Math.round(nodeDiameter * 0.04))}px ${Math.max(7, Math.round(nodeDiameter * 0.1))}px ${canvasTheme.isDark ? darkToneAccent.midGlow : `color-mix(in oklab, ${borderColor} 18%, transparent)`}`,
                `inset 0 1px 0 ${canvasTheme.isDark ? "rgb(255 255 255 / 0.2)" : "color-mix(in oklab, white 78%, transparent)"}`,
                `inset 0 -${Math.max(7, Math.round(nodeDiameter * 0.14))}px ${Math.max(12, Math.round(nodeDiameter * 0.2))}px ${canvasTheme.isDark ? darkToneAccent.innerShadow : `color-mix(in oklab, var(--background) 42%, ${borderColor})`}`,
                canvasTheme.nodeShadow,
              ].join(", "),
        } as const

        const nodeShellClassName =
          "absolute flex items-center justify-center overflow-hidden rounded-full transition-all duration-200 [transform-style:preserve-3d]"
        const nodeOuterAura = (
          <span
            aria-hidden="true"
            className="pointer-events-none absolute inset-[-10%] rounded-full opacity-80 blur-[8px]"
            style={{
              background: isCurrent
                ? "radial-gradient(circle, rgb(56 189 248 / 0.28) 0%, rgb(14 165 233 / 0.14) 38%, transparent 72%)"
                : canvasTheme.isDark
                  ? `radial-gradient(circle, ${darkToneAccent.aura} 0%, transparent 68%)`
                  : `radial-gradient(circle, color-mix(in oklab, ${borderColor} 20%, transparent) 0%, transparent 68%)`,
            }}
          />
        )
        const nodeOuterShell = (
          <span
            aria-hidden="true"
            className="pointer-events-none absolute inset-[1.5%] rounded-full"
            style={{
              background: canvasTheme.isDark
                ? `linear-gradient(180deg, rgb(255 255 255 / 0.05) 0%, transparent 18%, transparent 68%, ${darkToneAccent.shellShadow} 100%)`
                : "linear-gradient(180deg, color-mix(in oklab, white 10%, transparent) 0%, transparent 18%, transparent 70%, color-mix(in oklab, var(--background) 24%, transparent) 100%)",
              boxShadow: canvasTheme.isDark
                ? `inset 0 1px 0 rgb(255 255 255 / 0.16), inset 0 -2px 4px ${darkToneAccent.shellShadow}`
                : "inset 0 1px 0 color-mix(in oklab, white 40%, transparent), inset 0 -2px 4px color-mix(in oklab, var(--background) 18%, transparent)",
            }}
          />
        )
        const nodeDepthShadow = (
          <span
            aria-hidden="true"
            className="pointer-events-none absolute inset-[7%] rounded-full opacity-90"
            style={{
              background: canvasTheme.isDark
                ? `linear-gradient(180deg, rgb(255 255 255 / 0.04) 0%, transparent 30%, ${darkToneAccent.depthShadow} 100%)`
                : "linear-gradient(180deg, color-mix(in oklab, white 12%, transparent) 0%, transparent 32%, color-mix(in oklab, var(--background) 34%, transparent) 100%)",
            }}
          />
        )
        const nodeInnerLens = (
          <span
            aria-hidden="true"
            className="pointer-events-none absolute inset-[14%] rounded-full"
            style={{
              background: canvasTheme.isDark
                ? `radial-gradient(circle at 34% 30%, ${darkToneAccent.lensHighlight} 0%, rgb(255 255 255 / 0.06) 24%, transparent 58%)`
                : "radial-gradient(circle at 34% 30%, color-mix(in oklab, white 28%, transparent) 0%, color-mix(in oklab, white 12%, transparent) 24%, transparent 58%)",
              boxShadow: canvasTheme.isDark
                ? `inset 0 1px 0 rgb(255 255 255 / 0.2), inset 0 -12px 18px ${darkToneAccent.innerShadow}`
                : "inset 0 1px 0 color-mix(in oklab, white 46%, transparent), inset 0 -12px 18px color-mix(in oklab, var(--background) 28%, transparent)",
            }}
          />
        )
        const nodeCore = (
          <span
            aria-hidden="true"
            className="pointer-events-none absolute inset-[18%] rounded-full"
            style={{
              background: isCurrent
                ? "radial-gradient(circle at 36% 30%, rgb(255 255 255 / 0.22) 0%, transparent 34%), radial-gradient(circle at 52% 72%, rgb(2 132 199 / 0.1) 0%, transparent 54%)"
                : canvasTheme.isDark
                  ? `radial-gradient(circle at 36% 30%, rgb(255 255 255 / 0.08) 0%, transparent 34%), radial-gradient(circle at 52% 74%, ${darkToneAccent.coreGlow} 0%, transparent 58%)`
                  : "radial-gradient(circle at 36% 30%, color-mix(in oklab, white 14%, transparent) 0%, transparent 34%), radial-gradient(circle at 52% 72%, color-mix(in oklab, var(--background) 18%, transparent) 0%, transparent 56%)",
              transform: "translateY(-1px)",
            }}
          />
        )
        const nodeSpecular = (
          <span
            aria-hidden="true"
            className="pointer-events-none absolute top-[9%] left-[15%] h-[36%] w-[56%] rounded-full blur-[1px]"
            style={{
              background: canvasTheme.isDark
                ? "linear-gradient(180deg, rgb(255 255 255 / 0.46) 0%, rgb(255 255 255 / 0.14) 48%, transparent 100%)"
                : "linear-gradient(180deg, color-mix(in oklab, white 72%, transparent) 0%, color-mix(in oklab, white 28%, transparent) 48%, transparent 100%)",
              transform: "rotate(-20deg)",
            }}
          />
        )
        const nodeRimLight = (
          <span
            aria-hidden="true"
            className="pointer-events-none absolute inset-[4%] rounded-full"
            style={{
              boxShadow: canvasTheme.isDark
                ? `inset 0 1px 0 rgb(255 255 255 / 0.22), inset 0 -1px 0 ${darkToneAccent.rimShadow}, inset 0 0 0 1px ${darkToneAccent.midGlow}`
                : `inset 0 1px 0 color-mix(in oklab, white 68%, transparent), inset 0 -1px 0 color-mix(in oklab, var(--background) 18%, transparent), inset 0 0 0 1px color-mix(in oklab, ${borderColor} 22%, transparent)`,
            }}
          />
        )
        const nodeLowerRim = (
          <span
            aria-hidden="true"
            className="pointer-events-none absolute bottom-[7%] left-[15%] h-[24%] w-[70%] rounded-full blur-[2px]"
            style={{
              background: canvasTheme.isDark
                ? `linear-gradient(180deg, transparent 0%, ${darkToneAccent.lowerMid} 28%, ${darkToneAccent.lowerDeep} 100%)`
                : "linear-gradient(180deg, transparent 0%, color-mix(in oklab, var(--background) 18%, transparent) 28%, color-mix(in oklab, var(--background) 52%, transparent) 100%)",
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
              {nodeOuterAura}
              {nodeOuterShell}
              {nodeDepthShadow}
              {nodeInnerLens}
              {nodeCore}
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
            {nodeOuterAura}
            {nodeOuterShell}
            {nodeDepthShadow}
            {nodeInnerLens}
            {nodeCore}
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

function getDarkToneAccent(
  tone: ReturnType<typeof getNodeTone>,
  isCurrent: boolean
) {
  if (isCurrent) {
    return {
      aura: "rgb(56 189 248 / 0.26)",
      outerGlow: "rgb(14 165 233 / 0.22)",
      midGlow: "rgb(56 189 248 / 0.16)",
      innerShadow: "rgb(2 6 23 / 0.34)",
      shellShadow: "rgb(2 6 23 / 0.3)",
      depthShadow: "rgb(2 6 23 / 0.38)",
      lensHighlight: "rgb(186 230 253 / 0.22)",
      coreGlow: "rgb(14 165 233 / 0.18)",
      rimShadow: "rgb(2 6 23 / 0.38)",
      lowerMid: "rgb(2 6 23 / 0.24)",
      lowerDeep: "rgb(2 6 23 / 0.56)",
      labelGlow: "rgb(56 189 248 / 0.24)",
    }
  }

  if (tone === "memoized") {
    return {
      aura: "rgb(74 222 128 / 0.18)",
      outerGlow: "rgb(74 222 128 / 0.18)",
      midGlow: "rgb(34 197 94 / 0.14)",
      innerShadow: "rgb(2 44 34 / 0.34)",
      shellShadow: "rgb(2 44 34 / 0.26)",
      depthShadow: "rgb(2 44 34 / 0.34)",
      lensHighlight: "rgb(220 252 231 / 0.18)",
      coreGlow: "rgb(21 128 61 / 0.2)",
      rimShadow: "rgb(2 44 34 / 0.34)",
      lowerMid: "rgb(2 44 34 / 0.22)",
      lowerDeep: "rgb(2 44 34 / 0.5)",
      labelGlow: "rgb(74 222 128 / 0.18)",
    }
  }

  if (tone === "base") {
    return {
      aura: "rgb(226 232 240 / 0.14)",
      outerGlow: "rgb(148 163 184 / 0.16)",
      midGlow: "rgb(226 232 240 / 0.1)",
      innerShadow: "rgb(15 23 42 / 0.34)",
      shellShadow: "rgb(15 23 42 / 0.26)",
      depthShadow: "rgb(15 23 42 / 0.34)",
      lensHighlight: "rgb(255 255 255 / 0.16)",
      coreGlow: "rgb(51 65 85 / 0.18)",
      rimShadow: "rgb(15 23 42 / 0.34)",
      lowerMid: "rgb(15 23 42 / 0.22)",
      lowerDeep: "rgb(15 23 42 / 0.5)",
      labelGlow: "rgb(226 232 240 / 0.14)",
    }
  }

  return {
    aura: "rgb(96 165 250 / 0.18)",
    outerGlow: "rgb(59 130 246 / 0.18)",
    midGlow: "rgb(96 165 250 / 0.14)",
    innerShadow: "rgb(8 47 73 / 0.34)",
    shellShadow: "rgb(8 47 73 / 0.26)",
    depthShadow: "rgb(8 47 73 / 0.34)",
    lensHighlight: "rgb(191 219 254 / 0.18)",
    coreGlow: "rgb(29 78 216 / 0.18)",
    rimShadow: "rgb(8 47 73 / 0.34)",
    lowerMid: "rgb(8 47 73 / 0.22)",
    lowerDeep: "rgb(8 47 73 / 0.5)",
    labelGlow: "rgb(96 165 250 / 0.18)",
  }
}

function getEdgeColors({
  tone,
  isDark,
  isCurrent,
  fallbackCall,
  fallbackReturn,
  activeEdge,
}: {
  tone: ReturnType<typeof getNodeTone>
  isDark: boolean
  isCurrent: boolean
  fallbackCall: string
  fallbackReturn: string
  activeEdge: string
}) {
  if (!isDark) {
    return {
      call:
        tone === "memoized"
          ? "color-mix(in oklab, var(--chart-2) 28%, transparent)"
          : tone === "base"
            ? fallbackCall
            : fallbackCall,
      return:
        tone === "memoized"
          ? "color-mix(in oklab, var(--chart-2) 64%, var(--foreground))"
          : tone === "base"
            ? fallbackReturn
            : fallbackReturn,
      active: activeEdge,
      glow: "rgb(14 165 233)",
    }
  }

  if (isCurrent) {
    return {
      call: "rgb(56 189 248 / 0.62)",
      return: "rgb(125 211 252 / 0.82)",
      active: "rgb(56 189 248)",
      glow: "rgb(34 211 238)",
    }
  }

  if (tone === "memoized") {
    return {
      call: "rgb(74 222 128 / 0.42)",
      return: "rgb(134 239 172 / 0.74)",
      active: "rgb(74 222 128)",
      glow: "rgb(74 222 128)",
    }
  }

  if (tone === "base") {
    return {
      call: "rgb(203 213 225 / 0.34)",
      return: "rgb(226 232 240 / 0.66)",
      active: "rgb(226 232 240)",
      glow: "rgb(226 232 240)",
    }
  }

  return {
    call: "rgb(96 165 250 / 0.4)",
    return: "rgb(147 197 253 / 0.72)",
    active: "rgb(96 165 250)",
    glow: "rgb(96 165 250)",
  }
}

function getNodeSurface({
  tone,
  borderColor,
  isCurrent,
  isDark,
  nodeBackground,
  currentNodeBackground,
}: {
  tone: ReturnType<typeof getNodeTone>
  borderColor: string
  isCurrent: boolean
  isDark: boolean
  nodeBackground: string
  currentNodeBackground: string
}) {
  if (isCurrent) {
    if (isDark) {
      return {
        background: [
          "radial-gradient(circle at 28% 24%, rgb(255 255 255 / 0.34) 0%, rgb(255 255 255 / 0.12) 18%, transparent 38%)",
          "radial-gradient(circle at 50% 40%, rgb(125 211 252 / 0.08) 0%, transparent 48%)",
          `radial-gradient(circle at 52% 80%, rgb(2 6 23 / 0.42) 0%, transparent 58%)`,
          `radial-gradient(circle at 50% 115%, rgb(14 165 233 / 0.28) 0%, transparent 54%)`,
          `radial-gradient(circle at 34% 28%, color-mix(in oklab, white 14%, ${currentNodeBackground}) 0%, ${currentNodeBackground} 48%, color-mix(in oklab, black 30%, ${currentNodeBackground}) 100%)`,
        ].join(", "),
      }
    }

    return {
      background: [
        "radial-gradient(circle at 28% 24%, rgb(255 255 255 / 0.52) 0%, rgb(255 255 255 / 0.2) 18%, transparent 38%)",
        "radial-gradient(circle at 50% 42%, rgb(255 255 255 / 0.06) 0%, transparent 48%)",
        `radial-gradient(circle at 50% 115%, rgb(2 132 199 / 0.36) 0%, transparent 54%)`,
        `radial-gradient(circle at 52% 78%, color-mix(in oklab, black 18%, ${currentNodeBackground}) 0%, transparent 56%)`,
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

  if (isDark) {
    return {
      background: [
        "radial-gradient(circle at 28% 24%, rgb(255 255 255 / 0.34) 0%, rgb(255 255 255 / 0.14) 16%, transparent 38%)",
        "radial-gradient(circle at 50% 40%, rgb(255 255 255 / 0.08) 0%, transparent 44%)",
        `radial-gradient(circle at 52% 78%, rgb(15 23 42 / 0.26) 0%, transparent 58%)`,
        `radial-gradient(circle at 50% 120%, color-mix(in oklab, ${borderColor} 30%, transparent) 0%, transparent 56%)`,
        `linear-gradient(180deg, color-mix(in oklab, white 14%, ${nodeBackground}) 0%, ${nodeBackground} 38%, color-mix(in oklab, ${toneGlow} 74%, color-mix(in oklab, ${nodeBackground} 70%, rgb(15 23 42))) 100%)`,
      ].join(", "),
    }
  }

  return {
    background: [
      "radial-gradient(circle at 28% 24%, rgb(255 255 255 / 0.76) 0%, rgb(255 255 255 / 0.34) 16%, transparent 38%)",
      "radial-gradient(circle at 50% 42%, rgb(255 255 255 / 0.05) 0%, transparent 46%)",
      `radial-gradient(circle at 34% 30%, color-mix(in oklab, white 18%, transparent) 0%, transparent 30%)`,
      `radial-gradient(circle at 52% 76%, color-mix(in oklab, var(--background) 18%, transparent) 0%, transparent 54%)`,
      `radial-gradient(circle at 50% 120%, color-mix(in oklab, ${borderColor} 24%, transparent) 0%, transparent 56%)`,
      `linear-gradient(180deg, color-mix(in oklab, white 16%, ${nodeBackground}) 0%, ${nodeBackground} 42%, color-mix(in oklab, ${toneGlow} 72%, ${nodeBackground}) 100%)`,
    ].join(", "),
  }
}
