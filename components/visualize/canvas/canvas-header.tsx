import * as React from "react"
import {
  ChevronLeft,
  ChevronRight,
  ChevronsLeft,
  ChevronsRight,
  Download,
  RotateCcw,
  type LucideIcon,
} from "lucide-react"

import { cn } from "@/lib/utils"
import { Button } from "@/components/ui/button"
import { Slider } from "@/components/ui/slider"
import {
  Tooltip,
  TooltipContent,
  TooltipTrigger,
} from "@/components/ui/tooltip"
import { DialogHelper } from "@/components/dialog-helper"

const STEPPER_BUTTON_CLASS =
  "text-foreground hover:bg-accent/70 hover:text-foreground disabled:opacity-100 disabled:text-muted-foreground disabled:hover:bg-transparent"

interface HeaderAction {
  key: string
  label: string
  ariaLabel: string
  icon: LucideIcon
  onClick: () => void
  disabled?: boolean
}

export interface CanvasHeaderTheme {
  headerBackground: string
  border: string
  primaryText: string
  secondaryText: string
  activeEdge: string
}

interface CanvasHeaderProps {
  currentStep: number
  maxTime: number
  onStepChange: (step: number) => void
  onReplay?: () => void
  onDownloadSvg: () => void
  onDownloadPng: () => void
  onExportTrace: () => void
  currentLog: string
  timelineLabelId: string
  canvasTheme: CanvasHeaderTheme
}

export function CanvasHeader({
  currentStep,
  maxTime,
  onStepChange,
  onReplay,
  onDownloadSvg,
  onDownloadPng,
  onExportTrace,
  currentLog,
  timelineLabelId,
  canvasTheme,
}: CanvasHeaderProps) {
  const leadingActions: HeaderAction[] = [
    {
      key: "first",
      label: "First step",
      ariaLabel: "Go to first step",
      icon: ChevronsLeft,
      onClick: () => onStepChange(0),
      disabled: currentStep <= 0,
    },
    {
      key: "previous",
      label: "Previous step",
      ariaLabel: "Go to previous step",
      icon: ChevronLeft,
      onClick: () => onStepChange(Math.max(0, currentStep - 1)),
      disabled: currentStep <= 0,
    },
  ]
  const trailingActions: HeaderAction[] = [
    {
      key: "next",
      label: "Next step",
      ariaLabel: "Go to next step",
      icon: ChevronRight,
      onClick: () => onStepChange(Math.min(maxTime, currentStep + 1)),
      disabled: currentStep >= maxTime,
    },
    {
      key: "last",
      label: "Last step",
      ariaLabel: "Go to last step",
      icon: ChevronsRight,
      onClick: () => onStepChange(maxTime),
      disabled: currentStep >= maxTime,
    },
    {
      key: "replay",
      label: "Replay animation",
      ariaLabel: "Replay visualization animation",
      icon: RotateCcw,
      onClick: () => onReplay?.(),
      disabled: currentStep < maxTime || !onReplay,
    },
  ]
  const mobileActions = [...leadingActions, ...trailingActions]

  return (
    <div
      data-onboarding-target="canvas-timeline"
      className="border-b px-3 py-3 backdrop-blur sm:px-5 sm:py-4"
      style={{
        borderColor: canvasTheme.border,
        backgroundColor: canvasTheme.headerBackground,
      }}
    >
      <div className="space-y-2 sm:space-y-0">
        <div
          className="text-[11px] sm:hidden"
          style={{ color: canvasTheme.secondaryText }}
        >
          Timeline
        </div>
        <div className="min-w-0 px-1 sm:hidden">
          <Slider
            aria-labelledby={timelineLabelId}
            value={[currentStep]}
            min={0}
            max={maxTime}
            step={1}
            onValueChange={(value) => onStepChange(value[0] ?? 0)}
            className="recviz-stepper"
          />
        </div>
        <div className="grid grid-cols-6 gap-2 sm:hidden">
          {mobileActions.map((action) => (
            <HeaderActionButton
              key={action.key}
              action={action}
              className="h-9 w-full"
              tooltipSide="top"
            />
          ))}
          <ExportOptionsButton
            onDownloadSvg={onDownloadSvg}
            onDownloadPng={onDownloadPng}
            onExportTrace={onExportTrace}
            className="h-9 w-full"
            tooltipSide="top"
          />
        </div>

        <div className="hidden items-center gap-2 sm:flex">
          {leadingActions.map((action) => (
            <HeaderActionButton
              key={action.key}
              action={action}
              className="size-8"
              tooltipSide="bottom"
            />
          ))}
          <div className="min-w-0 flex-1 px-1">
            <Slider
              aria-labelledby={timelineLabelId}
              value={[currentStep]}
              min={0}
              max={maxTime}
              step={1}
              onValueChange={(value) => onStepChange(value[0] ?? 0)}
              className="recviz-stepper"
            />
          </div>
          {trailingActions.map((action) => (
            <HeaderActionButton
              key={action.key}
              action={action}
              className="size-8"
              tooltipSide="bottom"
            />
          ))}
          <ExportOptionsButton
            onDownloadSvg={onDownloadSvg}
            onDownloadPng={onDownloadPng}
            onExportTrace={onExportTrace}
            className="size-8"
            tooltipSide="bottom"
          />
        </div>
      </div>

      <div className="mt-3 flex justify-center">
        <div
          role="status"
          aria-live="polite"
          aria-atomic="true"
          className="inline-flex max-w-full items-center gap-2 rounded-full border px-3 py-1.5 text-xs font-medium"
          style={{
            borderColor: "color-mix(in oklab, var(--border) 60%, transparent)",
            backgroundColor:
              "color-mix(in oklab, var(--card) 60%, transparent)",
            color: canvasTheme.primaryText,
          }}
        >
          <span
            className="size-1.5 shrink-0 rounded-full"
            style={{ backgroundColor: canvasTheme.activeEdge }}
          />
          <span className="truncate font-mono text-[11px] sm:text-xs">
            {currentLog}
          </span>
        </div>
      </div>
      <span id={timelineLabelId} className="sr-only">
        Execution timeline
      </span>
    </div>
  )
}

function ExportOptionsButton({
  onDownloadSvg,
  onDownloadPng,
  onExportTrace,
  className,
  tooltipSide,
}: {
  onDownloadSvg: () => void
  onDownloadPng: () => void
  onExportTrace: () => void
  className: string
  tooltipSide: "top" | "bottom"
}) {
  const [open, setOpen] = React.useState(false)

  const exportOptions = [
    {
      key: "svg",
      title: "Download SVG",
      description: "Vector export for slides, docs, and further editing.",
      onSelect: onDownloadSvg,
    },
    {
      key: "png",
      title: "Download PNG",
      description: "Raster export for quick sharing and image embeds.",
      onSelect: onDownloadPng,
    },
    {
      key: "trace",
      title: "Export Trace JSON",
      description: "Structured execution data for offline analysis.",
      onSelect: onExportTrace,
    },
  ] as const

  return (
    <>
      <Tooltip>
        <TooltipTrigger asChild>
          <Button
            type="button"
            variant="ghost"
            size="icon"
            className={cn(className, STEPPER_BUTTON_CLASS)}
            aria-label="Open export options"
            onClick={() => setOpen(true)}
          >
            <Download className="size-4" />
          </Button>
        </TooltipTrigger>
        <TooltipContent side={tooltipSide} sideOffset={8}>
          Export options
        </TooltipContent>
      </Tooltip>

      <DialogHelper
        open={open}
        setOpen={setOpen}
        title="Export Canvas"
        description="Choose the format that matches how you want to reuse this run."
        className="max-w-xl"
      >
        <div className="grid gap-3">
          {exportOptions.map((option) => (
            <Button
              key={option.key}
              type="button"
              variant="outline"
              className="flex h-auto flex-col items-start gap-1.5 px-4 py-3 text-left"
              onClick={() => {
                option.onSelect()
                setOpen(false)
              }}
            >
              <span className="text-sm font-semibold">{option.title}</span>
              <span className="text-muted-foreground text-xs leading-relaxed">
                {option.description}
              </span>
            </Button>
          ))}
        </div>
      </DialogHelper>
    </>
  )
}

function HeaderActionButton({
  action,
  className,
  tooltipSide,
}: {
  action: HeaderAction
  className: string
  tooltipSide: "top" | "bottom"
}) {
  const Icon = action.icon

  return (
    <Tooltip>
      <TooltipTrigger asChild>
        <Button
          type="button"
          variant="ghost"
          size="icon"
          className={cn(className, STEPPER_BUTTON_CLASS)}
          onClick={action.onClick}
          disabled={action.disabled}
          aria-label={action.ariaLabel}
        >
          <Icon className="size-4" />
        </Button>
      </TooltipTrigger>
      <TooltipContent side={tooltipSide} sideOffset={8}>
        {action.label}
      </TooltipContent>
    </Tooltip>
  )
}
