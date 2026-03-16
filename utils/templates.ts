import type { ExecutionLanguage } from "@/utils/languages"
import { getMonacoLanguage, supportsGlobalVariables } from "@/utils/languages"

import {
  CSHARP_CUSTOM_BOILERPLATE,
  CSHARP_TEMPLATE_OVERRIDES,
} from "./template-definitions/csharp"
import {
  CPP_CUSTOM_BOILERPLATE,
  CPP_TEMPLATE_OVERRIDES,
} from "./template-definitions/cpp"
import { GO_CUSTOM_BOILERPLATE, GO_TEMPLATE_OVERRIDES } from "./template-definitions/go"
import {
  JAVA_CUSTOM_BOILERPLATE,
  JAVA_TEMPLATE_OVERRIDES,
} from "./template-definitions/java"
import {
  NODE_CUSTOM_BOILERPLATE,
  NODE_TEMPLATE_DEFINITIONS,
} from "./template-definitions/node"
import {
  PYTHON_CUSTOM_BOILERPLATE,
  PYTHON_TEMPLATE_OVERRIDES,
} from "./template-definitions/python"
import {
  RUST_CUSTOM_BOILERPLATE,
  RUST_TEMPLATE_OVERRIDES,
} from "./template-definitions/rust"
import {
  BUILT_IN_TEMPLATE_KEYS,
  CUSTOM_TEMPLATE_DEFINITION,
  CUSTOM_TEMPLATE_KEY,
  type BaseTemplateDefinition,
  type BuiltInTemplateName,
  type RecursionTemplate,
  type RecursionTemplateValue,
  type RecursionTemplateValueType,
  type TemplateOverride,
} from "./template-definitions/shared"

export type {
  BaseTemplateDefinition,
  BuiltInTemplateName,
  RecursionTemplate,
  RecursionTemplateValue,
  RecursionTemplateValueType,
  TemplateOverride,
}

export { BUILT_IN_TEMPLATE_KEYS, CUSTOM_TEMPLATE_KEY }

const TEMPLATE_OVERRIDES_BY_LANGUAGE: Record<
  Exclude<ExecutionLanguage, "node">,
  Record<BuiltInTemplateName, TemplateOverride>
> = {
  python: PYTHON_TEMPLATE_OVERRIDES,
  cpp: CPP_TEMPLATE_OVERRIDES,
  java: JAVA_TEMPLATE_OVERRIDES,
  csharp: CSHARP_TEMPLATE_OVERRIDES,
  go: GO_TEMPLATE_OVERRIDES,
  rust: RUST_TEMPLATE_OVERRIDES,
}

export const CUSTOM_BOILERPLATE_BY_LANGUAGE: Record<ExecutionLanguage, string> = {
  node: NODE_CUSTOM_BOILERPLATE,
  python: PYTHON_CUSTOM_BOILERPLATE,
  cpp: CPP_CUSTOM_BOILERPLATE,
  java: JAVA_CUSTOM_BOILERPLATE,
  csharp: CSHARP_CUSTOM_BOILERPLATE,
  go: GO_CUSTOM_BOILERPLATE,
  rust: RUST_CUSTOM_BOILERPLATE,
}

export const CUSTOM_BOILERPLATE_CODE = CUSTOM_BOILERPLATE_BY_LANGUAGE.node

function buildTemplate(
  definition: BaseTemplateDefinition,
  language: ExecutionLanguage
): RecursionTemplate {
  return {
    ...definition,
    language,
    editorLanguage: getMonacoLanguage(language),
    supportsGlobals: supportsGlobalVariables(language),
    supportsMemoization: definition.memoizable,
  }
}

function getBuiltInTemplateDefinition(
  templateName: BuiltInTemplateName,
  language: ExecutionLanguage
): BaseTemplateDefinition {
  const baseDefinition: BaseTemplateDefinition =
    NODE_TEMPLATE_DEFINITIONS[templateName]

  if (language === "node") {
    return baseDefinition
  }

  const override = TEMPLATE_OVERRIDES_BY_LANGUAGE[language][templateName]
  const supportsGlobals = supportsGlobalVariables(language)

  return {
    ...baseDefinition,
    ...override,
    parameters: override.parameters ?? baseDefinition.parameters,
    globalVariables: supportsGlobals
      ? (override.globalVariables ?? baseDefinition.globalVariables)
      : undefined,
  }
}

export const RECURSION_TEMPLATES: Record<string, RecursionTemplate> = {
  [CUSTOM_TEMPLATE_KEY]: buildTemplate(
    {
      ...CUSTOM_TEMPLATE_DEFINITION,
      code: CUSTOM_BOILERPLATE_CODE,
    },
    "node"
  ),
  ...Object.fromEntries(
    BUILT_IN_TEMPLATE_KEYS.map((key) => [
      key,
      buildTemplate(NODE_TEMPLATE_DEFINITIONS[key], "node"),
    ])
  ),
}

export function getCustomTemplate(
  language: ExecutionLanguage,
  customParams: RecursionTemplateValue[] = []
): RecursionTemplate {
  return {
    ...CUSTOM_TEMPLATE_DEFINITION,
    code: CUSTOM_BOILERPLATE_BY_LANGUAGE[language],
    parameters: customParams,
    language,
    editorLanguage: getMonacoLanguage(language),
    supportsGlobals: supportsGlobalVariables(language),
    supportsMemoization: true,
  }
}

export function getTemplate(
  templateName: string,
  language: ExecutionLanguage,
  customParams: RecursionTemplateValue[] = []
): RecursionTemplate {
  if (templateName === CUSTOM_TEMPLATE_KEY) {
    return getCustomTemplate(language, customParams)
  }

  if (!BUILT_IN_TEMPLATE_KEYS.includes(templateName as BuiltInTemplateName)) {
    return getCustomTemplate(language)
  }

  return buildTemplate(
    getBuiltInTemplateDefinition(templateName as BuiltInTemplateName, language),
    language
  )
}

export function getTemplateNamesForLanguage(_language: ExecutionLanguage) {
  return Object.keys(RECURSION_TEMPLATES)
}

export const TEMPLATE_NAMES = Object.keys(RECURSION_TEMPLATES) as Array<
  keyof typeof RECURSION_TEMPLATES
>
