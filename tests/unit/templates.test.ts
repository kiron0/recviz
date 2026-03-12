import { describe, expect, it } from "vitest"

import {
  CUSTOM_BOILERPLATE_CODE,
  CUSTOM_TEMPLATE_KEY,
  RECURSION_TEMPLATES,
  TEMPLATE_NAMES,
} from "@/lib/templates"
import { extractFunctionName } from "@/lib/executor"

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
