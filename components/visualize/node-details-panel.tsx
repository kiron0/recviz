"use client"

import { formatNodeValue, getNodeTone } from "@/lib/recursion-visualizer"
import type { RecursionNode } from "@/lib/tree-builder"
import { cn } from "@/lib/utils"
import { Badge } from "@/components/ui/badge"
import { Label } from "@/components/ui/label"
import { Separator } from "@/components/ui/separator"

interface NodeDetailsPanelProps {
  node: RecursionNode
}

export function NodeDetailsPanel({ node }: NodeDetailsPanelProps) {
  const tone = getNodeTone(node)

  return (
    <div
      data-onboarding-target="node-details"
      className="border-border/70 bg-card/40 space-y-4 rounded-xl border p-4 shadow-sm backdrop-blur-sm"
    >
      <div className="space-y-1">
        <Label>Node Details</Label>
        <p className="text-muted-foreground text-sm">
          Inspect the selected function call in the recursion graph.
        </p>
      </div>

      <div className="flex flex-wrap gap-2">
        <Badge variant="default">{node.functionName}</Badge>
        <Badge
          variant="outline"
          className={cn(
            tone === "memoized" &&
              "border-chart-2 bg-chart-2/20 text-chart-2 dark:bg-chart-2/25",
            tone === "base" && "bg-secondary text-secondary-foreground",
            tone === "recursive" && "bg-muted/25 border-muted-foreground/25"
          )}
        >
          {tone === "memoized"
            ? "Memoized"
            : tone === "base"
              ? "Base case"
              : "Recursive call"}
        </Badge>
      </div>

      <div>
        <div className="text-muted-foreground mb-2 text-xs">Arguments</div>
        <code className="border-border/60 bg-muted/30 block rounded-lg border p-3 text-sm wrap-break-word">
          {formatNodeValue(node.arguments)}
        </code>
      </div>

      <div>
        <div className="text-muted-foreground mb-2 text-xs">Return Value</div>
        <code className="border-border/60 bg-muted/30 block rounded-lg border p-3 text-sm wrap-break-word">
          {node.returnValue !== null && node.returnValue !== undefined
            ? formatNodeValue(node.returnValue)
            : "pending"}
        </code>
      </div>

      <Separator />

      <div className="grid grid-cols-2 gap-3 text-sm">
        <div className="border-border/60 bg-muted/25 rounded-lg border p-3">
          <div className="text-muted-foreground text-xs">Depth</div>
          <div className="mt-2 text-lg font-semibold">{node.depth}</div>
        </div>
        <div className="border-border/60 bg-muted/25 rounded-lg border p-3">
          <div className="text-muted-foreground text-xs">Execution</div>
          <div className="mt-2 text-lg font-semibold">
            {node.executionOrder + 1}
          </div>
        </div>
        <div className="border-border/60 bg-muted/25 col-span-full rounded-lg border p-3">
          <div className="text-muted-foreground text-xs">Child Calls</div>
          <div className="mt-2 text-lg font-semibold">
            {node.children.length}
          </div>
        </div>
      </div>
    </div>
  )
}
