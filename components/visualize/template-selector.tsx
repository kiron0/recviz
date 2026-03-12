"use client"

import {
  CUSTOM_TEMPLATE_KEY,
  RECURSION_TEMPLATES,
  TEMPLATE_NAMES,
} from "@/lib/templates"
import { Label } from "@/components/ui/label"
import {
  Select,
  SelectContent,
  SelectGroup,
  SelectItem,
  SelectLabel,
  SelectSeparator,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select"

interface TemplateSelectorProps {
  selectedTemplate: string
  onTemplateSelect: (templateName: string) => void
}

export function TemplateSelector({
  selectedTemplate,
  onTemplateSelect,
}: TemplateSelectorProps) {
  const builtInNames = TEMPLATE_NAMES.filter((n) => n !== CUSTOM_TEMPLATE_KEY)

  return (
    <div
      data-onboarding-target="template-selector"
      className="border-border/70 bg-card/40 space-y-2 rounded-xl border p-4 shadow-sm backdrop-blur-sm"
    >
      <Label htmlFor="template-selector">Template</Label>
      <Select value={selectedTemplate} onValueChange={onTemplateSelect}>
        <SelectTrigger id="template-selector" className="w-full">
          <SelectValue placeholder="Choose a recursion algorithm" />
        </SelectTrigger>
        <SelectContent>
          <SelectGroup>
            <SelectItem value={CUSTOM_TEMPLATE_KEY}>
              Custom — write your own
            </SelectItem>
          </SelectGroup>
          <SelectSeparator />
          <SelectGroup>
            <SelectLabel className="text-muted-foreground/70 text-xs">
              Built-in templates
            </SelectLabel>
            {builtInNames.map((name) => (
              <SelectItem key={name} value={name}>
                {RECURSION_TEMPLATES[name].name}
              </SelectItem>
            ))}
          </SelectGroup>
        </SelectContent>
      </Select>
    </div>
  )
}
