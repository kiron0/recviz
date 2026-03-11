"use client"

import { useState } from "react"
import { Eraser, Play, WandSparkles } from "lucide-react"

import { formatRecursiveCode } from "@/lib/format-code"
import type { RecursionTemplateValue } from "@/lib/templates"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Textarea } from "@/components/ui/textarea"

interface GlobalVariableRow {
  id: string
  name: string
  value: string
}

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
  const [parameterValues, setParameterValues] = useState<
    Record<string, string>
  >(() => buildParameterValues(parameters))
  const [globalVariableRows, setGlobalVariableRows] = useState<
    GlobalVariableRow[]
  >(() => buildGlobalVariableRows(globalVariables))

  const handleParameterChange = (name: string, value: string) => {
    setParameterValues((prev) => ({
      ...prev,
      [name]: value,
    }))
  }

  const handleFormat = () => {
    onCodeChange(formatRecursiveCode(code))
  }

  const handleGlobalVariableChange = (
    rowId: string,
    field: "name" | "value",
    nextValue: string
  ) => {
    setGlobalVariableRows((prev) => {
      const updatedRows = prev.map((row) =>
        row.id === rowId ? { ...row, [field]: nextValue } : row
      )

      if (!hasTrailingEmptyGlobalVariableRow(updatedRows)) {
        return [
          ...updatedRows,
          createEmptyGlobalVariableRow(updatedRows.length),
        ]
      }

      return updatedRows
    })
  }

  const handleExecute = () => {
    onExecute(
      parameters.map((param) => parameterValues[param.name] || ""),
      globalVariableRows
        .filter((row) => row.name.trim() || row.value.trim())
        .map((row) => ({
          name: row.name,
          value: row.value,
        }))
    )
  }

  return (
    <div className="flex flex-col lg:min-h-0 lg:flex-1">
      <div className="space-y-4 pb-4 lg:min-h-0 lg:flex-1 lg:overflow-y-auto lg:pr-1">
        <div className="border-border/70 bg-card/40 space-y-4 rounded-xl border p-4 shadow-sm backdrop-blur-sm">
          <Label>Global read-only variables</Label>
          <div className="space-y-3">
            {globalVariableRows.map((row) => (
              <div
                key={row.id}
                className="grid grid-cols-[minmax(0,120px)_20px_minmax(0,1fr)] gap-2"
              >
                <Input
                  type="text"
                  value={row.name}
                  onChange={(e) =>
                    handleGlobalVariableChange(row.id, "name", e.target.value)
                  }
                  className="text-sm"
                  placeholder="name"
                />
                <div className="text-muted-foreground flex items-center justify-center text-sm">
                  =
                </div>
                <Input
                  type="text"
                  value={row.value}
                  onChange={(e) =>
                    handleGlobalVariableChange(row.id, "value", e.target.value)
                  }
                  className="text-sm"
                  placeholder="[1, 3, 4]"
                />
              </div>
            ))}
          </div>
        </div>

        <div className="border-border/70 bg-card/40 space-y-2 rounded-xl border p-4 shadow-sm backdrop-blur-sm">
          <Label htmlFor="function-code">Function Code</Label>
          <div className="relative">
            <Textarea
              id="function-code"
              value={code}
              onChange={(e) => onCodeChange(e.target.value)}
              className="min-h-52 resize-none pr-20 text-sm leading-6 sm:min-h-60"
              spellCheck="false"
            />
            <Button
              type="button"
              variant="secondary"
              size="icon"
              onClick={handleFormat}
              aria-label="Format code"
              className="absolute right-4 bottom-4"
            >
              <WandSparkles className="size-4" />
            </Button>
          </div>
        </div>

        <div className="border-border/70 bg-card/40 space-y-4 rounded-xl border p-4 shadow-sm backdrop-blur-sm">
          <Label>Parameters</Label>
          <div className="space-y-4">
            {parameters.map((param) => (
              <div key={param.name}>
                <Label className="text-muted-foreground mb-2 block text-xs font-medium">
                  {param.name} ({param.type})
                </Label>
                <Input
                  type="text"
                  value={parameterValues[param.name] || ""}
                  onChange={(e) =>
                    handleParameterChange(param.name, e.target.value)
                  }
                  className="text-sm"
                  placeholder={String(param.defaultValue)}
                />
              </div>
            ))}
          </div>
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
            disabled={isLoading}
            className="shadow-primary/20 w-full shadow-lg sm:flex-1"
            size="lg"
          >
            <Play className="size-4" />
            {isLoading ? "Executing..." : "Execute"}
          </Button>
        </div>
      </div>
    </div>
  )
}

function getTemplateGlobalVariableRowId(name: string, index: number) {
  return `template-${name}-${index}`
}

function buildParameterValues(parameters: RecursionTemplateValue[]) {
  return parameters.reduce(
    (acc, param) => {
      acc[param.name] = String(param.defaultValue)
      return acc
    },
    {} as Record<string, string>
  )
}

function buildGlobalVariableRows(globalVariables: RecursionTemplateValue[]) {
  const templateRows = globalVariables.map((variable, index) => ({
    id: getTemplateGlobalVariableRowId(variable.name, index),
    name: variable.name,
    value: String(variable.defaultValue),
  }))

  return [...templateRows, createEmptyGlobalVariableRow(templateRows.length)]
}

function createEmptyGlobalVariableRow(index: number): GlobalVariableRow {
  return {
    id: `global-empty-${index}`,
    name: "",
    value: "",
  }
}

function hasTrailingEmptyGlobalVariableRow(rows: GlobalVariableRow[]) {
  const lastRow = rows[rows.length - 1]
  return Boolean(lastRow) && !lastRow.name.trim() && !lastRow.value.trim()
}
