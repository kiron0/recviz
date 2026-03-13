"use client"

import { ScrollArea } from "@/components/ui/scroll-area"

import { SidebarHomeLink, VisualizationCanvasSurface } from "./shared"

export function DesktopLayout({
  editorPanelsContent,
  insightsPanelsContent,
  canvasContent,
}: {
  editorPanelsContent: React.ReactNode
  insightsPanelsContent: React.ReactNode
  canvasContent: React.ReactNode
}) {
  return (
    <div className="grid min-h-0 flex-1 gap-4 xl:grid-cols-[340px_minmax(0,1fr)_320px]">
      <div className="flex min-h-0 flex-col gap-4 pr-1">
        <SidebarHomeLink />
        {editorPanelsContent}
      </div>

      <div className="min-h-0">
        <VisualizationCanvasSurface variant="desktop">
          {canvasContent}
        </VisualizationCanvasSurface>
      </div>

      <div className="min-h-0 pl-1">
        <ScrollArea className="h-full">{insightsPanelsContent}</ScrollArea>
      </div>
    </div>
  )
}
