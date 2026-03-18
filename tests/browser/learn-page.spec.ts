import { expect, test } from "playwright/test"

import { primeTheme } from "./helpers"

test.describe("Learn page", () => {
  test("renders recursion examples, mistakes, and best practices", async ({
    page,
  }) => {
    await page.setViewportSize({ width: 1440, height: 1000 })
    await primeTheme(page, "light")
    await page.goto("/learn")

    await expect(
      page.getByRole("heading", {
        name: /recursion examples, common mistakes, and practical habits/i,
      })
    ).toBeVisible()
    await expect(
      page.getByRole("heading", { name: /example templates/i })
    ).toBeVisible()
    await expect(
      page.getByRole("heading", { name: /common recursion mistakes/i })
    ).toBeVisible()
    await expect(
      page.getByRole("heading", { name: /best practices/i })
    ).toBeVisible()

    await page
      .getByRole("link", { name: /open visualizer/i })
      .first()
      .click()
    await expect(page).toHaveURL(/\/visualize$/)
  })
})
