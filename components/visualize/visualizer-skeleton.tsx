"use client"

import {
  buildViewerGraph,
  ExecutionTrace,
  getBezierPath,
  getEdgeGeometry,
  RecursionNode,
} from "@/utils"

import { cn } from "@/lib/utils"
import { ScrollArea } from "@/components/ui/scroll-area"

import { VisualizationCanvasSurface } from "./layouts/shared"

function makePreviewNode(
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
  const n7 = makePreviewNode("node-7", [1], 3, 7, 1, { isBaseCase: true })
  const n8 = makePreviewNode("node-8", [0], 3, 8, 0, { isBaseCase: true })
  const n3 = makePreviewNode("node-3", [2], 2, 3, 1, { children: [n7, n8] })
  const n4 = makePreviewNode("node-4", [1], 2, 4, 1, { isBaseCase: true })
  const n5 = makePreviewNode("node-5", [1], 2, 5, 1, { isBaseCase: true })
  const n6 = makePreviewNode("node-6", [0], 2, 6, 0, { isBaseCase: true })
  const n1 = makePreviewNode("node-1", [3], 1, 1, 2, { children: [n3, n4] })
  const n2 = makePreviewNode("node-2", [2], 1, 2, 1, { children: [n5, n6] })
  const n0 = makePreviewNode("node-0", [4], 0, 0, 3, { children: [n1, n2] })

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

function SkeletonBlock({ className }: { className?: string }) {
  return (
    <div className={cn("bg-muted/70 animate-pulse rounded-md", className)} />
  )
}

function IconButtonSkeleton({
  className,
  compact = false,
}: {
  className?: string
  compact?: boolean
}) {
  return (
    <SkeletonBlock
      className={cn(
        "flex items-center justify-center rounded-md",
        compact ? "size-9" : "size-10 rounded-full",
        className
      )}
    />
  )
}

function SidebarHomeLinkSkeleton() {
  return <SkeletonBlock className="h-8 w-28 rounded-full" />
}

function PanelCard({
  className,
  children,
}: {
  className?: string
  children: React.ReactNode
}) {
  return (
    <div
      className={cn(
        "border-border/70 bg-card/40 rounded-xl border p-4 shadow-sm backdrop-blur-sm",
        className
      )}
    >
      {children}
    </div>
  )
}

function TemplateSelectorSkeleton() {
  return (
    <PanelCard className="space-y-3">
      <SkeletonBlock className="h-4 w-20" />
      <SkeletonBlock className="h-10 w-full rounded-lg" />
    </PanelCard>
  )
}

function CodeEditorSkeleton({
  constrained = false,
}: {
  constrained?: boolean
}) {
  return (
    <div
      className={cn(
        "flex min-h-0 flex-col overflow-hidden",
        constrained ? "flex-1" : "lg:flex-1"
      )}
    >
      <ScrollArea
        className={cn("min-h-0 flex-1", constrained ? "pr-1" : "lg:pr-1")}
      >
        <div className="space-y-4 pb-4">
          <PanelCard className="space-y-4">
            <div className="flex items-center justify-between">
              <SkeletonBlock className="h-4 w-36" />
              <SkeletonBlock className="size-7 rounded-md" />
            </div>
            <div className="space-y-3">
              {Array.from({ length: 2 }).map((_, index) => (
                <div
                  key={`global-${index}`}
                  className="grid grid-cols-[minmax(0,120px)_20px_minmax(0,1fr)] gap-2"
                >
                  <SkeletonBlock className="h-10 w-full rounded-lg" />
                  <div className="flex items-center justify-center">
                    <SkeletonBlock className="h-4 w-3" />
                  </div>
                  <SkeletonBlock className="h-10 w-full rounded-lg" />
                </div>
              ))}
            </div>
          </PanelCard>

          <PanelCard className="space-y-3">
            <div className="flex items-center justify-between">
              <SkeletonBlock className="h-4 w-24" />
              <SkeletonBlock className="h-7 w-16 rounded-md" />
            </div>
            <SkeletonBlock className="h-48 w-full rounded-lg" />
          </PanelCard>

          <PanelCard className="space-y-4">
            <SkeletonBlock className="h-4 w-20" />
            <div className="space-y-4">
              {Array.from({ length: 3 }).map((_, index) => (
                <div key={`param-${index}`} className="space-y-2">
                  <SkeletonBlock className="h-3 w-24" />
                  <SkeletonBlock className="h-10 w-full rounded-lg" />
                </div>
              ))}
            </div>
          </PanelCard>
        </div>
      </ScrollArea>

      <PanelCard className={cn(constrained ? "mt-0" : "mt-4 lg:mt-0")}>
        <div className="flex flex-col gap-3 sm:flex-row">
          <SkeletonBlock className="h-11 w-full rounded-lg sm:flex-1" />
          <SkeletonBlock className="h-11 w-full rounded-lg sm:flex-1" />
        </div>
      </PanelCard>
    </div>
  )
}

function CanvasSkeleton() {
  const content = (
    <div className="relative h-full overflow-hidden rounded-2xl border">
      <div className="bg-primary/8 absolute top-12 left-10 h-44 w-44 rounded-full blur-3xl" />
      <div className="bg-primary/10 absolute right-8 bottom-16 h-52 w-52 rounded-full blur-3xl" />
      <div
        className="absolute inset-0 opacity-60"
        style={{
          backgroundImage:
            "linear-gradient(to right, color-mix(in oklab, var(--border) 24%, transparent) 1px, transparent 1px), linear-gradient(to bottom, color-mix(in oklab, var(--border) 24%, transparent) 1px, transparent 1px)",
          backgroundSize: "28px 28px",
          maskImage:
            "radial-gradient(circle at center, black 30%, transparent 82%)",
        }}
      />

      <div className="relative z-10 flex h-full w-full flex-col px-6 pt-6 pb-[calc(env(safe-area-inset-bottom)+6.5rem)] sm:pb-6">
        <div className="mb-4 flex items-center justify-center gap-2">
          <SkeletonBlock className="h-6 w-34 rounded-full" />
          <SkeletonBlock className="h-6 w-30 rounded-full" />
        </div>

        <div className="relative min-h-0 flex-1 overflow-hidden rounded-xl border border-transparent">
          <div
            className="absolute inset-0"
            style={{
              backgroundImage:
                "radial-gradient(circle, color-mix(in oklab, var(--foreground) 6%, transparent) 1.2px, transparent 1.2px)",
              backgroundSize: "28px 28px",
            }}
          />
          <div className="absolute inset-0 p-2 sm:p-3">
            <div className="flex h-full w-full items-center justify-center">
              {PREVIEW_GRAPH ? (
                <svg
                  aria-hidden="true"
                  className="h-full w-full max-w-full"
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
                        x={node.coord[0] - 13}
                        y={node.coord[1] - 7}
                        width="26"
                        height="14"
                        rx="7"
                        fill="color-mix(in oklab, var(--foreground) 14%, transparent)"
                      />
                    </g>
                  ))}
                </svg>
              ) : null}
            </div>
          </div>
        </div>

        <div className="mt-4 flex flex-col items-center text-center">
          <SkeletonBlock className="h-6 w-32 rounded-md" />
          <SkeletonBlock className="mt-2 h-4 w-56 rounded-md" />
          <SkeletonBlock className="mt-2 h-3 w-40 rounded-md" />
        </div>
      </div>
    </div>
  )

  return <div className="h-full w-full overflow-hidden">{content}</div>
}

function InsightsSkeleton() {
  return (
    <div className="grid gap-4">
      {Array.from({ length: 5 }).map((_, index) => (
        <PanelCard key={`insight-${index}`} className="space-y-3">
          <div className="flex items-center justify-between gap-3">
            <SkeletonBlock className="h-4 w-28" />
            {index === 0 ? (
              <SkeletonBlock className="h-8 w-8 rounded-md" />
            ) : null}
          </div>
          <SkeletonBlock className="h-10 w-full rounded-lg" />
          <SkeletonBlock className="h-10 w-full rounded-lg" />
          <SkeletonBlock className="h-24 w-full rounded-lg" />
        </PanelCard>
      ))}
    </div>
  )
}

function DesktopSkeletonLayout({
  editorPanelsContent,
  insightsPanelsContent,
  canvasContent,
}: {
  editorPanelsContent: React.ReactNode
  insightsPanelsContent: React.ReactNode
  canvasContent: React.ReactNode
}) {
  return (
    <div
      className="grid min-h-0 flex-1 transition-[grid-template-columns] duration-300 ease-[cubic-bezier(0.22,1,0.36,1)]"
      style={{
        gridTemplateColumns: "356px minmax(0,1fr) 336px",
      }}
    >
      <div className="min-w-0 overflow-hidden pr-4 opacity-100 delay-75">
        <div className="flex h-full min-h-0 w-[340px] flex-col gap-4">
          <div className="flex items-center justify-between gap-3">
            <SidebarHomeLinkSkeleton />
            <IconButtonSkeleton compact className="shrink-0" />
          </div>
          {editorPanelsContent}
        </div>
      </div>

      <div className="relative min-h-0">
        <VisualizationCanvasSurface variant="desktop">
          {canvasContent}
        </VisualizationCanvasSurface>
      </div>

      <div className="min-w-0 overflow-hidden pl-4 opacity-100 delay-75">
        <div className="h-full w-[320px]">
          <ScrollArea className="h-full">{insightsPanelsContent}</ScrollArea>
        </div>
      </div>
    </div>
  )
}

function TabletSkeletonLayout({
  templateSelectorContent,
  editorContent,
  insightsPanelsContent,
  canvasContent,
}: {
  templateSelectorContent: React.ReactNode
  editorContent: React.ReactNode
  insightsPanelsContent: React.ReactNode
  canvasContent: React.ReactNode
}) {
  return (
    <>
      <div className="flex min-h-0 flex-1 overflow-hidden">
        <aside
          className="border-border min-h-0 shrink-0 overflow-hidden border-r"
          style={{ width: 340 }}
        >
          <div className="flex h-full min-h-0 w-[340px] flex-col gap-4 p-4">
            <div className="flex min-h-0 flex-1 flex-col gap-4">
              <div className="flex items-center justify-between gap-3">
                <SidebarHomeLinkSkeleton />
                <IconButtonSkeleton compact className="shrink-0" />
              </div>
              {templateSelectorContent}
              <div className="flex min-h-0 flex-1 flex-col overflow-hidden">
                {editorContent}
              </div>
            </div>
          </div>
        </aside>

        <div className="relative flex min-w-0 flex-1 flex-col overflow-hidden">
          <div className="min-h-0 flex-1 p-2">
            <VisualizationCanvasSurface variant="tablet">
              {canvasContent}
            </VisualizationCanvasSurface>
          </div>
          <IconButtonSkeleton className="absolute right-4 bottom-4 z-30" />
        </div>
      </div>

      <div className="sr-only" aria-hidden="true">
        {insightsPanelsContent}
      </div>
    </>
  )
}

function MobileBottomNavSkeleton() {
  return (
    <div className="border-border bg-background/90 absolute bottom-3 left-1/2 z-40 flex -translate-x-1/2 items-center gap-1 rounded-full border px-3 py-1.5 shadow-lg backdrop-blur-sm">
      {Array.from({ length: 5 }).map((_, index) => (
        <IconButtonSkeleton
          key={`mobile-nav-${index}`}
          compact
          className="rounded-full"
        />
      ))}
    </div>
  )
}

function MobileSkeletonLayout({
  canvasContent,
}: {
  canvasContent: React.ReactNode
}) {
  return (
    <div className="relative min-h-0 flex-1 overflow-hidden">
      <VisualizationCanvasSurface variant="mobile">
        {canvasContent}
      </VisualizationCanvasSurface>
      <MobileBottomNavSkeleton />
    </div>
  )
}

export function VisualizerSkeleton() {
  const canvasContent = <CanvasSkeleton />
  const editorPanelsContent = (
    <div className="flex min-h-0 flex-1 flex-col gap-4">
      <TemplateSelectorSkeleton />
      <CodeEditorSkeleton />
    </div>
  )
  const tabletEditorContent = <CodeEditorSkeleton constrained />
  const insightsPanelsContent = <InsightsSkeleton />

  return (
    <div className="bg-background text-foreground flex h-svh flex-col overflow-hidden md:h-dvh">
      <main className="flex min-h-0 flex-1 flex-col overflow-hidden xl:p-5">
        <div className="flex min-h-0 flex-1 flex-col md:hidden">
          <MobileSkeletonLayout canvasContent={canvasContent} />
        </div>

        <div className="hidden min-h-0 flex-1 overflow-hidden md:flex xl:hidden">
          <TabletSkeletonLayout
            templateSelectorContent={<TemplateSelectorSkeleton />}
            editorContent={tabletEditorContent}
            insightsPanelsContent={insightsPanelsContent}
            canvasContent={canvasContent}
          />
        </div>

        <div className="hidden min-h-0 flex-1 xl:flex">
          <DesktopSkeletonLayout
            editorPanelsContent={editorPanelsContent}
            insightsPanelsContent={insightsPanelsContent}
            canvasContent={canvasContent}
          />
        </div>
      </main>
    </div>
  )
}
