import { Config } from "@/config"
import { expect, test } from "playwright/test"

import {
  primeTheme,
  runFibonacci,
  waitForEditor,
  waitForVisualization,
} from "./helpers"

test.describe("Workspace flows", () => {
  test.beforeEach(async ({ page }) => {
    await page.setViewportSize({ width: 1440, height: 1000 })
    await primeTheme(page, "light")
    await page.addInitScript(
      ({ storageKey, customCodeKey, customParamsKey }) => {
        localStorage.removeItem(storageKey)
        localStorage.removeItem(`${storageKey}:saved`)
        localStorage.removeItem(customCodeKey)
        localStorage.removeItem(customParamsKey)
      },
      {
        storageKey: Config.keys.storageKey,
        customCodeKey: Config.keys.customCode,
        customParamsKey: Config.keys.customParams,
      }
    )
    await page.goto("/visualize")
    await waitForEditor(page)
  })

  test("saves workspace and imports pasted json", async ({ page }) => {
    await runFibonacci(page, 6)

    await page.getByRole("button", { name: /^save$/i }).click()
    await page.getByLabel(/workspace name/i).fill("Browser Fib")
    await page.getByRole("button", { name: /save workspace/i }).click()
    await expect(page.getByRole("status")).toContainText(/saved "browser fib"/i)

    const importedSession = JSON.stringify({
      version: 1,
      id: "import-browser-1",
      name: "Imported Browser Fib",
      selectedTemplate: "fibonacci",
      code: "function fibonacci(n) { if (n <= 1) return n; return fibonacci(n - 1) + fibonacci(n - 2); }",
      customParams: [],
      parameters: [{ name: "n", value: "5" }],
      globals: [{ name: "", value: "" }],
      settings: {
        enableStepByStepAnimation: true,
        enableMemoization: false,
        executionSpeed: 1,
      },
      createdAt: "2026-06-16T12:00:00.000Z",
      updatedAt: "2026-06-16T12:00:00.000Z",
    })

    await page.getByRole("button", { name: /^import$/i }).click()
    await page.getByLabel(/paste exported json/i).fill(importedSession)
    await page.getByRole("button", { name: /import pasted json/i }).click()

    await expect(page.getByRole("status")).toContainText(
      /imported "imported browser fib"/i
    )
    await waitForVisualization(page)
  })
})
