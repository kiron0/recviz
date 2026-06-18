import { Config } from "@/config"
import type { ExecutionTrace, RecursionNode } from "@/utils"

import { VisualizationCanvas } from "./canvas"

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

export function VisualizationEmptyState() {
  return (
    <div className="recviz-empty-state relative h-full overflow-hidden rounded-2xl border">
      <div className="recviz-empty-orb recviz-empty-orb--left" />
      <div className="recviz-empty-orb recviz-empty-orb--right" />
      <div className="recviz-empty-grid-mask absolute inset-0" />

      <div className="relative z-10 flex h-full w-full flex-col px-6 pt-6 pb-[calc(env(safe-area-inset-bottom)+6.5rem)] sm:pb-6">
        <div className="mb-4 flex items-center justify-center gap-2">
          <span className="border-primary/30 bg-primary/10 text-primary rounded-full border px-3 py-1 text-[10px] font-semibold tracking-[0.18em] uppercase">
            Awaiting execution
          </span>
          <span className="border-primary/30 bg-card/30 text-muted-foreground rounded-full border px-3 py-1 text-[10px] font-semibold tracking-[0.12em] uppercase">
            Canvas preview
          </span>
        </div>

        <div className="relative min-h-0 flex-1 overflow-hidden rounded-xl border border-transparent">
          <VisualizationCanvas
            executionId={-1}
            trace={PREVIEW_TRACE}
            currentStep={17}
            showHeader={false}
            showGridPattern={false}
            backgroundStyle="transparent"
            readOnly
            onNodeClick={() => {}}
            onStepChange={() => {}}
          />
        </div>

        <div className="mt-4 text-center">
          <div className="text-foreground text-lg font-semibold">
            {Config.title}
          </div>
          <p className="text-muted-foreground text-sm">{Config.description}</p>
          <p className="text-muted-foreground/90 text-xs">
            By{" "}
            <a
              href={Config.author.website}
              target="_blank"
              rel="noopener noreferrer"
              className="text-primary hover:underline"
            >
              {Config.author.name}
            </a>
          </p>
        </div>
      </div>
    </div>
  )
}
