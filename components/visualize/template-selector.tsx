"use client"

import {
  CUSTOM_TEMPLATE_KEY,
  EXECUTION_LANGUAGES,
  getTemplate,
  getTemplateNamesForLanguage,
  LANGUAGE_LABELS,
  type ExecutionLanguage,
} from "@/utils"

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
  selectedLanguage: ExecutionLanguage
  onLanguageSelect: (language: ExecutionLanguage) => void
  selectedTemplate: string
  onTemplateSelect: (templateName: string) => void
}

export function TemplateSelector({
  selectedLanguage,
  onLanguageSelect,
  selectedTemplate,
  onTemplateSelect,
}: TemplateSelectorProps) {
  const builtInNames = getTemplateNamesForLanguage(selectedLanguage).filter(
    (name) => name !== CUSTOM_TEMPLATE_KEY
  )

  return (
    <div
      data-onboarding-target="template-selector"
      className="border-border/70 bg-card/40 space-y-2 rounded-xl border p-4 shadow-sm backdrop-blur-sm"
    >
      <div className="space-y-2">
        <Label htmlFor="language-selector">Language</Label>
        <Select
          value={selectedLanguage}
          onValueChange={(value) => onLanguageSelect(value as ExecutionLanguage)}
        >
          <SelectTrigger id="language-selector" className="w-full">
            <SelectValue placeholder="Choose a language" />
          </SelectTrigger>
          <SelectContent>
            <SelectGroup>
              {EXECUTION_LANGUAGES.map((language) => (
                <SelectItem key={language} value={language}>
                  {LANGUAGE_LABELS[language]}
                </SelectItem>
              ))}
            </SelectGroup>
          </SelectContent>
        </Select>
      </div>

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
          {builtInNames.length > 0 ? (
            <>
              <SelectSeparator />
              <SelectGroup>
                <SelectLabel className="text-muted-foreground/70 text-xs">
                  Built-in templates
                </SelectLabel>
                {builtInNames.map((name) => (
                  <SelectItem key={name} value={name}>
                    {getTemplate(name, selectedLanguage).name}
                  </SelectItem>
                ))}
              </SelectGroup>
            </>
          ) : null}
        </SelectContent>
      </Select>
    </div>
  )
}
