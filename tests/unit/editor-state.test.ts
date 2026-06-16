import { describe, expect, it } from "vitest"

import { syncCustomParameterState } from "@/components/visualize/lib/editor-state"

describe("syncCustomParameterState", () => {
  it("detects custom function params and preserves entered values", () => {
    const result = syncCustomParameterState(
      `function myRecursion(n) {
        if (n <= 0) return 0
        return myRecursion(n - 1) + n
      }`,
      [],
      {
        parameters: [{ name: "n", value: "10" }],
        globals: [{ name: "", value: "" }],
      }
    )

    expect(result.params).toEqual([
      { name: "n", type: "number", defaultValue: "" },
    ])
    expect(result.inputs.parameters).toEqual([{ name: "n", value: "10" }])
  })
})
