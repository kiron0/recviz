// @vitest-environment jsdom

import { render, screen } from "@testing-library/react"
import userEvent from "@testing-library/user-event"
import { describe, expect, it, vi } from "vitest"

import { TemplateSelector } from "@/components/recursion-visualizer/template-selector"

describe("TemplateSelector", () => {
  it("renders the template combobox with custom and built-in options", async () => {
    const user = userEvent.setup()
    const onTemplateSelect = vi.fn()

    render(
      <TemplateSelector
        selectedTemplate="fibonacci"
        onTemplateSelect={onTemplateSelect}
      />
    )

    const trigger = screen.getByRole("combobox", { name: /template/i })
    expect(trigger).toBeInTheDocument()
    expect(trigger).toHaveTextContent("Fibonacci")

    await user.click(trigger)

    expect(screen.getByText("Custom — write your own")).toBeInTheDocument()
    expect(screen.getByText("Built-in templates")).toBeInTheDocument()

    await user.click(screen.getByRole("option", { name: "Factorial" }))
    expect(onTemplateSelect).toHaveBeenCalledWith("factorial")
  })
})
