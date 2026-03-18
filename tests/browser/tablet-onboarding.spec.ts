import { Config } from "@/config"
import { expect, test } from "playwright/test"

import { waitForEditor } from "./helpers"

test.describe("Tablet onboarding", () => {
  test.beforeEach(async ({ page }) => {
    await page.setViewportSize({ width: 1024, height: 900 })
    await page.addInitScript(
      ({ onboardingKey }) => {
        localStorage.removeItem(onboardingKey)
        localStorage.setItem("theme", "light")
        document.documentElement.classList.remove("dark")
      },
      { onboardingKey: Config.keys.onboarding }
    )
    await page.goto("/visualize")
    await waitForEditor(page)
  })

  test("opens the insights sheet before step 7, closes when going back to step 6, and reopens on return", async ({
    page,
  }) => {
    const onboardingDialog = page
      .locator('div[role="dialog"]')
      .filter({ hasText: /Step \d+ \/ 12/ })

    await expect(
      page.getByRole("heading", { name: /choose a starting point/i })
    ).toBeVisible()

    for (let step = 0; step < 5; step += 1) {
      await page.getByRole("button", { name: /^next$/i }).click()
    }

    await expect(
      page.getByRole("heading", { name: /navigate the visualization/i })
    ).toBeVisible()
    await expect(
      page.getByRole("dialog", { name: /controls and insights/i })
    ).toBeHidden()

    await page.getByRole("button", { name: /^next$/i }).click()

    const insightsSheet = page.getByRole("dialog", {
      name: /controls and insights/i,
    })
    await expect(insightsSheet).toBeVisible()
    await expect(onboardingDialog.getByText("Step 7 / 12")).toBeVisible()
    await expect(
      onboardingDialog.getByText("Adjust playback and help options")
    ).toBeVisible()

    await onboardingDialog.locator('button:has-text("Back")').click()

    await expect(
      page.getByRole("heading", { name: /navigate the visualization/i })
    ).toBeVisible()
    await expect(insightsSheet).toBeHidden()

    await page.getByRole("button", { name: /^next$/i }).click()

    await expect(insightsSheet).toBeVisible()
    await expect(
      onboardingDialog.getByText("Adjust playback and help options")
    ).toBeVisible()
  })
})
