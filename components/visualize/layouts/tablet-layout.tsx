"use client"

import { PanelLeftClose, PanelLeftOpen, SlidersHorizontal } from "lucide-react"

import { Button } from "@/components/ui/button"
import { ScrollArea } from "@/components/ui/scroll-area"
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetHeader,
  SheetTitle,
} from "@/components/ui/sheet"

import { SidebarHomeLink, VisualizationCanvasSurface } from "./shared"

export function TabletLayout({
  templateSelectorContent,
  editorContent,
  insightsPanelsContent,
  canvasContent,
  insightsOpen,
  insightsLocked,
  leftSidebarCollapsed,
  onLeftSidebarCollapsedChange,
  onInsightsOpenChange,
}: {
  templateSelectorContent: React.ReactNode
  editorContent: React.ReactNode
  insightsPanelsContent: React.ReactNode
  canvasContent: React.ReactNode
  insightsOpen: boolean
  insightsLocked?: boolean
  leftSidebarCollapsed: boolean
  onLeftSidebarCollapsedChange: (collapsed: boolean) => void
  onInsightsOpenChange: (open: boolean) => void
}) {
  return (
    <>
      <div className="flex min-h-0 flex-1 overflow-hidden">
        {!leftSidebarCollapsed ? (
          <aside className="border-border flex min-h-0 w-[340px] shrink-0 flex-col border-r p-4">
            <div className="flex min-h-0 flex-1 flex-col gap-4">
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
              {templateSelectorContent}
              <div className="flex min-h-0 flex-1 flex-col overflow-hidden">
                {editorContent}
              </div>
            </div>
          </aside>
        ) : null}

        <div className="relative flex min-w-0 flex-1 flex-col overflow-hidden">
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
          <div className="min-h-0 flex-1 p-2">
            <VisualizationCanvasSurface variant="tablet">
              {canvasContent}
            </VisualizationCanvasSurface>
          </div>
          <Button
            type="button"
            size="icon"
            className="absolute right-4 bottom-4 z-30 size-10 rounded-full shadow-lg"
            onClick={() => onInsightsOpenChange(true)}
            aria-label="Open insights panel"
          >
            <SlidersHorizontal className="size-4" />
          </Button>
        </div>
      </div>

      <Sheet
        open={insightsOpen}
        onOpenChange={(open) => {
          if (!open && insightsLocked) return
          onInsightsOpenChange(open)
        }}
      >
        <SheetContent
          side="right"
          className="w-[360px] sm:max-w-[360px]"
          showCloseButton={!insightsLocked}
          onEscapeKeyDown={(event) => {
            if (insightsLocked) {
              event.preventDefault()
            }
          }}
          onPointerDownOutside={(event) => {
            if (insightsLocked) {
              event.preventDefault()
            }
          }}
          onInteractOutside={(event) => {
            if (insightsLocked) {
              event.preventDefault()
            }
          }}
        >
          <SheetHeader className="border-border border-b px-5 py-4 text-left">
            <SheetTitle>Controls and Insights</SheetTitle>
            <SheetDescription>
              Review playback controls, workspace tools, and execution details.
            </SheetDescription>
          </SheetHeader>
          <ScrollArea className="min-h-0 flex-1">
            <div className="px-5 pb-4">{insightsPanelsContent}</div>
          </ScrollArea>
        </SheetContent>
      </Sheet>
    </>
  )
}
