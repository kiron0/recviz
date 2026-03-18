import { readFile } from "node:fs/promises"
import { pathToFileURL } from "node:url"
import { expect, test, type Page } from "playwright/test"

import {
  expectDarkClass,
  primeTheme,
  runFibonacci,
  waitForEditor,
} from "./helpers"

async function downloadFile(
  page: Page,
  buttonName: RegExp,
  outputPath: string
) {
  await page.getByRole("button", { name: /open export options/i }).click()
  const downloadPromise = page.waitForEvent("download", { timeout: 30_000 })
  await page.getByRole("button", { name: buttonName }).click()
  const download = await downloadPromise

  await download.saveAs(outputPath)

  return {
    suggestedFilename: download.suggestedFilename(),
    contents: await readFile(outputPath),
  }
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
      const download = await downloadFile(page, /download svg/i, outputPath)
      const svgText = download.contents.toString("utf8")

      expect(download.suggestedFilename).toBe("recviz-canvas.svg")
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

  test("downloads png and structured trace exports", async ({
    page,
  }, testInfo) => {
    await page.setViewportSize({ width: 1440, height: 1000 })
    await primeTheme(page, "light")
    await page.goto("/visualize")
    await waitForEditor(page)
    await runFibonacci(page, 6)

    const pngOutputPath = testInfo.outputPath("recviz-canvas.png")
    const pngDownload = await downloadFile(page, /download png/i, pngOutputPath)

    expect(pngDownload.suggestedFilename).toBe("recviz-canvas.png")
    expect(pngDownload.contents.subarray(0, 8)).toEqual(
      Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a])
    )

    const traceOutputPath = testInfo.outputPath("recviz-trace.json")
    const traceDownload = await downloadFile(
      page,
      /export trace json/i,
      traceOutputPath
    )
    const traceJson = JSON.parse(traceDownload.contents.toString("utf8")) as {
      version: number
      currentStep: number
      summary: { totalCalls: number; totalSteps: number }
      trace: { nodes: Array<{ functionName: string }> }
      graph: { nodes: Array<{ id: string }>; edges: Array<{ id: string }> }
    }

    expect(traceDownload.suggestedFilename).toBe("recviz-trace.json")
    expect(traceJson.version).toBe(1)
    expect(traceJson.currentStep).toBeGreaterThan(0)
    expect(traceJson.summary.totalCalls).toBeGreaterThan(0)
    expect(traceJson.summary.totalSteps).toBeGreaterThan(0)
    expect(traceJson.trace.nodes[0]?.functionName).toBe("fibonacci")
    expect(traceJson.graph.nodes.length).toBeGreaterThan(0)
    expect(traceJson.graph.edges.length).toBeGreaterThan(0)
  })
})
