import {
  CUSTOM_BOILERPLATE_CODE,
  CUSTOM_TEMPLATE_KEY,
  EXECUTION_LANGUAGES,
  extractFunctionName,
  getTemplate,
  getTemplateNamesForLanguage,
  RECURSION_TEMPLATES,
  TEMPLATE_NAMES,
} from "@/utils"
import { describe, expect, it } from "vitest"

describe("template metadata", () => {
  it("exposes the custom template and boilerplate", () => {
    expect(CUSTOM_TEMPLATE_KEY).toBe("custom")
    expect(RECURSION_TEMPLATES.custom.code).toBe(CUSTOM_BOILERPLATE_CODE)
    expect(RECURSION_TEMPLATES.custom.parameters).toEqual([])
  })

  it("keeps template names aligned with the template map", () => {
    expect(new Set(TEMPLATE_NAMES)).toEqual(
      new Set(Object.keys(RECURSION_TEMPLATES))
    )
  })

  it("includes the expanded P2 recursion templates", () => {
    expect(RECURSION_TEMPLATES.mergeSort).toBeDefined()
    expect(RECURSION_TEMPLATES.depthFirstTraversal).toBeDefined()
    expect(RECURSION_TEMPLATES.editDistance).toBeDefined()
    expect(RECURSION_TEMPLATES.binarySearch).toBeDefined()
  })

  it("exposes built-in templates for every supported language", () => {
    for (const language of EXECUTION_LANGUAGES) {
      expect(getTemplateNamesForLanguage(language)).toEqual(TEMPLATE_NAMES)

      for (const templateName of TEMPLATE_NAMES) {
        const template = getTemplate(templateName, language)
        expect(template.language).toBe(language)
        expect(template.editorLanguage.length).toBeGreaterThan(0)

        if (templateName !== CUSTOM_TEMPLATE_KEY) {
          expect(extractFunctionName(template.code, language)).toBeTruthy()
        }
      }
    }
  })

  it("does not leak node global metadata into compiled-language templates", () => {
    expect(getTemplate("subsetSum", "cpp").supportsGlobals).toBe(false)
    expect(getTemplate("subsetSum", "cpp").globalVariables).toBeUndefined()

    expect(getTemplate("subsetSum", "java").supportsGlobals).toBe(false)
    expect(getTemplate("subsetSum", "java").globalVariables).toBeUndefined()

    expect(getTemplate("subsetSum", "csharp").supportsGlobals).toBe(false)
    expect(getTemplate("subsetSum", "csharp").globalVariables).toBeUndefined()

    expect(getTemplate("subsetSum", "go").supportsGlobals).toBe(false)
    expect(getTemplate("subsetSum", "go").globalVariables).toBeUndefined()

    expect(getTemplate("subsetSum", "rust").supportsGlobals).toBe(false)
    expect(getTemplate("subsetSum", "rust").globalVariables).toBeUndefined()
  })

  it("defines valid shape for every template", () => {
    for (const [key, template] of Object.entries(RECURSION_TEMPLATES)) {
      expect(template.name.length).toBeGreaterThan(0)
      expect(template.description.length).toBeGreaterThan(0)
      expect(template.code.length).toBeGreaterThan(0)
      expect(Array.isArray(template.parameters)).toBe(true)
      expect(typeof template.memoizable).toBe("boolean")

      if (key !== CUSTOM_TEMPLATE_KEY) {
        expect(extractFunctionName(template.code)).toBeTruthy()
      }

      for (const parameter of template.parameters) {
        expect(parameter.name.length).toBeGreaterThan(0)
        expect(["number", "string", "array"]).toContain(parameter.type)
      }

      for (const globalVariable of template.globalVariables ?? []) {
        expect(globalVariable.name.length).toBeGreaterThan(0)
        expect(["number", "string", "array"]).toContain(globalVariable.type)
      }
    }
  })
})
