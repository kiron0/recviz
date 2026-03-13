"use client"

import * as React from "react"
import dynamic from "next/dynamic"
import { zodResolver } from "@hookform/resolvers/zod"
import type { Monaco } from "@monaco-editor/react"
import { Eraser, Play, Plus, WandSparkles } from "lucide-react"
import type { editor } from "monaco-editor"
import { useTheme } from "next-themes"
import { useFieldArray, useForm, useWatch } from "react-hook-form"
import { z } from "zod"

import type { ExecutionDiagnostic } from "@/lib/executor"
import {
  extractFunctionName,
  parseArguments,
  parseGlobalVariables,
} from "@/lib/executor"
import { formatRecursiveCode } from "@/lib/format-code"
import type {
  RecursionTemplateValue,
  RecursionTemplateValueType,
} from "@/lib/templates"
import { cn } from "@/lib/utils"
import { Button } from "@/components/ui/button"
import {
  Form,
  FormControl,
  FormField,
  FormItem,
  FormMessage,
} from "@/components/ui/form"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { ScrollArea } from "@/components/ui/scroll-area"
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select"

const MonacoEditor = dynamic(() => import("@monaco-editor/react"), {
  ssr: false,
  loading: () => (
    <div className="border-border/40 text-muted-foreground bg-background flex h-48 items-center justify-center rounded-lg border text-sm">
      Loading editor…
    </div>
  ),
})

type ArgumentType = "number" | "string" | "array"

type EditorFormValues = {
  code: string
  parameters: Array<{ name: string; value: string }>
  globals: Array<{ name: string; value: string }>
}

interface CodeEditorProps {
  code: string
  onCodeChange: (code: string) => void
  globalVariables?: RecursionTemplateValue[]
  parameters: RecursionTemplateValue[]
  initialParameterValues?: Array<{ name: string; value: string }>
  initialGlobalValues?: Array<{ name: string; value: string }>
  seedVersion?: number
  onEditorStateChange?: (state: {
    parameters: Array<{ name: string; value: string }>
    globals: Array<{ name: string; value: string }>
  }) => void
  onExecute: (
    args: string[],
    globalVariables: Array<{ name: string; value: string }>
  ) => void
  onClear: () => void
  canClear: boolean
  isLoading: boolean
  error: string | null
  diagnostic?: ExecutionDiagnostic | null
  isCustomMode?: boolean
  onCustomParametersChange?: (params: RecursionTemplateValue[]) => void
  constrainedLayout?: boolean
}

const EMPTY_GLOBAL_VARIABLES: RecursionTemplateValue[] = []
const identifierRegex = /^[A-Za-z_$][A-Za-z0-9_$]*$/

function extractParamNames(code: string): string[] {
  const match = code.match(/function\s+\w+\s*\(([^)]*)\)/)
  if (!match) return []
  return match[1]
    .split(",")
    .map((value) => value.trim())
    .filter(Boolean)
}

function buildEditorSchema(
  getArgumentTypes: () => ArgumentType[],
  isCustomMode: boolean
) {
  return z
    .object({
      code: z
        .string()
        .min(1, "Function code is required")
        .superRefine((value, ctx) => {
          try {
            extractFunctionName(value)
          } catch {
            ctx.addIssue({
              code: "custom",
              message:
                "Must contain a named function declaration, e.g. function foo(...) { ... }",
            })
            return
          }

          try {
            new Function(value)
          } catch (error) {
            const message =
              error instanceof SyntaxError
                ? `Syntax error: ${error.message}`
                : "Invalid function definition"
            ctx.addIssue({ code: "custom", message })
          }
        }),
      parameters: z.array(
        z.object({
          name: z.string(),
          value: z.string(),
        })
      ),
      globals: z.array(
        z
          .object({
            name: z.string(),
            value: z.string(),
          })
          .superRefine((row, ctx) => {
            const name = row.name.trim()
            const value = row.value.trim()

            if (!name && !value) return

            if (!name) {
              ctx.addIssue({
                code: "custom",
                path: ["name"],
                message: "Name is required",
              })
              return
            }

            if (!identifierRegex.test(name)) {
              ctx.addIssue({
                code: "custom",
                path: ["name"],
                message: "Must be a valid JS identifier",
              })
            }

            if (!value) {
              ctx.addIssue({
                code: "custom",
                path: ["value"],
                message: "Value is required",
              })
            }
          })
      ),
    })
    .superRefine((value, ctx) => {
      let functionName: string
      try {
        functionName = extractFunctionName(value.code)
      } catch {
        return
      }

      if (!isCustomMode) {
        try {
          parseArguments(
            value.parameters.map((parameter) => parameter.value),
            getArgumentTypes()
          )
        } catch (error) {
          ctx.addIssue({
            code: "custom",
            path: ["parameters"],
            message:
              error instanceof Error
                ? error.message
                : "Invalid parameter values",
          })
        }
      }

      try {
        parseGlobalVariables(
          value.globals
            .filter((row) => row.name.trim() && row.value.trim())
            .map((row) => ({ name: row.name, value: row.value })),
          functionName
        )
      } catch (error) {
        ctx.addIssue({
          code: "custom",
          path: ["globals"],
          message:
            error instanceof Error ? error.message : "Invalid global variables",
        })
      }
    })
}

const MONACO_OPTIONS: editor.IStandaloneEditorConstructionOptions = {
  minimap: { enabled: false },
  scrollBeyondLastLine: false,
  ariaLabel: "Function code editor",
  fontSize: 13,
  lineNumbers: "off",
  tabSize: 2,
  wordWrap: "on",
  fontFamily:
    "'JetBrains Mono', 'Fira Code', 'Cascadia Code', Consolas, monospace",
  fontLigatures: true,
  automaticLayout: true,
  padding: { top: 14, bottom: 14 },
  overviewRulerLanes: 0,
  renderLineHighlight: "gutter",
  contextmenu: false,
  folding: false,
  glyphMargin: false,
  lineDecorationsWidth: 6,
  scrollbar: {
    verticalScrollbarSize: 6,
    horizontalScrollbarSize: 6,
  },
  bracketPairColorization: { enabled: true },
  guides: { bracketPairs: false, indentation: true },
}

function defineRecvizTheme(monaco: Monaco) {
  monaco.editor.defineTheme("recviz-dark", {
    base: "vs-dark",
    inherit: true,
    rules: [
      { token: "keyword", foreground: "7dd3fc", fontStyle: "italic" },
      { token: "string", foreground: "86efac" },
      { token: "number", foreground: "fcd34d" },
      { token: "comment", foreground: "4b5563", fontStyle: "italic" },
      { token: "identifier", foreground: "e2e8f0" },
    ],
    colors: {
      "editor.background": "#0d1117",
      "editor.foreground": "#e2e8f0",
      "editor.lineHighlightBackground": "#161b2230",
      "editor.selectionBackground": "#1d4ed860",
      "editorCursor.foreground": "#38bdf8",
      "editorLineNumber.foreground": "#374151",
      "editorLineNumber.activeForeground": "#7dd3fc",
      "editorIndentGuide.background1": "#1f2937",
      "editorIndentGuide.activeBackground1": "#374151",
      "editor.inactiveSelectionBackground": "#1d4ed830",
      "scrollbarSlider.background": "#1e293b80",
      "scrollbarSlider.hoverBackground": "#1e293bcc",
      "scrollbarSlider.activeBackground": "#334155cc",
    },
  })

  monaco.editor.defineTheme("recviz-light", {
    base: "vs",
    inherit: true,
    rules: [
      { token: "keyword", foreground: "1d4ed8", fontStyle: "italic" },
      { token: "string", foreground: "15803d" },
      { token: "number", foreground: "9a3412" },
      { token: "comment", foreground: "94a3b8", fontStyle: "italic" },
    ],
    colors: {
      "editor.background": "#f8fafc",
      "editor.lineHighlightBackground": "#f1f5f9",
      "editorCursor.foreground": "#0ea5e9",
      "editorLineNumber.foreground": "#cbd5e1",
      "editorLineNumber.activeForeground": "#0ea5e9",
      "editor.selectionBackground": "#bae6fd60",
    },
  })
}

export function CodeEditor({
  code,
  onCodeChange,
  globalVariables = EMPTY_GLOBAL_VARIABLES,
  parameters,
  initialParameterValues,
  initialGlobalValues,
  seedVersion = 0,
  onEditorStateChange,
  onExecute,
  onClear,
  canClear,
  isLoading,
  error,
  diagnostic,
  isCustomMode = false,
  onCustomParametersChange,
  constrainedLayout = false,
}: CodeEditorProps) {
  const { resolvedTheme } = useTheme()

  const schema = React.useMemo(() => {
    const snapshot = parameters.map((parameter) => parameter.type)
    return buildEditorSchema(() => snapshot, isCustomMode)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isCustomMode])

  const seededParameters = React.useMemo(
    () =>
      initialParameterValues && initialParameterValues.length > 0
        ? initialParameterValues
        : parameters.map((parameter) => ({
            name: parameter.name,
            value: String(parameter.defaultValue),
          })),
    [initialParameterValues, parameters]
  )

  const seededGlobals = React.useMemo(() => {
    if (initialGlobalValues && initialGlobalValues.length > 0) {
      return initialGlobalValues
    }

    if (globalVariables.length > 0) {
      return globalVariables.map((globalVariable) => ({
        name: globalVariable.name,
        value: String(globalVariable.defaultValue),
      }))
    }

    return [{ name: "", value: "" }]
  }, [globalVariables, initialGlobalValues])

  const form = useForm<EditorFormValues>({
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    resolver: zodResolver(schema as any) as any,
    mode: "onChange",
    defaultValues: {
      code,
      parameters: seededParameters,
      globals: seededGlobals,
    },
  })

  const globalsArray = useFieldArray({
    control: form.control,
    name: "globals",
  })

  const parametersArray = useFieldArray({
    control: form.control,
    name: "parameters",
  })

  const monacoTheme = resolvedTheme === "light" ? "recviz-light" : "recviz-dark"

  const handleEditorMount = React.useCallback(
    (_editor: editor.IStandaloneCodeEditor, monaco: Monaco) => {
      defineRecvizTheme(monaco)
      monaco.editor.setTheme(monacoTheme)
    },
    [monacoTheme]
  )

  React.useEffect(() => {
    form.setValue("code", code, { shouldValidate: true, shouldDirty: false })
  }, [code, form])

  React.useEffect(() => {
    form.reset({
      code,
      parameters: seededParameters,
      globals: seededGlobals,
    })
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [form, seedVersion])

  const codeWatch = useWatch({ control: form.control, name: "code" })
  const globalsWatch = useWatch({ control: form.control, name: "globals" })

  React.useEffect(() => {
    const timeout = setTimeout(() => {
      void form.trigger("code")

      if (!isCustomMode || !onCustomParametersChange) return

      const detectedNames = extractParamNames(codeWatch)
      const currentParams = form.getValues("parameters")

      const mergedParams: RecursionTemplateValue[] = detectedNames.map(
        (name) => {
          const existing = parameters.find(
            (parameter) => parameter.name === name
          )

          return (
            existing ?? {
              name,
              type: "number" as RecursionTemplateValueType,
              defaultValue: "",
            }
          )
        }
      )

      const mergedRows = detectedNames.map((name) => {
        const current = currentParams.find(
          (parameter) => parameter.name === name
        )
        return { name, value: current?.value ?? "" }
      })

      const currentNames = currentParams.map((parameter) => parameter.name)
      const namesChanged =
        currentNames.length !== detectedNames.length ||
        currentNames.some((name, index) => name !== detectedNames[index])

      if (namesChanged) {
        parametersArray.replace(mergedRows)
      }

      onCustomParametersChange(mergedParams)
    }, 250)

    return () => clearTimeout(timeout)
  }, [
    codeWatch,
    form,
    isCustomMode,
    onCustomParametersChange,
    parameters,
    parametersArray,
  ])

  React.useEffect(() => {
    onEditorStateChange?.({
      parameters: seededParameters,
      globals: seededGlobals,
    })
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [seedVersion, onEditorStateChange])

  React.useEffect(() => {
    const subscription = form.watch((value) => {
      onEditorStateChange?.({
        parameters:
          (value.parameters as Array<{ name: string; value: string }>) ??
          form.getValues("parameters"),
        globals:
          (value.globals as Array<{ name: string; value: string }>) ??
          form.getValues("globals"),
      })
    })

    return () => subscription.unsubscribe()
  }, [form, onEditorStateChange])

  React.useEffect(() => {
    const timeout = setTimeout(() => {
      void form.trigger("globals")
    }, 150)
    return () => clearTimeout(timeout)
  }, [form, globalsWatch])

  const handleFormat = () => {
    const formatted = formatRecursiveCode(form.getValues("code"))
    form.setValue("code", formatted, {
      shouldValidate: true,
      shouldDirty: true,
    })
    onCodeChange(formatted)
  }

  const handleAddGlobalVariable = () => {
    globalsArray.append({ name: "", value: "" })
  }

  const handleExecute = () => {
    form.handleSubmit((values) => {
      onExecute(
        values.parameters.map((parameter) => parameter.value),
        values.globals
          .filter((row) => row.name.trim() || row.value.trim())
          .map((row) => ({
            name: row.name,
            value: row.value,
          }))
      )
    })()
  }

  const lastGlobal = globalsWatch?.[globalsWatch.length - 1]
  const canAddGlobalVariable =
    Boolean(lastGlobal) &&
    Boolean(lastGlobal.name?.trim()) &&
    Boolean(lastGlobal.value?.trim())

  const handleCustomParamTypeChange = (
    index: number,
    newType: RecursionTemplateValueType
  ) => {
    if (!onCustomParametersChange) return

    const updatedParams = parameters.map((parameter, parameterIndex) =>
      parameterIndex === index ? { ...parameter, type: newType } : parameter
    )
    onCustomParametersChange(updatedParams)
  }

  const formParams = parametersArray.fields
  const activeDiagnostic: Pick<
    ExecutionDiagnostic,
    "title" | "message" | "suggestions" | "details"
  > | null = diagnostic
    ? diagnostic
    : error
      ? {
          title: "Execution failed",
          message: error,
          suggestions: [],
          details: undefined,
        }
      : null

  return (
    <Form {...form}>
      <form
        className={cn(
          "flex flex-col",
          constrainedLayout ? "min-h-0 flex-1" : "lg:min-h-0 lg:flex-1"
        )}
        aria-label="Recursion execution editor"
      >
        <ScrollArea
          className={cn(
            constrainedLayout
              ? "min-h-0 flex-1 pr-1"
              : "lg:min-h-0 lg:flex-1 lg:pr-1"
          )}
        >
          <div className="space-y-4 pb-4">
            <section
              aria-labelledby="globals-heading"
              data-onboarding-target="global-variables"
              className="border-border/70 bg-card/40 space-y-4 rounded-xl border p-4 shadow-sm backdrop-blur-sm"
            >
              <div className="flex items-center justify-between">
                <Label id="globals-heading">Global read-only variables</Label>
                <Button
                  type="button"
                  variant="ghost"
                  size="icon"
                  onClick={handleAddGlobalVariable}
                  disabled={!canAddGlobalVariable}
                  aria-label="Add variable"
                  className="text-muted-foreground hover:text-foreground size-7 disabled:opacity-50"
                >
                  <Plus className="size-4" />
                </Button>
              </div>

              <div className="space-y-3">
                {globalsArray.fields.map((field, index) => (
                  <div
                    key={field.id}
                    className="grid grid-cols-[minmax(0,120px)_20px_minmax(0,1fr)] gap-2"
                  >
                    <FormField
                      control={form.control}
                      name={`globals.${index}.name`}
                      render={({ field: inputField }) => (
                        <FormItem className="space-y-1">
                          <Label
                            htmlFor={`global-name-${index}`}
                            className="sr-only"
                          >
                            Global variable {index + 1} name
                          </Label>
                          <FormControl>
                            <Input
                              id={`global-name-${index}`}
                              type="text"
                              className="text-sm"
                              placeholder="name"
                              {...inputField}
                            />
                          </FormControl>
                          <FormMessage className="text-xs" />
                        </FormItem>
                      )}
                    />
                    <div className="text-muted-foreground flex items-center justify-center text-sm">
                      =
                    </div>
                    <FormField
                      control={form.control}
                      name={`globals.${index}.value`}
                      render={({ field: inputField }) => (
                        <FormItem className="space-y-1">
                          <Label
                            htmlFor={`global-value-${index}`}
                            className="sr-only"
                          >
                            Global variable {index + 1} value
                          </Label>
                          <FormControl>
                            <Input
                              id={`global-value-${index}`}
                              type="text"
                              className="text-sm"
                              placeholder="[1, 3, 4]"
                              {...inputField}
                            />
                          </FormControl>
                          <FormMessage className="text-xs" />
                        </FormItem>
                      )}
                    />
                  </div>
                ))}
              </div>
              {typeof form.formState.errors.globals?.message === "string" && (
                <p className="text-destructive text-xs" role="alert">
                  {form.formState.errors.globals.message}
                </p>
              )}
            </section>

            <section
              aria-labelledby="function-code-heading"
              data-onboarding-target="function-code"
              className="border-border/70 bg-card/40 space-y-2 rounded-xl border p-4 shadow-sm backdrop-blur-sm"
            >
              <div className="flex items-center justify-between">
                <Label id="function-code-heading">Function Code</Label>
                <Button
                  type="button"
                  variant="ghost"
                  size="sm"
                  onClick={handleFormat}
                  aria-label="Format code"
                  className="text-muted-foreground hover:text-foreground h-7 gap-1.5 px-2 text-xs"
                >
                  <WandSparkles className="size-3" />
                  Format
                </Button>
              </div>

              <FormField
                control={form.control}
                name="code"
                render={({ field }) => (
                  <FormItem className="space-y-2">
                    <FormControl>
                      <div
                        className="border-border/50 overflow-hidden rounded-lg border shadow-inner"
                        role="group"
                        aria-labelledby="function-code-heading"
                      >
                        <MonacoEditor
                          height="192px"
                          language="javascript"
                          theme={monacoTheme}
                          value={field.value}
                          onChange={(value) => {
                            const next = value ?? ""
                            field.onChange(next)
                            onCodeChange(next)
                          }}
                          onMount={handleEditorMount}
                          options={MONACO_OPTIONS}
                        />
                      </div>
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />
            </section>

            <section
              aria-labelledby="parameters-heading"
              data-onboarding-target="parameters"
              className="border-border/70 bg-card/40 space-y-4 rounded-xl border p-4 shadow-sm backdrop-blur-sm"
            >
              <Label id="parameters-heading">Parameters</Label>

              {isCustomMode && formParams.length === 0 ? (
                <p className="text-muted-foreground text-xs">
                  Parameter names are auto-detected from your function
                  signature.
                </p>
              ) : (
                <div className="space-y-4">
                  {formParams.map((field, index) => {
                    const paramMeta = parameters[index]
                    const paramName = isCustomMode
                      ? field.name
                      : (paramMeta?.name ?? field.name)

                    return (
                      <FormField
                        key={field.id}
                        control={form.control}
                        name={`parameters.${index}.value`}
                        render={({ field: inputField }) => (
                          <FormItem className="space-y-2">
                            {isCustomMode ? (
                              <div className="flex items-center gap-2">
                                <span
                                  id={`custom-param-name-${index}`}
                                  className="bg-muted text-muted-foreground rounded px-2 py-0.5 font-mono text-xs"
                                >
                                  {paramName}
                                </span>
                                <Select
                                  value={paramMeta?.type ?? "number"}
                                  onValueChange={(value) =>
                                    handleCustomParamTypeChange(
                                      index,
                                      value as RecursionTemplateValueType
                                    )
                                  }
                                >
                                  <SelectTrigger
                                    aria-label={`${paramName} parameter type`}
                                    className="h-6 w-full text-xs"
                                  >
                                    <SelectValue />
                                  </SelectTrigger>
                                  <SelectContent>
                                    <SelectItem value="number">
                                      number
                                    </SelectItem>
                                    <SelectItem value="string">
                                      string
                                    </SelectItem>
                                    <SelectItem value="array">array</SelectItem>
                                  </SelectContent>
                                </Select>
                              </div>
                            ) : (
                              <Label
                                htmlFor={`parameter-${index}`}
                                className="text-muted-foreground block text-xs font-medium"
                              >
                                {paramName} ({paramMeta?.type})
                              </Label>
                            )}
                            <FormControl>
                              <Input
                                id={`parameter-${index}`}
                                aria-labelledby={
                                  isCustomMode
                                    ? `custom-param-name-${index}`
                                    : undefined
                                }
                                type="text"
                                className="text-sm"
                                placeholder={
                                  isCustomMode
                                    ? paramMeta?.type === "array"
                                      ? "[1, 2, 3]"
                                      : paramMeta?.type === "string"
                                        ? '"hello"'
                                        : "0"
                                    : String(paramMeta?.defaultValue ?? "")
                                }
                                {...inputField}
                              />
                            </FormControl>
                            <FormMessage className="text-xs" />
                          </FormItem>
                        )}
                      />
                    )
                  })}
                </div>
              )}

              {typeof form.formState.errors.parameters?.message ===
                "string" && (
                <p className="text-destructive text-xs" role="alert">
                  {form.formState.errors.parameters.message}
                </p>
              )}
            </section>

            {activeDiagnostic && (
              <div
                role="alert"
                aria-live="assertive"
                className="border-destructive/30 bg-destructive/10 rounded-lg border p-4 text-sm"
              >
                <div className="text-destructive font-medium">
                  {activeDiagnostic.title}
                </div>
                <p className="text-destructive/90 mt-1">
                  {activeDiagnostic.message}
                </p>
                {activeDiagnostic.details && (
                  <p className="text-destructive/80 mt-2 text-xs">
                    {activeDiagnostic.details}
                  </p>
                )}
                {activeDiagnostic.suggestions.length > 0 && (
                  <ul className="text-destructive/90 mt-3 list-inside list-disc space-y-1 text-xs">
                    {activeDiagnostic.suggestions.map((suggestion) => (
                      <li key={suggestion}>{suggestion}</li>
                    ))}
                  </ul>
                )}
              </div>
            )}
          </div>
        </ScrollArea>

        <div
          data-onboarding-target="execution-actions"
          className={cn(
            "border-border/70 bg-card/60 rounded-xl border p-4 shadow-sm backdrop-blur-sm",
            constrainedLayout ? "mt-0" : "mt-4 lg:mt-0"
          )}
        >
          <div className="flex flex-col gap-3 sm:flex-row">
            <Button
              type="button"
              variant="outline"
              onClick={onClear}
              disabled={isLoading || !canClear}
              className="w-full sm:flex-1"
              size="lg"
            >
              <Eraser className="size-4" />
              Clear
            </Button>
            <Button
              type="button"
              onClick={handleExecute}
              disabled={isLoading || !form.formState.isValid}
              className="shadow-primary/20 w-full shadow-lg sm:flex-1"
              size="lg"
              data-onboarding-target="execute-button"
            >
              <Play className="size-4" />
              {isLoading ? "Executing..." : "Execute"}
            </Button>
          </div>
        </div>
      </form>
    </Form>
  )
}
