"use client";

import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { RECURSION_TEMPLATES, TEMPLATE_NAMES } from "@/lib/templates";

interface TemplateSelectorProps {
  selectedTemplate: string;
  onTemplateSelect: (templateName: string) => void;
}

export function TemplateSelector({
  selectedTemplate,
  onTemplateSelect,
}: TemplateSelectorProps) {
  return (
    <div className="space-y-2 rounded-xl border border-border/70 bg-card/40 p-4 shadow-sm backdrop-blur-sm">
      <Label htmlFor="template-selector">Template</Label>
      <Select value={selectedTemplate} onValueChange={onTemplateSelect}>
        <SelectTrigger id="template-selector" className="w-full">
          <SelectValue placeholder="Choose a recursion algorithm" />
        </SelectTrigger>
        <SelectContent>
          {TEMPLATE_NAMES.map((name) => (
            <SelectItem key={name} value={name}>
              {RECURSION_TEMPLATES[name].name}
            </SelectItem>
          ))}
        </SelectContent>
      </Select>
    </div>
  );
}
