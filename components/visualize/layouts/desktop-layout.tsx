"use client"

import { PanelLeftClose, PanelLeftOpen, PanelRightOpen } from "lucide-react"

import { Button } from "@/components/ui/button"
import { ScrollArea } from "@/components/ui/scroll-area"

import { SidebarHomeLink, VisualizationCanvasSurface } from "./shared"

export function DesktopLayout({
  editorPanelsContent,
  insightsPanelsContent,
  canvasContent,
  leftSidebarCollapsed,
  onLeftSidebarCollapsedChange,
  rightSidebarCollapsed,
  onRightSidebarCollapsedChange,
}: {
  editorPanelsContent: React.ReactNode
  insightsPanelsContent: React.ReactNode
  canvasContent: React.ReactNode
  leftSidebarCollapsed: boolean
  onLeftSidebarCollapsedChange: (collapsed: boolean) => void
  rightSidebarCollapsed: boolean
  onRightSidebarCollapsedChange: (collapsed: boolean) => void
}) {
  return (
    <div
      className="grid min-h-0 flex-1 gap-4"
      style={{
        gridTemplateColumns: rightSidebarCollapsed
          ? leftSidebarCollapsed
            ? "minmax(0,1fr)"
            : "340px minmax(0,1fr)"
          : leftSidebarCollapsed
            ? "minmax(0,1fr) 320px"
            : "340px minmax(0,1fr) 320px",
      }}
    >
      {!leftSidebarCollapsed ? (
        <div className="flex min-h-0 flex-col gap-4 pr-1">
          <div className="flex items-center justify-between gap-3">
            <SidebarHomeLink />
            <Button
              type="button"
              variant="outline"
              size="icon"
              className="shrink-0"
              onClick={() => onLeftSidebarCollapsedChange(true)}
              aria-label="Collapse left sidebar"
              title="Collapse left sidebar"
            >
              <PanelLeftClose className="size-4" />
            </Button>
          </div>
          {editorPanelsContent}
        </div>
      ) : null}

      <div className="relative min-h-0">
        {leftSidebarCollapsed ? (
          <div className="absolute bottom-4 left-4 z-30">
            <Button
              type="button"
              size="icon"
              className="size-10 rounded-full shadow-lg"
              onClick={() => onLeftSidebarCollapsedChange(false)}
              aria-label="Expand left sidebar"
              title="Expand left sidebar"
            >
              <PanelLeftOpen className="size-4" />
            </Button>
          </div>
        ) : null}
        {rightSidebarCollapsed ? (
          <div className="absolute right-4 bottom-4 z-30">
            <Button
              type="button"
              size="icon"
              className="size-10 rounded-full shadow-lg"
              onClick={() => onRightSidebarCollapsedChange(false)}
              aria-label="Expand right sidebar"
              title="Expand right sidebar"
            >
              <PanelRightOpen className="size-4" />
            </Button>
          </div>
        ) : null}
        <VisualizationCanvasSurface variant="desktop">
          {canvasContent}
        </VisualizationCanvasSurface>
      </div>

      {!rightSidebarCollapsed ? (
        <div className="min-h-0 pl-1">
          <ScrollArea className="h-full">{insightsPanelsContent}</ScrollArea>
        </div>
      ) : null}
    </div>
  )
}
