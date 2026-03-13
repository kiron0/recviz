import { expect, test } from "playwright/test"

import { primeTheme, waitForEditor } from "./helpers"

test.describe("Options sidebar toggles", () => {
  test.beforeEach(async ({ page }) => {
    await page.setViewportSize({ width: 1440, height: 1000 })
    await primeTheme(page, "light")
    await page.goto("/visualize")
    await waitForEditor(page)
    await expect(page.getByText("Options", { exact: true })).toBeVisible()
  })

  test("step-by-step + memoization toggles change visually and the speed slider disables", async ({
    page,
  }) => {
    const stepSwitch = page.getByRole("switch", {
      name: /toggle step-by-step animation/i,
    })
    const memoSwitch = page.getByRole("switch", { name: /toggle memoization/i })
    const speedSlider = page.locator(
      '[aria-labelledby="recviz-animation-speed-label"]'
    )

    await expect(stepSwitch).toHaveAttribute("data-state", "checked")
    await expect(memoSwitch).toHaveAttribute("data-state", "unchecked")

    await stepSwitch.click()
    await expect(stepSwitch).toHaveAttribute("data-state", "unchecked")
    await expect
      .poll(() =>
        speedSlider.evaluate((el) => {
          const slider = el as HTMLElement | null
          if (!slider) return null
          const ariaDisabled = slider.getAttribute("aria-disabled")
          if (ariaDisabled === "true") return true
          if (ariaDisabled === "false") return false
          if (slider.hasAttribute("data-disabled")) return true
          return false
        })
      )
      .toBe(true)

    await stepSwitch.click()
    await expect(stepSwitch).toHaveAttribute("data-state", "checked")
    await expect
      .poll(() =>
        speedSlider.evaluate((el) => {
          const slider = el as HTMLElement | null
          if (!slider) return null
          const ariaDisabled = slider.getAttribute("aria-disabled")
          if (ariaDisabled === "true") return true
          if (ariaDisabled === "false") return false
          if (slider.hasAttribute("data-disabled")) return true
          return false
        })
      )
      .toBe(false)

    await memoSwitch.click()
    await expect(memoSwitch).toHaveAttribute("data-state", "checked")

    await memoSwitch.click()
    await expect(memoSwitch).toHaveAttribute("data-state", "unchecked")
  })
})
