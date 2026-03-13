import {
  ChevronLeft,
  ChevronRight,
  ChevronsLeft,
  ChevronsRight,
  Download,
  FileText,
  Image,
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
      key: "download",
      label: "Download SVG",
      ariaLabel: "Download SVG",
      icon: Download,
      onClick: onDownloadSvg,
    },
    {
      key: "download-png",
      label: "Download PNG",
      ariaLabel: "Download PNG",
      icon: Image,
      onClick: onDownloadPng,
    },
    {
      key: "export-trace",
      label: "Export Trace JSON",
      ariaLabel: "Export Trace JSON",
      icon: FileText,
      onClick: onExportTrace,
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
        <div className="grid grid-cols-4 gap-2 sm:hidden">
          {mobileActions.map((action) => (
            <HeaderActionButton
              key={action.key}
              action={action}
              className="h-9 w-full"
              tooltipSide="top"
            />
          ))}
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
