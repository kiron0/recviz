import { cleanup } from "@testing-library/react"
import { afterEach } from "vitest"

import "@testing-library/jest-dom/vitest"

import { installBrowserTestShims } from "./browser-shims"

afterEach(() => {
  cleanup()
})

installBrowserTestShims()
