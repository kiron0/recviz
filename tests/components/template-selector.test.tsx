// @vitest-environment jsdom

import { fireEvent, render, screen } from "@testing-library/react"
import { describe, expect, it, vi } from "vitest"

import { TemplateSelector } from "@/components/visualize/template-selector"

vi.mock("@/components/ui/select", () => {
  let currentValue = ""
  let onValueChange: ((value: string) => void) | undefined

  return {
    Select: ({
      value,
      onValueChange: handleValueChange,
      children,
    }: {
      value: string
      onValueChange?: (value: string) => void
      children: React.ReactNode
    }) => {
      currentValue = value
      onValueChange = handleValueChange
      return <div>{children}</div>
    },
    SelectTrigger: ({
      id,
      children,
    }: {
      id?: string
      children: React.ReactNode
    }) => (
      <button
        type="button"
        role="combobox"
        id={id}
        aria-controls="template-selector-options"
        aria-expanded="false"
      >
        {children}
      </button>
    ),
    SelectValue: ({ placeholder }: { placeholder?: string }) => (
      <span>{currentValue || placeholder}</span>
    ),
    SelectContent: ({ children }: { children: React.ReactNode }) => (
      <div id="template-selector-options">{children}</div>
    ),
    SelectGroup: ({ children }: { children: React.ReactNode }) => (
      <div>{children}</div>
    ),
    SelectLabel: ({ children }: { children: React.ReactNode }) => (
      <div>{children}</div>
    ),
    SelectSeparator: () => <hr />,
    SelectItem: ({
      value,
      children,
    }: {
      value: string
      children: React.ReactNode
    }) => (
      <button
        type="button"
        role="option"
        aria-selected={currentValue === value}
        onClick={() => onValueChange?.(value)}
      >
        {children}
      </button>
    ),
  }
})

describe("TemplateSelector", () => {
  it("renders the template combobox with custom and built-in options", () => {
    const onTemplateSelect = vi.fn()

    render(
      <TemplateSelector
        selectedLanguage="node"
        onLanguageSelect={vi.fn()}
        selectedTemplate="fibonacci"
        onTemplateSelect={onTemplateSelect}
      />
    )

    expect(
      screen.getByRole("combobox", { name: /template/i })
    ).toBeInTheDocument()
    expect(screen.getByText("fibonacci")).toBeInTheDocument()
    expect(screen.getByText("Custom — write your own")).toBeInTheDocument()
    expect(screen.getByText("Built-in templates")).toBeInTheDocument()

    fireEvent.click(screen.getByRole("option", { name: "Factorial" }))
    expect(onTemplateSelect).toHaveBeenCalledWith("factorial")
  })

  it("keeps built-in templates available for non-node languages", () => {
    render(
      <TemplateSelector
        selectedLanguage="python"
        onLanguageSelect={vi.fn()}
        selectedTemplate="fibonacci"
        onTemplateSelect={vi.fn()}
      />
    )

    expect(screen.getByText("Built-in templates")).toBeInTheDocument()
    expect(screen.getByRole("option", { name: "Factorial" })).toBeInTheDocument()
  })
})
