import { readFile } from "node:fs/promises"
import { pathToFileURL } from "node:url"
import { expect, test, type Page } from "playwright/test"

import {
  expectDarkClass,
  primeTheme,
  runFibonacci,
  waitForEditor,
} from "./helpers"

async function downloadSvg(page: Page, outputPath: string) {
  const downloadPromise = page.waitForEvent("download", { timeout: 30_000 })
  await page.getByRole("button", { name: /download svg/i }).click()
  const download = await downloadPromise

  expect(download.suggestedFilename()).toBe("recviz-canvas.svg")
  await download.saveAs(outputPath)

  return readFile(outputPath, "utf8")
}

async function expectLightThemeSvg(svgText: string) {
  expect(svgText).toContain('data-recviz-background="true"')
  expect(svgText).toContain('data-recviz-node="true"')
  expect(svgText).toContain('fill="#ffffff"')
  expect(svgText).not.toContain("var(--")
  expect(svgText).not.toContain("color-mix(")
  expect(svgText).not.toContain("recviz-export-grid")
}

test.describe("SVG download", () => {
  for (const appTheme of ["dark", "light"] as const) {
    test(`downloads a standalone light-theme svg with visible nodes while app theme is ${appTheme}`, async ({
      page,
      context,
    }, testInfo) => {
      test.slow()

      await page.setViewportSize({ width: 1440, height: 1000 })
      await primeTheme(page, appTheme)
      await page.goto("/visualize")
      await waitForEditor(page)
      await expectDarkClass(page, appTheme === "dark")
      await runFibonacci(page, 6)

      const outputPath = testInfo.outputPath(`recviz-${appTheme}.svg`)
      const svgText = await downloadSvg(page, outputPath)

      expect(
        (svgText.match(/data-recviz-node="true"/g) ?? []).length
      ).toBeGreaterThan(0)
      await expectLightThemeSvg(svgText)

      const svgPage = await context.newPage()
      await svgPage.goto(pathToFileURL(outputPath).toString(), {
        waitUntil: "domcontentloaded",
      })

      const rendered = await svgPage.evaluate(() => ({
        background: document
          .querySelector("[data-recviz-background='true']")
          ?.getAttribute("fill"),
        nodeCount: document.querySelectorAll("[data-recviz-node='true']")
          .length,
        textCount: document.querySelectorAll("text").length,
      }))

      expect(rendered.background).toBe("#ffffff")
      expect(rendered.nodeCount).toBeGreaterThan(0)
      expect(rendered.textCount).toBeGreaterThan(0)
    })
  }
})
