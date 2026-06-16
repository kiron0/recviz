"use client"

import { PanelLeftClose, PanelLeftOpen, PanelRightOpen } from "lucide-react"

import { cn } from "@/lib/utils"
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
  const editorSidebarId = "recviz-desktop-editor-sidebar"
  const insightsSidebarId = "recviz-desktop-insights-sidebar"

  return (
    <div
      className="grid min-h-0 flex-1 transition-[grid-template-columns] duration-300 ease-[cubic-bezier(0.22,1,0.36,1)]"
      style={{
        gridTemplateColumns: `${leftSidebarCollapsed ? "0px" : "356px"} minmax(0,1fr) ${rightSidebarCollapsed ? "0px" : "336px"}`,
      }}
    >
      <div
        id={editorSidebarId}
        className={cn(
          "min-w-0 overflow-hidden transition-[opacity,padding] duration-200",
          leftSidebarCollapsed
            ? "pointer-events-none pr-0 opacity-0"
            : "pr-4 opacity-100 delay-75"
        )}
        style={{ width: leftSidebarCollapsed ? 0 : 356 }}
      >
        <div className="flex h-full min-h-0 w-[340px] flex-col gap-4">
          <div className="flex items-center justify-between gap-3">
            <SidebarHomeLink />
            <Button
              type="button"
              variant="outline"
              size="icon"
              className="shrink-0"
              onClick={() => onLeftSidebarCollapsedChange(true)}
              aria-label="Collapse left sidebar"
              aria-controls={editorSidebarId}
              aria-expanded={!leftSidebarCollapsed}
              title="Collapse left sidebar"
            >
              <PanelLeftClose className="size-4" />
            </Button>
          </div>
          {editorPanelsContent}
        </div>
      </div>

      <div className="relative min-h-0">
        {leftSidebarCollapsed ? (
          <div className="absolute bottom-4 left-4 z-30">
            <Button
              type="button"
              size="icon"
              className="size-10 rounded-full shadow-lg"
              onClick={() => onLeftSidebarCollapsedChange(false)}
              aria-label="Expand left sidebar"
              aria-controls={editorSidebarId}
              aria-expanded={leftSidebarCollapsed}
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
              aria-controls={insightsSidebarId}
              aria-expanded={rightSidebarCollapsed}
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

      <div
        id={insightsSidebarId}
        className={cn(
          "min-w-0 overflow-hidden transition-[opacity,padding] duration-200",
          rightSidebarCollapsed
            ? "pointer-events-none pl-0 opacity-0"
            : "pl-4 opacity-100 delay-75"
        )}
        style={{ width: rightSidebarCollapsed ? 0 : 336 }}
      >
        <div className="h-full w-[320px]">
          <ScrollArea className="h-full">{insightsPanelsContent}</ScrollArea>
        </div>
      </div>
    </div>
  )
}
