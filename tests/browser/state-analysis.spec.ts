import { expect, test } from "playwright/test"

import {
  executeCurrentCode,
  primeTheme,
  runFibonacci,
  waitForEditor,
  waitForVisualization,
} from "./helpers"

test.describe("State analysis panel", () => {
  test.beforeEach(async ({ page }) => {
    await page.setViewportSize({ width: 1440, height: 1000 })
    await primeTheme(page, "light")
    await page.goto("/visualize")
    await waitForEditor(page)
  })

  test("shows per-step call stack state and memo cache state", async ({
    page,
  }) => {
    await runFibonacci(page, 6)

    await expect(
      page.getByRole("region", { name: /state analysis/i })
    ).toBeVisible()
    await expect(
      page.getByText(/Memoization was off for this run/i)
    ).toBeVisible()

    await page.getByRole("switch", { name: /toggle memoization/i }).click()
    await executeCurrentCode(page)
    await waitForVisualization(page)
    await expect(
      page.getByRole("button", { name: /go to last step/i }).first()
    ).toBeDisabled()

    await page
      .getByRole("button", { name: /go to first step/i })
      .first()
      .click()

    await expect(
      page.getByRole("button", { name: /go to previous step/i }).first()
    ).toBeDisabled()
    await expect(page.getByText(/Step 1 \/ \d+/i)).toBeVisible()
    await expect(page.getByText("fibonacci(6)").first()).toBeVisible()
    await expect(
      page.getByText(/No memoized values have been cached yet/i)
    ).toBeVisible()

    await page
      .getByRole("button", { name: /go to last step/i })
      .first()
      .click()

    await expect(
      page.getByText(/The stack is empty at this step/i)
    ).toBeVisible()
    await expect(page.getByText(/Stored at step/i).first()).toBeVisible()
    await expect(page.getByText(/hit|hits/i).first()).toBeVisible()
  })
})
