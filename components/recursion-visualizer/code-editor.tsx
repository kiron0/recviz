"use client"

import dynamic from "next/dynamic"
import { useCallback, useEffect, useMemo } from "react"
import type { Monaco } from "@monaco-editor/react"
import type { editor } from "monaco-editor"
import { Eraser, Play, Plus, WandSparkles } from "lucide-react"
import { useTheme } from "next-themes"
import { zodResolver } from "@hookform/resolvers/zod"
import { useFieldArray, useForm, useWatch } from "react-hook-form"
import { z } from "zod"

import {
  extractFunctionName,
  parseArguments,
  parseGlobalVariables,
} from "@/lib/executor"
import { formatRecursiveCode } from "@/lib/format-code"
import type { RecursionTemplateValue } from "@/lib/templates"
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

const MonacoEditor = dynamic(() => import("@monaco-editor/react"), {
  ssr: false,
  loading: () => (
    <div className="flex h-60 items-center justify-center rounded-lg border border-border/40 bg-[#1e1e1e] text-sm text-muted-foreground">
      Loading editor…
    </div>
  ),
})

interface CodeEditorProps {
  code: string
  onCodeChange: (code: string) => void
  globalVariables?: RecursionTemplateValue[]
  parameters: RecursionTemplateValue[]
  onExecute: (
    args: string[],
    globalVariables: Array<{ name: string; value: string }>
  ) => void
  onClear: () => void
  canClear: boolean
  isLoading: boolean
  error: string | null
}

const EMPTY_GLOBAL_VARIABLES: RecursionTemplateValue[] = []

type ArgumentType = "number" | "string" | "array"

type EditorFormValues = {
  code: string
  parameters: Array<{ name: string; value: string }>
  globals: Array<{ name: string; value: string }>
}

const identifierRegex = /^[A-Za-z_$][A-Za-z0-9_$]*$/

function buildEditorSchema(argumentTypes: ArgumentType[]) {
  return z
    .object({
      code: z
        .string()
        .min(1, "Function code is required")
        .superRefine((value, ctx) => {
          // Step 1: must contain a named function declaration.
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

          // Step 2: full syntax check — pass code directly, no wrapping.
          try {
            new Function(value)
          } catch (err) {
            const msg =
              err instanceof SyntaxError
                ? `Syntax error: ${err.message}`
                : "Invalid function definition"
            ctx.addIssue({ code: "custom", message: msg })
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

            // Entire row is optional.
            if (!name && !value) return

            // If user fills one side, require the other side.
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
      // Validate parameters and globals using the same parsing logic as runtime.
      let functionName: string
      try {
        functionName = extractFunctionName(value.code)
      } catch {
        return
      }

      try {
        parseArguments(
          value.parameters.map((p) => p.value),
          argumentTypes
        )
      } catch (err) {
        ctx.addIssue({
          code: "custom",
          path: ["parameters"],
          message:
            err instanceof Error ? err.message : "Invalid parameter values",
        })
      }

      try {
        parseGlobalVariables(
          value.globals
            .filter((row) => row.name.trim() && row.value.trim())
            .map((row) => ({ name: row.name, value: row.value })),
          functionName
        )
      } catch (err) {
        ctx.addIssue({
          code: "custom",
          path: ["globals"],
          message:
            err instanceof Error ? err.message : "Invalid global variables",
        })
      }
    })
}

const MONACO_OPTIONS: editor.IStandaloneEditorConstructionOptions = {
  minimap: { enabled: false },
  scrollBeyondLastLine: false,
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
  onExecute,
  onClear,
  canClear,
  isLoading,
  error,
}: CodeEditorProps) {
  const { resolvedTheme } = useTheme()
  const schema = useMemo(
    () => buildEditorSchema(parameters.map((p) => p.type)),
    [parameters]
  )

  const defaultParameters = useMemo(
    () =>
      parameters.map((p) => ({
        name: p.name,
        value: String(p.defaultValue),
      })),
    [parameters]
  )

  const defaultGlobals = useMemo(() => {
    if (globalVariables.length > 0) {
      return globalVariables.map((gv) => ({
        name: gv.name,
        value: String(gv.defaultValue),
      }))
    }
    return [{ name: "", value: "" }]
  }, [globalVariables])

  const form = useForm<EditorFormValues>({
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    resolver: zodResolver(schema as any) as any,
    mode: "onChange",
    defaultValues: {
      code,
      parameters: defaultParameters,
      globals: defaultGlobals,
    },
  })

  const globalsArray = useFieldArray({
    control: form.control,
    name: "globals",
  })

  const monacoTheme =
    resolvedTheme === "light" ? "recviz-light" : "recviz-dark"

  const handleEditorMount = useCallback(
    (_editor: editor.IStandaloneCodeEditor, monaco: Monaco) => {
      defineRecvizTheme(monaco)
      monaco.editor.setTheme(monacoTheme)
    },
    [monacoTheme]
  )

  // Keep the form's code in sync with upstream template/code changes.
  useEffect(() => {
    form.setValue("code", code, { shouldValidate: true, shouldDirty: false })
  }, [code, form])

  // Explicit onChange validation (debounced) for Monaco typing.
  const codeWatch = useWatch({ control: form.control, name: "code" })
  useEffect(() => {
    const t = setTimeout(() => {
      void form.trigger("code")
    }, 200)
    return () => clearTimeout(t)
  }, [codeWatch, form])

  const handleFormat = () => {
    const formatted = formatRecursiveCode(form.getValues("code"))
    form.setValue("code", formatted, { shouldValidate: true, shouldDirty: true })
    onCodeChange(formatted)
  }

  const handleAddGlobalVariable = () => {
    globalsArray.append({ name: "", value: "" })
  }

  const handleExecute = () => {
    form.handleSubmit((values) => {
      onExecute(
        values.parameters.map((p: EditorFormValues["parameters"][number]) => p.value),
        values.globals
          .filter((row: EditorFormValues["globals"][number]) => row.name.trim() || row.value.trim())
          .map((row: EditorFormValues["globals"][number]) => ({ name: row.name, value: row.value }))
      )
    })()
  }

  const globalsWatch = useWatch({ control: form.control, name: "globals" })
  // Explicit onChange validation (debounced) for globals typing.
  useEffect(() => {
    const t = setTimeout(() => {
      void form.trigger("globals")
    }, 150)
    return () => clearTimeout(t)
  }, [globalsWatch, form])

  const lastGlobal = globalsWatch?.[globalsWatch.length - 1]
  const canAddGlobalVariable =
    Boolean(lastGlobal) &&
    Boolean(lastGlobal.name?.trim()) &&
    Boolean(lastGlobal.value?.trim())

  return (
    <Form {...form}>
      <form className="flex flex-col lg:min-h-0 lg:flex-1">
        <div className="space-y-4 pb-4 lg:min-h-0 lg:flex-1 lg:overflow-y-auto lg:pr-1">
          <div className="border-border/70 bg-card/40 space-y-4 rounded-xl border p-4 shadow-sm backdrop-blur-sm">
            <div className="flex items-center justify-between">
              <Label>Global read-only variables</Label>
              <Button
                type="button"
                variant="ghost"
                size="icon"
                onClick={handleAddGlobalVariable}
                disabled={!canAddGlobalVariable}
                aria-label="Add variable"
                className="text-muted-foreground size-7 hover:text-foreground disabled:opacity-50"
              >
                <Plus className="size-4" />
              </Button>
            </div>

            <div className="space-y-3">
              {globalsArray.fields.map((f, index) => (
                <div
                  key={f.id}
                  className="grid grid-cols-[minmax(0,120px)_20px_minmax(0,1fr)] gap-2"
                >
                  <FormField
                    control={form.control}
                    name={`globals.${index}.name`}
                    render={({ field }) => (
                      <FormItem className="space-y-1">
                        <FormControl>
                          <Input
                            type="text"
                            className="text-sm"
                            placeholder="name"
                            {...field}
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
                    render={({ field }) => (
                      <FormItem className="space-y-1">
                        <FormControl>
                          <Input
                            type="text"
                            className="text-sm"
                            placeholder="[1, 3, 4]"
                            {...field}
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
              <p className="text-xs text-destructive">
                {form.formState.errors.globals?.message}
              </p>
            )}
          </div>

          <div className="border-border/70 bg-card/40 space-y-2 rounded-xl border p-4 shadow-sm backdrop-blur-sm">
            <div className="flex items-center justify-between">
              <Label>Function Code</Label>
              <Button
                type="button"
                variant="ghost"
                size="sm"
                onClick={handleFormat}
                aria-label="Format code"
                className="h-7 gap-1.5 px-2 text-xs text-muted-foreground hover:text-foreground"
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
                    <div className="overflow-hidden rounded-lg border border-border/50 shadow-inner">
                      <MonacoEditor
                        height="240px"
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
          </div>

          <div className="border-border/70 bg-card/40 space-y-4 rounded-xl border p-4 shadow-sm backdrop-blur-sm">
            <Label>Parameters</Label>
            <div className="space-y-4">
              {parameters.map((param, index) => (
                <FormField
                  key={param.name}
                  control={form.control}
                  name={`parameters.${index}.value`}
                  render={({ field }) => (
                    <FormItem className="space-y-2">
                      <Label className="text-muted-foreground block text-xs font-medium">
                        {param.name} ({param.type})
                      </Label>
                      <FormControl>
                        <Input
                          type="text"
                          className="text-sm"
                          placeholder={String(param.defaultValue)}
                          {...field}
                        />
                      </FormControl>
                      <FormMessage className="text-xs" />
                    </FormItem>
                  )}
                />
              ))}
            </div>
            {typeof form.formState.errors.parameters?.message === "string" && (
              <p className="text-xs text-destructive">
                {form.formState.errors.parameters?.message}
              </p>
            )}
          </div>

          {error && (
            <div className="border-destructive/30 bg-destructive/10 text-destructive rounded-lg border p-3 text-sm">
              {error}
            </div>
          )}
        </div>

        <div className="border-border/70 bg-card/60 mt-4 rounded-xl border p-4 shadow-sm backdrop-blur-sm lg:mt-0">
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
