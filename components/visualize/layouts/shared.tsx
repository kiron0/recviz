"use client"

import Link from "next/link"
import { HouseHeart } from "lucide-react"

import { cn } from "@/lib/utils"
import { Card, CardContent } from "@/components/ui/card"

export function SidebarHomeLink({ compact = false }: { compact?: boolean }) {
  return (
    <div className="flex items-center justify-start">
      <Link
        href="/"
        className="border-border bg-card/80 hover:bg-card text-muted-foreground hover:text-foreground inline-flex items-center gap-2 rounded-full border px-3 py-1.5 text-xs font-medium shadow-sm transition-colors"
        aria-label="Back to home"
        title="Back to home"
      >
        <HouseHeart className="h-3.5 w-3.5" />
        {!compact ? <span>Back to home</span> : null}
      </Link>
    </div>
  )
}

export function VisualizationCanvasSurface({
  variant,
  children,
}: {
  variant: "desktop" | "tablet" | "mobile"
  children: React.ReactNode
}) {
  if (variant === "mobile") {
    return (
      <div
        data-onboarding-target="visualization-canvas"
        className="h-full w-full overflow-hidden"
      >
        {children}
      </div>
    )
  }

  return (
    <Card
      data-onboarding-target="visualization-canvas"
      className={cn(
        "border-border/70 bg-card/40 flex h-full overflow-hidden rounded-xl border py-0 shadow-sm backdrop-blur-sm",
        variant === "tablet" && "rounded-lg"
      )}
    >
      <div className="flex min-h-0 flex-1 flex-col">
        <CardContent className="min-h-0 flex-1 p-0">{children}</CardContent>
      </div>
    </Card>
  )
}
