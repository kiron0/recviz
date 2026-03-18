import { expect, test } from "playwright/test"

import {
  executeCurrentCode,
  expectDarkClass,
  getStatValue,
  getTimelineStatus,
  primeTheme,
  runFibonacci,
  selectTemplate,
  setNumericParameter,
  waitForEditor,
  waitForVisualization,
} from "./helpers"

test.describe("RecViz browser flows", () => {
  test.beforeEach(async ({ page }) => {
    await page.setViewportSize({ width: 1440, height: 1000 })
    await primeTheme(page, "light")
    await page.goto("/visualize")
    await waitForEditor(page)
    await expectDarkClass(page, false)
  })

  test("executes recursion, navigates the timeline, and inspects node details", async ({
    page,
  }) => {
    await runFibonacci(page, 6)

    await expect(
      page.getByRole("region", { name: /execution stats/i })
    ).toBeVisible()
    await expect(getTimelineStatus(page)).toContainText(/returns|calls/)

    const currentStatus =
      (await getTimelineStatus(page).textContent())?.trim() ?? ""
    await page
      .getByRole("button", { name: /go to previous step/i })
      .first()
      .click()
    await expect(getTimelineStatus(page)).not.toHaveText(currentStatus)

    const graphNode = page.locator('[data-node-button="true"]').first()
    await graphNode.click()

    await expect(
      page.getByText(
        "Inspect the selected function call in the recursion graph."
      )
    ).toBeVisible()
    await expect(
      page.getByText(/Recursive call|Base case|Memoized/).first()
    ).toBeVisible()
    await expect(page.getByText("Return Value")).toBeVisible()
  })

  test("opens help and toggles the app theme", async ({ page }) => {
    await page.getByRole("button", { name: /open help/i }).click()
    await expect(
      page.getByRole("heading", { name: /how to use/i })
    ).toBeVisible()
    await expect(page.getByText(/canvas interactions/i)).toBeVisible()
    await page.getByRole("button", { name: /^close$/i }).click()
    await expect(
      page.getByRole("heading", { name: /how to use/i })
    ).toBeHidden()

    await page.getByRole("button", { name: /switch to dark theme/i }).click()
    await expectDarkClass(page, true)
    await page.getByRole("button", { name: /switch to light theme/i }).click()
    await expectDarkClass(page, false)
  })

  test("switches templates and shows execution stats for factorial", async ({
    page,
  }) => {
    await selectTemplate(page, "Factorial")
    await setNumericParameter(page, /^\s*n\s*\(number\)\s*$/i, "5")
    await executeCurrentCode(page)
    await waitForVisualization(page)

    await expect(
      page.getByRole("region", { name: /execution stats/i })
    ).toBeVisible()
    expect(await getStatValue(page, "Result")).toBe("120")
    await expect(page.getByText("Memo Hits")).toBeVisible()
  })

  test("memoization records hits for fibonacci and preserves the result", async ({
    page,
  }) => {
    await setNumericParameter(page, /^\s*n\s*\(number\)\s*$/i, "8")
    await executeCurrentCode(page)
    await waitForVisualization(page)

    const baselineCalls = Number(await getStatValue(page, "Total Calls"))
    const baselineResult = await getStatValue(page, "Result")

    await page.getByRole("switch", { name: /toggle memoization/i }).click()
    await executeCurrentCode(page)
    await waitForVisualization(page)

    const memoCalls = Number(await getStatValue(page, "Total Calls"))
    const memoHits = Number(await getStatValue(page, "Memo Hits"))
    const memoResult = await getStatValue(page, "Result")

    expect(memoHits).toBeGreaterThan(0)
    expect(memoCalls).toBeLessThan(baselineCalls)
    expect(memoResult).toBe(baselineResult)

    await expect(
      page.getByRole("region", { name: /derived insights/i })
    ).toBeVisible()

    const repeatedSubproblems = Number(
      await getStatValue(page, "Repeated Subproblems")
    )
    expect(repeatedSubproblems).toBeGreaterThan(0)

    await page
      .getByRole("button", { name: /compare memoized vs plain/i })
      .click()
    await expect(page.getByText(/comparison summary/i)).toBeVisible()

    const memoizationSavings = await getStatValue(page, "Memoization Savings")
    expect(memoizationSavings).toMatch(/%$/)
  })
})
