"use client"

import Link from "next/link"
import { BarChart3, Code2, HouseHeart, Settings } from "lucide-react"

import { Button } from "@/components/ui/button"
import { DialogHelper } from "@/components/dialog-helper"
import { ThemeSwitcher } from "@/components/theme-switcher"

import { VisualizationCanvasSurface } from "./shared"

export function MobileLayout({
  canvasContent,
  editorPanelsContent,
  optionsContent,
  insightsPanelsContent,
  activePanel,
  onActivePanelChange,
}: {
  canvasContent: React.ReactNode
  editorPanelsContent: React.ReactNode
  optionsContent: React.ReactNode
  insightsPanelsContent: React.ReactNode
  activePanel: "editor" | "options" | "insights" | null
  onActivePanelChange: (panel: "editor" | "options" | "insights" | null) => void
}) {
  return (
    <>
      <div className="relative min-h-0 flex-1 overflow-hidden">
        <VisualizationCanvasSurface variant="mobile">
          {canvasContent}
        </VisualizationCanvasSurface>
        <MobileBottomNav
          onEditorOpen={() => onActivePanelChange("editor")}
          onOptionsOpen={() => onActivePanelChange("options")}
          onInsightsOpen={() => onActivePanelChange("insights")}
        />
      </div>

      <MobileOverlayPanel
        title="Code and Inputs"
        description="Edit the recursive function, templates, and call inputs."
        open={activePanel === "editor"}
        onOpenChange={(open) => onActivePanelChange(open ? "editor" : null)}
      >
        {editorPanelsContent}
      </MobileOverlayPanel>

      <MobileOverlayPanel
        title="Options"
        description="Adjust animation, memoization, theme, and walkthrough tools."
        open={activePanel === "options"}
        onOpenChange={(open) => onActivePanelChange(open ? "options" : null)}
      >
        {optionsContent}
      </MobileOverlayPanel>

      <MobileOverlayPanel
        title="Insights"
        description="Open comparison, workspace, state, and execution summaries."
        open={activePanel === "insights"}
        onOpenChange={(open) => onActivePanelChange(open ? "insights" : null)}
      >
        {insightsPanelsContent}
      </MobileOverlayPanel>
    </>
  )
}

function MobileBottomNav({
  onEditorOpen,
  onOptionsOpen,
  onInsightsOpen,
}: {
  onEditorOpen: () => void
  onOptionsOpen: () => void
  onInsightsOpen: () => void
}) {
  return (
    <div className="border-border bg-background/90 absolute bottom-3 left-1/2 z-40 flex -translate-x-1/2 items-center gap-1 rounded-full border px-3 py-1.5 shadow-lg backdrop-blur-sm">
      <Button
        type="button"
        variant="ghost"
        size="icon"
        onClick={onOptionsOpen}
        aria-label="Open options"
      >
        <Settings />
      </Button>
      <Button
        type="button"
        variant="ghost"
        size="icon"
        onClick={onEditorOpen}
        aria-label="Open editor"
      >
        <Code2 />
      </Button>
      <Button asChild variant="ghost" size="icon" className="size-10">
        <Link href="/" aria-label="Back to home">
          <HouseHeart />
        </Link>
      </Button>
      <Button
        type="button"
        variant="ghost"
        size="icon"
        onClick={onInsightsOpen}
        aria-label="Open insights"
      >
        <BarChart3 />
      </Button>
      <ThemeSwitcher />
    </div>
  )
}

function MobileOverlayPanel({
  title,
  description,
  open,
  onOpenChange,
  children,
}: {
  title: string
  description: string
  open: boolean
  onOpenChange: (open: boolean) => void
  children: React.ReactNode
}) {
  return (
    <DialogHelper
      open={open}
      setOpen={onOpenChange}
      title={title}
      description={description}
      className="flex max-h-[90svh] flex-col overflow-hidden"
    >
      <div className="min-h-0 flex-1 overflow-y-auto">{children}</div>
    </DialogHelper>
  )
}
