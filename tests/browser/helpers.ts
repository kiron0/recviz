import { Config } from "@/config"
import type { Locator, Page } from "playwright/test"
import { expect } from "playwright/test"

export async function waitForEditor(page: Page) {
  const loadingEditor = page.getByText(/loading editor/i).first()
  if (await loadingEditor.isVisible().catch(() => false)) {
    await loadingEditor.waitFor({ state: "hidden", timeout: 60_000 })
  }

  await page
    .getByRole("combobox", { name: /template/i })
    .waitFor({ state: "visible", timeout: 60_000 })
}

export async function primeTheme(page: Page, theme: "dark" | "light") {
  await page.addInitScript(
    ({ nextTheme, onboardingKey }) => {
      localStorage.setItem("theme", nextTheme)
      localStorage.setItem(onboardingKey, "completed")
      document.documentElement.classList.toggle("dark", nextTheme === "dark")
    },
    { nextTheme: theme, onboardingKey: Config.keys.onboarding }
  )
}

export async function setNumericParameter(
  page: Page,
  labelText: RegExp | string,
  value: string
) {
  const input = page.getByLabel(labelText).first()
  await input.waitFor({ state: "visible", timeout: 30_000 })
  await input.fill(value)
}

export async function selectTemplate(page: Page, templateName: string) {
  await page.getByRole("combobox", { name: /template/i }).click()
  await page.getByRole("option", { name: templateName }).click()
}

export async function executeCurrentCode(page: Page) {
  await page.getByRole("button", { name: /^execute$/i }).click()
}

export async function waitForVisualization(page: Page) {
  await page
    .getByRole("button", { name: /open export options/i })
    .waitFor({ state: "visible", timeout: 60_000 })
}

export async function runFibonacci(page: Page, n: number) {
  await setNumericParameter(page, /^\s*n\s*\(number\)\s*$/i, String(n))
  await executeCurrentCode(page)
  await waitForVisualization(page)
}

export async function getStatValue(page: Page, label: string): Promise<string> {
  const labelNode = page.getByText(label, { exact: true }).first()
  const valueNode = labelNode.locator("xpath=following-sibling::*[1]")
  return (await valueNode.textContent())?.trim() ?? ""
}

export function getTimelineStatus(page: Page): Locator {
  return page.getByRole("status").first()
}

export async function expectDarkClass(page: Page, isDark: boolean) {
  await expect
    .poll(() =>
      page.evaluate(() => document.documentElement.classList.contains("dark"))
    )
    .toBe(isDark)
}
