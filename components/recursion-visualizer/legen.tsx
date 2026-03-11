"use client"

import { cn } from "@/lib/utils"
import { Badge } from "@/components/ui/badge"
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card"

export function Legend() {
  const items = [
    {
      title: "Recursive call",
      description: "Standard function call that expands into more work.",
      tone: "bg-sky-500/15 border-sky-400/40 text-sky-200",
    },
    {
      title: "Base case",
      description:
        "Leaf node that resolves the recursion without spawning children.",
      tone: "bg-violet-500/15 border-violet-400/40 text-violet-200",
    },
    {
      title: "Memoized",
      description:
        "Cached result reused from a previously visited call signature.",
      tone: "bg-emerald-500/15 border-emerald-400/40 text-emerald-200",
    },
  ]

  return (
    <Card className="border-border/70 bg-card/90 shadow-lg">
      <CardHeader className="border-border/60 bg-muted/20 border-b">
        <CardTitle>Legend</CardTitle>
        <CardDescription>
          Visual states used in the recursion graph.
        </CardDescription>
      </CardHeader>
      <CardContent className="space-y-3 pt-6">
        {items.map((item) => (
          <div
            key={item.title}
            className="border-border/60 bg-muted/25 rounded-xl border p-3"
          >
            <Badge variant="outline" className={cn(item.tone)}>
              {item.title}
            </Badge>
            <p className="text-muted-foreground mt-2 text-sm">
              {item.description}
            </p>
          </div>
        ))}
      </CardContent>
    </Card>
  )
}
