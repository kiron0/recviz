import type {
  ExecutionLanguage,
  MonacoEditorLanguage,
} from "@/utils/languages"

export type RecursionTemplateValueType = "number" | "string" | "array"

export interface RecursionTemplateValue {
  name: string
  type: RecursionTemplateValueType
  defaultValue: string | number
}

export interface RecursionTemplate {
  name: string
  description: string
  code: string
  globalVariables?: RecursionTemplateValue[]
  parameters: RecursionTemplateValue[]
  memoizable: boolean
  language: ExecutionLanguage
  editorLanguage: MonacoEditorLanguage
  supportsGlobals: boolean
  supportsMemoization: boolean
}

export type BaseTemplateDefinition = Omit<
  RecursionTemplate,
  "language" | "editorLanguage" | "supportsGlobals" | "supportsMemoization"
>

export type TemplateOverride = Pick<BaseTemplateDefinition, "code"> &
  Partial<Pick<BaseTemplateDefinition, "parameters" | "globalVariables">>

export const CUSTOM_TEMPLATE_KEY = "custom"

export const BUILT_IN_TEMPLATE_KEYS = [
  "fibonacci",
  "factorial",
  "binomialCoefficient",
  "subsetSum",
  "zeroOneKnapsack",
  "coinChange",
  "longestCommonSubsequence",
  "editDistance",
  "mergeSort",
  "depthFirstTraversal",
  "travelingSalesman",
  "fastPower",
  "binarySearch",
] as const

export type BuiltInTemplateName = (typeof BUILT_IN_TEMPLATE_KEYS)[number]

export const CUSTOM_TEMPLATE_DEFINITION: BaseTemplateDefinition = {
  name: "Custom",
  description: "Write your own recursive function",
  code: "",
  parameters: [],
  memoizable: true,
}
