import { describe, expect, it } from "vitest"

import {
  executeRecursiveFunction,
  extractFunctionName,
  parseArguments,
  parseGlobalVariables,
} from "@/lib/executor"
import { buildViewerGraph } from "@/lib/recursion-visualizer"
import {
  CUSTOM_TEMPLATE_KEY,
  RECURSION_TEMPLATES,
  TEMPLATE_NAMES,
} from "@/lib/templates"
import { buildExecutionTree } from "@/lib/tree-builder"

const builtInTemplateNames = TEMPLATE_NAMES.filter(
  (templateName) => templateName !== CUSTOM_TEMPLATE_KEY
)

describe("built-in template integration", () => {
  it.each(builtInTemplateNames)(
    "executes %s with default inputs and builds the visualization pipeline",
    async (templateName) => {
      const template = RECURSION_TEMPLATES[templateName]
      const args = parseArguments(
        template.parameters.map((parameter) => String(parameter.defaultValue)),
        template.parameters.map((parameter) => parameter.type)
      )
      const globals = parseGlobalVariables(
        (template.globalVariables ?? []).map((globalVariable) => ({
          name: globalVariable.name,
          value: String(globalVariable.defaultValue),
        })),
        extractFunctionName(template.code)
      )

      const execution = await executeRecursiveFunction(
        template.code,
        extractFunctionName(template.code),
        args,
        globals,
        template.memoizable
      )

      expect(execution.success).toBe(true)
      expect(execution.trace.length).toBeGreaterThan(1)

      const tree = buildExecutionTree(execution.trace)
      const graph = buildViewerGraph(tree)

      expect(tree.totalCalls).toBe(tree.nodes.length)
      expect(tree.totalSteps).toBe(execution.trace.length)
      expect(graph).not.toBeNull()
      expect(Object.keys(graph!.nodes)).toHaveLength(tree.nodes.length)
      expect(graph!.logs).toHaveLength(tree.totalSteps)
      expect(graph!.maxTime).toBe(tree.totalSteps - 1)
    }
  )

  it("memoization preserves results for a repeated-subproblem template", async () => {
    const template = RECURSION_TEMPLATES.fibonacci
    const args = parseArguments(["8"], ["number"])
    const functionName = extractFunctionName(template.code)

    const withoutMemo = await executeRecursiveFunction(
      template.code,
      functionName,
      args,
      [],
      false
    )
    const withMemo = await executeRecursiveFunction(
      template.code,
      functionName,
      args,
      [],
      true
    )

    expect(withoutMemo.success).toBe(true)
    expect(withMemo.success).toBe(true)
    expect(withMemo.result).toBe(withoutMemo.result)

    const treeWithoutMemo = buildExecutionTree(withoutMemo.trace)
    const treeWithMemo = buildExecutionTree(withMemo.trace)

    expect(treeWithMemo.memoHits).toBeGreaterThan(0)
    expect(treeWithMemo.totalCalls).toBeLessThan(treeWithoutMemo.totalCalls)
  })
})
