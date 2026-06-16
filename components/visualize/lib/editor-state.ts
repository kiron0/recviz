"use client"

import type { EditorInputsState } from "@/types"
import type {
  RecursionTemplateValue,
  RecursionTemplateValueType,
} from "@/utils"
import { CUSTOM_TEMPLATE_KEY, RECURSION_TEMPLATES } from "@/utils"

export function buildParameterRows(parameters: RecursionTemplateValue[]) {
  return parameters.map((parameter) => ({
    name: parameter.name,
    value: String(parameter.defaultValue),
  }))
}

export function buildGlobalRows(globalVariables?: RecursionTemplateValue[]) {
  if (!globalVariables || globalVariables.length === 0) {
    return [{ name: "", value: "" }]
  }

  return globalVariables.map((variable) => ({
    name: variable.name,
    value: String(variable.defaultValue),
  }))
}

export function buildTemplateEditorInputs(
  templateName: string,
  customParams: RecursionTemplateValue[] = []
): EditorInputsState {
  const template =
    templateName === CUSTOM_TEMPLATE_KEY
      ? {
          ...RECURSION_TEMPLATES[CUSTOM_TEMPLATE_KEY],
          parameters: customParams,
        }
      : RECURSION_TEMPLATES[templateName]

  return {
    parameters: buildParameterRows(template.parameters),
    globals: buildGlobalRows(template.globalVariables),
  }
}

export function buildInitialEditorInputsState(
  initialState: EditorInputsState
): EditorInputsState {
  return {
    parameters: [...initialState.parameters],
    globals: [...initialState.globals],
  }
}

export function extractParameterNamesFromFunction(code: string): string[] {
  const match = code.match(/function\s+\w+\s*\(([^)]*)\)/)
  if (!match) return []

  return match[1]
    .split(",")
    .map((value) => value.trim())
    .filter(Boolean)
}

export function syncCustomParameterState(
  code: string,
  currentParams: RecursionTemplateValue[],
  currentInputs: EditorInputsState
) {
  const detectedNames = extractParameterNamesFromFunction(code)
  const nextParams: RecursionTemplateValue[] = detectedNames.map((name) => {
    const existing = currentParams.find((parameter) => parameter.name === name)

    return (
      existing ?? {
        name,
        type: "number" as RecursionTemplateValueType,
        defaultValue: "",
      }
    )
  })

  const nextInputRows = detectedNames.map((name) => {
    const existing = currentInputs.parameters.find(
      (parameter) => parameter.name === name
    )

    return {
      name,
      value: existing?.value ?? "",
    }
  })

  return {
    params: nextParams,
    inputs: {
      parameters: nextInputRows,
      globals: currentInputs.globals,
    },
  }
}
