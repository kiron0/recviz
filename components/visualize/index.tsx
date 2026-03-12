"use client"

import * as React from "react"
import Image from "next/image"
import Link from "next/link"
import { Home, Loader2 } from "lucide-react"

import { DEFAULT_MAX_STEPS } from "@/lib/executor"
import type { RecursionTemplateValue } from "@/lib/templates"
import {
  CUSTOM_BOILERPLATE_CODE,
  CUSTOM_TEMPLATE_KEY,
  RECURSION_TEMPLATES,
} from "@/lib/templates"
import type { RecursionNode } from "@/lib/tree-builder"
import { useRecursionExecution } from "@/hooks/use-recursion-execution"
import { Card, CardContent } from "@/components/ui/card"
import { Label } from "@/components/ui/label"
import { ScrollArea } from "@/components/ui/scroll-area"

import { VisualizationCanvas } from "./canvas"
import { CodeEditor } from "./code-editor"
import { ControlPanel } from "./control-panel"
import { NodeDetailsPanel } from "./node-details-panel"
import { TemplateSelector } from "./template-selector"
import { Config } from "@/config"

const LS_CUSTOM_CODE = "recviz_custom_code"
const LS_CUSTOM_PARAMS = "recviz_custom_params"

function loadCustomCode(): string {
  try {
    return localStorage.getItem(LS_CUSTOM_CODE) ?? CUSTOM_BOILERPLATE_CODE
  } catch {
    return CUSTOM_BOILERPLATE_CODE
  }
}

function loadCustomParams(): RecursionTemplateValue[] {
  try {
    const raw = localStorage.getItem(LS_CUSTOM_PARAMS)
    if (!raw) return []
    return JSON.parse(raw) as RecursionTemplateValue[]
  } catch {
    return []
  }
}

export function Visualizer() {
  const [selectedTemplate, setSelectedTemplate] = React.useState("fibonacci")
  const [code, setCode] = React.useState(RECURSION_TEMPLATES.fibonacci.code)
  const [enableStepByStepAnimation, setEnableStepByStepAnimation] =
    React.useState(true)
  const [enableMemoization, setEnableMemoization] = React.useState(false)
  const [selectedNode, setSelectedNode] =
    React.useState<RecursionNode | null>(null)

  const [customParams, setCustomParams] =
    React.useState<RecursionTemplateValue[]>([])

  const isCustomMode = selectedTemplate === CUSTOM_TEMPLATE_KEY

  const template = isCustomMode
    ? { ...RECURSION_TEMPLATES[CUSTOM_TEMPLATE_KEY], parameters: customParams }
    : RECURSION_TEMPLATES[selectedTemplate]

  React.useEffect(() => {
    if (!isCustomMode) return
    try {
      localStorage.setItem(LS_CUSTOM_CODE, code)
    } catch {}
  }, [isCustomMode, code])

  React.useEffect(() => {
    if (!isCustomMode) return
    try {
      localStorage.setItem(LS_CUSTOM_PARAMS, JSON.stringify(customParams))
    } catch {}
  }, [isCustomMode, customParams])

  const {
    trace,
    executionId,
    currentStep,
    isLoading,
    error,
    executionSpeed,
    result,
    executionTime,
    executeWithArgs,
    clearExecution,
    setCurrentStep,
    setExecutionSpeed,
    getTreeRoot,
  } = useRecursionExecution({
    code,
    argumentTypes: template.parameters.map((parameter) => parameter.type),
    enableStepByStepAnimation,
    enableMemoization,
    maxSteps: DEFAULT_MAX_STEPS,
  })

  const treeRoot = getTreeRoot()

  const handleTemplateSelect = (templateName: string) => {
    if (templateName === CUSTOM_TEMPLATE_KEY) {
      const savedCode = loadCustomCode()
      const savedParams = loadCustomParams()
      setCustomParams(savedParams)
      setCode(savedCode)
    } else {
      setCode(RECURSION_TEMPLATES[templateName].code)
    }
    setSelectedTemplate(templateName)
    setSelectedNode(null)
  }

  const handleCustomParametersChange = (params: RecursionTemplateValue[]) => {
    setCustomParams(params)
  }

  const handleExecute = (
    args: string[],
    globalVariables: Array<{ name: string; value: string }>
  ) => {
    setSelectedNode(null)
    executeWithArgs(args, globalVariables)
  }

  const handleClear = () => {
    setSelectedNode(null)
    clearExecution()
  }

  return (
    <div className="bg-background text-foreground flex min-h-dvh flex-col overflow-x-hidden lg:h-dvh lg:overflow-hidden">
      <main
        id="main-content"
        className="flex-1 p-3 sm:p-4 lg:overflow-hidden lg:p-5"
      >
        <h1 className="sr-only">
          RecViz recursion visualizer — {Config.description}
        </h1>
        <div className="mb-3 flex items-center justify-start gap-2 sm:mb-4 lg:hidden">
          <Link
            href="/"
            className="border-border bg-card/80 hover:bg-card text-muted-foreground hover:text-foreground inline-flex items-center gap-2 rounded-full border px-3 py-1.5 text-xs font-medium shadow-sm transition-colors"
            aria-label="Back to home"
          >
            <Home className="h-3.5 w-3.5" />
            <span>Back to home</span>
          </Link>
        </div>
        <div className="grid min-h-0 gap-4 lg:h-full lg:grid-cols-[340px_minmax(0,1fr)_320px]">
          <div className="order-2 flex flex-col gap-4 lg:order-1 lg:min-h-0 lg:pr-1">
            <div className="hidden items-center justify-start lg:flex">
              <Link
                href="/"
                className="border-border bg-card/80 hover:bg-card text-muted-foreground hover:text-foreground inline-flex items-center gap-2 rounded-full border px-3 py-1.5 text-xs font-medium shadow-sm transition-colors"
                aria-label="Back to home"
              >
                <Home className="h-3.5 w-3.5" />
                <span className="hidden sm:inline">Back to home</span>
              </Link>
            </div>
            <div className="flex flex-col gap-4 lg:min-h-0 lg:flex-1">
              <TemplateSelector
                selectedTemplate={selectedTemplate}
                onTemplateSelect={handleTemplateSelect}
              />

              <CodeEditor
                key={selectedTemplate}
                code={code}
                onCodeChange={setCode}
                globalVariables={template.globalVariables}
                parameters={template.parameters}
                onExecute={handleExecute}
                onClear={handleClear}
                canClear={Boolean(trace)}
                isLoading={isLoading}
                error={error}
                isCustomMode={isCustomMode}
                onCustomParametersChange={handleCustomParametersChange}
              />
            </div>
          </div>

          <div className="order-1 min-h-105 sm:min-h-130 lg:order-2 lg:min-h-0">
            <Card className="border-border/70 bg-card/40 flex h-full overflow-hidden rounded-xl border py-0 shadow-sm backdrop-blur-sm">
              <div className="flex min-h-0 flex-1 flex-col">
                <CardContent className="min-h-0 flex-1 p-0">
                  {isLoading ? (
                    <div
                      role="status"
                      aria-live="polite"
                      className="flex h-full flex-col items-center justify-center gap-4 bg-[radial-gradient(circle_at_top,rgba(14,165,233,0.12),transparent_30%),linear-gradient(180deg,#f8fbff_0%,#e7efff_100%)] dark:bg-[radial-gradient(circle_at_top,rgba(59,130,246,0.14),transparent_30%),linear-gradient(180deg,#14181f_0%,#0b0e13_100%)]"
                    >
                      <Loader2 className="text-primary size-8 animate-spin" />
                      <p className="text-muted-foreground text-sm font-medium">
                        Processing recursion…
                      </p>
                      <p className="text-muted-foreground/80 text-xs">
                        Building execution trace
                      </p>
                    </div>
                  ) : trace && treeRoot ? (
                    <VisualizationCanvas
                      executionId={executionId}
                      trace={trace}
                      currentStep={currentStep}
                      onNodeClick={(node) => setSelectedNode(node)}
                      onStepChange={setCurrentStep}
                    />
                  ) : (
                    <div className="flex h-full items-center justify-center bg-[radial-gradient(circle_at_top,rgba(14,165,233,0.12),transparent_30%),linear-gradient(180deg,#f8fbff_0%,#e7efff_100%)] px-6 text-center text-slate-600 dark:bg-[radial-gradient(circle_at_top,rgba(59,130,246,0.14),transparent_30%),linear-gradient(180deg,#14181f_0%,#0b0e13_100%)] dark:text-white/70">
                      <div className="max-w-xl space-y-4 rounded-2xl border border-slate-200/80 bg-white/70 px-6 py-8 shadow-lg backdrop-blur dark:border-white/10 dark:bg-white/3">
                        <div className="mx-auto flex size-18 items-center justify-center rounded-3xl border border-slate-200/80 bg-white shadow-sm dark:border-white/10 dark:bg-white/5">
                          <Image
                            src="/icon.svg"
                            alt={`${Config.title} icon`}
                            width={512}
                            height={512}
                            className="size-12"
                          />
                        </div>
                        <div className="space-y-2">
                          <div className="text-lg font-semibold text-slate-900 dark:text-white">
                            {Config.title}
                          </div>
                          <p className="text-sm text-slate-500 dark:text-white/60">
                            {Config.description}
                          </p>
                        </div>
                        <p className="text-xs font-semibold tracking-[0.2em]">
                          By{" "}
                          <a
                            href="https://kiron.dev"
                            target="_blank"
                            rel="noopener noreferrer"
                            className="text-sky-500 hover:underline"
                          >
                            Toufiq Hasan Kiron
                          </a>
                        </p>
                      </div>
                    </div>
                  )}
                </CardContent>
              </div>
            </Card>
          </div>

          <div className="order-3 lg:min-h-0 lg:pl-1">
            <ScrollArea className="lg:h-full">
              <div className="grid gap-4 md:grid-cols-2 lg:flex lg:min-h-full lg:flex-col">
                <ControlPanel
                  totalSteps={trace?.totalSteps || 0}
                  executionSpeed={executionSpeed}
                  onSpeedChange={setExecutionSpeed}
                  result={result}
                  executionTime={executionTime}
                  memoHits={trace?.memoHits || 0}
                  totalCalls={trace?.totalCalls || 0}
                  maxDepth={trace?.maxDepth || 0}
                  enableStepByStepAnimation={enableStepByStepAnimation}
                  onStepByStepAnimationToggle={setEnableStepByStepAnimation}
                  enableMemoization={enableMemoization}
                  onMemoizationToggle={setEnableMemoization}
                />
                {selectedNode ? (
                  <NodeDetailsPanel node={selectedNode} />
                ) : (
                  <div className="border-border/70 bg-card/40 space-y-1 rounded-xl border p-4 shadow-sm backdrop-blur-sm">
                    <Label>Node Details</Label>
                    <p className="text-muted-foreground text-sm">
                      Click any node in the graph to inspect its arguments and
                      return value.
                    </p>
                    <div className="border-border/60 bg-muted/15 text-muted-foreground flex min-h-55 items-center justify-center rounded-lg border border-dashed px-4 text-center text-sm">
                      Select a node from the graph after running the
                      visualization.
                    </div>
                  </div>
                )}
              </div>
            </ScrollArea>
          </div>
        </div>
      </main>
    </div>
  )
}
