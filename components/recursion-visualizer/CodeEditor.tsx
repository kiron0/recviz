'use client';

import React, { useEffect, useState } from 'react';
import { Play, WandSparkles } from 'lucide-react';
import { Button } from '@/components/ui/button';
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { formatRecursiveCode } from '@/lib/format-code';

interface CodeEditorProps {
  code: string;
  onCodeChange: (code: string) => void;
  parameters: Array<{
    name: string;
    type: 'number' | 'string' | 'array';
    defaultValue: string | number;
  }>;
  onExecute: (args: string[]) => void;
  isLoading: boolean;
  error: string | null;
}

export function CodeEditor({
  code,
  onCodeChange,
  parameters,
  onExecute,
  isLoading,
  error
}: CodeEditorProps) {
  const [parameterValues, setParameterValues] = useState<Record<string, string>>({});

  useEffect(() => {
    setParameterValues(
      parameters.reduce(
        (acc, param) => {
          acc[param.name] = String(param.defaultValue);
          return acc;
        },
        {} as Record<string, string>
      )
    );
  }, [parameters]);

  const handleParameterChange = (name: string, value: string) => {
    setParameterValues((prev) => ({
      ...prev,
      [name]: value
    }));
  };

  const handleFormat = () => {
    onCodeChange(formatRecursiveCode(code));
  };

  const handleExecute = () => {
    onExecute(parameters.map((param) => parameterValues[param.name] || ''));
  };

  return (
    <div className='flex flex-col gap-4'>
      <Card className='overflow-hidden border-border/70 bg-card/90 shadow-lg'>
        <CardHeader className='border-b border-border/60 bg-muted/30'>
          <CardTitle>Function Code</CardTitle>
          <CardDescription>
            Edit the recursive function, then use the formatter before executing it.
          </CardDescription>
        </CardHeader>
        <CardContent className='relative p-0'>
          <Textarea
            value={code}
            onChange={(e) => onCodeChange(e.target.value)}
            className='min-h-[320px] resize-none rounded-none border-0 bg-transparent px-5 py-4 pr-20 font-mono text-sm leading-6 shadow-none focus-visible:ring-0'
            spellCheck='false'
          />
          <Button
            type='button'
            variant='secondary'
            size='icon'
            onClick={handleFormat}
            aria-label='Format code'
            className='absolute right-4 bottom-4'
          >
            <WandSparkles className='size-4' />
          </Button>
        </CardContent>
      </Card>

      <Card className='border-border/70 bg-card/90 shadow-lg'>
        <CardHeader className='border-b border-border/60 bg-muted/20'>
          <CardTitle>Parameters</CardTitle>
          <CardDescription>
            These values seed the first recursive call.
          </CardDescription>
        </CardHeader>
        <CardContent className='space-y-4 pt-6'>
          {parameters.map((param) => (
            <div key={param.name}>
              <Label className='mb-2 block text-xs font-medium text-muted-foreground'>
                {param.name} ({param.type})
              </Label>
              <Input
                type='text'
                value={parameterValues[param.name] || ''}
                onChange={(e) => handleParameterChange(param.name, e.target.value)}
                className='text-sm'
                placeholder={String(param.defaultValue)}
              />
            </div>
          ))}
        </CardContent>
      </Card>

      {error && (
        <div className='rounded-lg border border-destructive/30 bg-destructive/10 p-3 text-sm text-destructive'>
          {error}
        </div>
      )}

      <Button
        type='button'
        onClick={handleExecute}
        disabled={isLoading}
        className='w-full py-6 font-semibold shadow-lg shadow-primary/20'
        size='lg'
      >
        <Play className='mr-2 size-4' />
        {isLoading ? 'Executing...' : 'Execute'}
      </Button>
    </div>
  );
}
