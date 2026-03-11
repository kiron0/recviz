'use client';

import React from 'react';
import { Badge } from '@/components/ui/badge';
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from '@/components/ui/card';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue
} from '@/components/ui/select';
import { RECURSION_TEMPLATES, TEMPLATE_NAMES } from '@/lib/templates';

interface TemplateSelectorProps {
  selectedTemplate: string;
  onTemplateSelect: (templateName: string) => void;
}

export function TemplateSelector({
  selectedTemplate,
  onTemplateSelect
}: TemplateSelectorProps) {
  const currentTemplate = RECURSION_TEMPLATES[selectedTemplate];

  return (
    <Card className='border-border/70 bg-card/90 shadow-lg'>
      <CardHeader className='border-b border-border/60 bg-muted/20'>
        <CardTitle>Template</CardTitle>
        <CardDescription>
          Start from a known recursive pattern and tune it from there.
        </CardDescription>
      </CardHeader>
      <CardContent className='space-y-4 pt-6'>
        <Select value={selectedTemplate} onValueChange={onTemplateSelect}>
          <SelectTrigger className='w-full'>
            <SelectValue placeholder='Choose a recursion algorithm' />
          </SelectTrigger>
          <SelectContent>
            {TEMPLATE_NAMES.map((name) => (
              <SelectItem key={name} value={name}>
                {RECURSION_TEMPLATES[name].name}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>

        {currentTemplate && (
          <div className='rounded-xl border border-border/60 bg-muted/30 p-4'>
            <div className='flex items-start justify-between gap-3'>
              <div>
                <div className='text-sm font-semibold'>{currentTemplate.name}</div>
                <p className='mt-1 text-xs text-muted-foreground'>
                  {currentTemplate.description}
                </p>
              </div>
              <Badge variant={currentTemplate.memoizable ? 'default' : 'outline'}>
                {currentTemplate.memoizable ? 'Memoizable' : 'Direct recursion'}
              </Badge>
            </div>
          </div>
        )}
      </CardContent>
    </Card>
  );
}
