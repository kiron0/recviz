import type { PendingWorkspaceExecution } from "@/types"
import type { ExecutionTrace, RecursionNode } from "@/utils"
import { buildViewerGraph, getBezierPath, getEdgeGeometry } from "@/utils"

interface VisualizationBusyStateProps {
  isRestoringSession: boolean
  restoreSource: PendingWorkspaceExecution["source"] | null
}

function makeNode(
  id: string,
  args: number[],
  depth: number,
  executionOrder: number,
  returnValue: number,
  options?: {
    isMemoized?: boolean
    isBaseCase?: boolean
    children?: RecursionNode[]
  }
): RecursionNode {
  return {
    id,
    functionName: "fibonacci",
    arguments: args,
    returnValue,
    isMemoized: options?.isMemoized ?? false,
    isBaseCase: options?.isBaseCase ?? false,
    children: options?.children ?? [],
    depth,
    executionOrder,
    status: "completed",
    timestamp: executionOrder,
  }
}

const PREVIEW_TRACE: ExecutionTrace = (() => {
  const n7 = makeNode("node-7", [1], 3, 7, 1, { isBaseCase: true })
  const n8 = makeNode("node-8", [0], 3, 8, 0, { isBaseCase: true })
  const n3 = makeNode("node-3", [2], 2, 3, 1, { children: [n7, n8] })
  const n4 = makeNode("node-4", [1], 2, 4, 1, { isBaseCase: true })
  const n5 = makeNode("node-5", [1], 2, 5, 1, { isBaseCase: true })
  const n6 = makeNode("node-6", [0], 2, 6, 0, { isBaseCase: true })
  const n1 = makeNode("node-1", [3], 1, 1, 2, { children: [n3, n4] })
  const n2 = makeNode("node-2", [2], 1, 2, 1, { children: [n5, n6] })
  const n0 = makeNode("node-0", [4], 0, 0, 3, { children: [n1, n2] })

  return {
    nodes: [n0, n1, n2, n3, n4, n5, n6, n7, n8],
    totalSteps: 18,
    maxDepth: 3,
    executionSequence: [
      "call-node-0",
      "call-node-1",
      "call-node-3",
      "call-node-7",
      "return-node-7",
      "call-node-8",
      "return-node-8",
      "return-node-3",
      "call-node-4",
      "return-node-4",
      "return-node-1",
      "call-node-2",
      "call-node-5",
      "return-node-5",
      "call-node-6",
      "return-node-6",
      "return-node-2",
      "return-node-0",
    ],
    memoHits: 0,
    totalCalls: 9,
  }
})()

const PREVIEW_GRAPH = buildViewerGraph(PREVIEW_TRACE)
const PREVIEW_NODE_RADIUS = 34

export function VisualizationBusyState({
  isRestoringSession,
  restoreSource,
}: VisualizationBusyStateProps) {
  const statusLabel = isRestoringSession
    ? restoreSource === "shared"
      ? "Restoring shared session"
      : restoreSource === "import"
        ? "Restoring imported session"
        : "Restoring saved session"
    : "Building visualization"

  return (
    <div
      role="status"
      aria-live="polite"
      aria-label={statusLabel}
      className="relative h-full overflow-hidden rounded-2xl border"
    >
      <div className="bg-background/18 absolute inset-0 backdrop-blur-[2px]" />

      <div className="relative z-0 flex h-full w-full flex-col">
        <div className="border-border/70 bg-card/40 border-b px-3 py-3 backdrop-blur sm:px-5 sm:py-4">
          <div className="space-y-3">
            <div className="flex items-center gap-2">
              <div className="bg-muted/70 h-8 w-8 animate-pulse rounded-md" />
              <div className="bg-muted/70 h-8 w-8 animate-pulse rounded-md" />
              <div className="bg-muted/70 h-8 flex-1 animate-pulse rounded-full" />
              <div className="bg-muted/70 h-8 w-8 animate-pulse rounded-md" />
              <div className="bg-muted/70 h-8 w-8 animate-pulse rounded-md" />
              <div className="bg-muted/70 h-8 w-8 animate-pulse rounded-md" />
              <div className="bg-muted/70 h-8 w-8 animate-pulse rounded-md" />
            </div>

            <div className="flex justify-center">
              <div className="bg-muted/70 h-8 w-56 animate-pulse rounded-full" />
            </div>
          </div>
        </div>

        <div className="relative min-h-0 flex-1 overflow-hidden">
          <div
            className="absolute inset-0 opacity-45"
            style={{
              backgroundImage:
                "radial-gradient(circle, color-mix(in oklab, var(--foreground) 6%, transparent) 1.2px, transparent 1.2px)",
              backgroundSize: "28px 28px",
            }}
          />

          <div className="absolute inset-0 p-3 sm:p-5">
            <div className="flex h-full w-full items-center justify-center">
              {PREVIEW_GRAPH ? (
                <div className="relative h-full w-full max-w-full">
                  <svg
                    aria-hidden="true"
                    className="h-full w-full"
                    viewBox={`0 0 ${PREVIEW_GRAPH.bottomRight[0]} ${PREVIEW_GRAPH.bottomRight[1]}`}
                    preserveAspectRatio="xMidYMid meet"
                    fill="none"
                  >
                    {PREVIEW_GRAPH.edges.map((edge) => {
                      const child = PREVIEW_GRAPH.nodes[edge.fromId]
                      const parent = PREVIEW_GRAPH.nodes[edge.toId]

                      if (!child || !parent) return null

                      const geometry = getEdgeGeometry(
                        parent.coord,
                        child.coord,
                        PREVIEW_NODE_RADIUS
                      )

                      return (
                        <path
                          key={edge.id}
                          d={getBezierPath(
                            geometry.startX,
                            geometry.startY,
                            geometry.endX,
                            geometry.endY
                          )}
                          stroke="color-mix(in oklab, var(--foreground) 14%, transparent)"
                          strokeWidth="3"
                          strokeLinecap="round"
                          className="animate-pulse"
                        />
                      )
                    })}

                    {Object.values(PREVIEW_GRAPH.nodes).map((node, index) => (
                      <g
                        key={node.id}
                        className="animate-pulse"
                        style={{ animationDelay: `${index * 60}ms` }}
                      >
                        <circle
                          cx={node.coord[0]}
                          cy={node.coord[1]}
                          r={PREVIEW_NODE_RADIUS}
                          fill="color-mix(in oklab, var(--card) 90%, var(--background))"
                          stroke="color-mix(in oklab, var(--foreground) 22%, transparent)"
                          strokeWidth="3"
                        />
                        <rect
                          x={node.coord[0] - 15}
                          y={node.coord[1] - 15}
                          width="30"
                          height="30"
                          rx="13"
                          fill="color-mix(in oklab, var(--foreground) 14%, transparent)"
                        />
                      </g>
                    ))}
                  </svg>

                  <div className="pointer-events-none absolute inset-x-0 bottom-6 flex justify-center px-4">
                    <div className="bg-background/88 border-border/70 flex items-center gap-3 rounded-full border px-4 py-2 shadow-sm backdrop-blur">
                      <span className="bg-foreground/70 h-2.5 w-2.5 animate-pulse rounded-full" />
                      <span className="text-foreground/82 text-sm font-medium">
                        {statusLabel}
                      </span>
                    </div>
                  </div>
                </div>
              ) : null}
            </div>
          </div>
        </div>
      </div>
    </div>
  )
}
