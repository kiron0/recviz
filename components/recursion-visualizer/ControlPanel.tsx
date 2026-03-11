'use client';

import React from 'react';
import { Badge } from '@/components/ui/badge';
import { Label } from '@/components/ui/label';
import { Slider } from '@/components/ui/slider';
import { Switch } from '@/components/ui/switch';
import { formatNodeValue } from '@/lib/recursion-visualizer';

interface ControlPanelProps {
  currentStep: number;
  totalSteps: number;
  executionSpeed: number;
  onSpeedChange: (speed: number) => void;
  result: any;
  executionTime: number;
  memoHits: number;
  totalCalls: number;
  maxDepth: number;
  enableStepByStepAnimation: boolean;
  onStepByStepAnimationToggle: (enabled: boolean) => void;
  enableMemoization: boolean;
  onMemoizationToggle: (enabled: boolean) => void;
}

export function ControlPanel({
  currentStep,
  totalSteps,
  executionSpeed,
  onSpeedChange,
  result,
  executionTime,
  memoHits,
  totalCalls,
  maxDepth,
  enableStepByStepAnimation,
  onStepByStepAnimationToggle,
  enableMemoization,
  onMemoizationToggle
}: ControlPanelProps) {
  return (
    <div className='flex flex-col gap-4'>
      <div className='space-y-5 rounded-xl border border-border/70 bg-card/40 p-4 shadow-sm backdrop-blur-sm'>
        <div className='space-y-1'>
          <Label>Options</Label>
          <p className='text-sm text-muted-foreground'>
            Configure animation behavior and recursive-call caching.
          </p>
        </div>

        <div className='space-y-2 rounded-lg border border-border/60 bg-muted/30 p-3'>
          <div className='flex items-center justify-between gap-4'>
            <Label htmlFor='step-animation' className='text-sm font-medium'>
              Enable step-by-step animation
            </Label>
            <Switch
              id='step-animation'
              checked={enableStepByStepAnimation}
              onCheckedChange={onStepByStepAnimationToggle}
            />
          </div>
          <div className='flex items-center justify-between gap-4'>
            <Label htmlFor='memoization' className='text-sm font-medium'>
              Enable memoization
            </Label>
            <Switch
              id='memoization'
              checked={enableMemoization}
              onCheckedChange={onMemoizationToggle}
            />
          </div>
        </div>

        <div className='space-y-3'>
          <div className='flex items-center justify-between'>
            <Label className='text-xs tracking-[0.2em] text-muted-foreground'>
              Animation Speed
            </Label>
            <Badge variant='secondary'>{executionSpeed.toFixed(1)}x</Badge>
          </div>
          <div className={enableStepByStepAnimation ? '' : 'opacity-50'}>
            <Slider
              value={[executionSpeed]}
              min={0.5}
              max={6}
              step={0.5}
              onValueChange={(value) => onSpeedChange(value[0] ?? 1)}
              disabled={!enableStepByStepAnimation}
            />
          </div>
        </div>
      </div>

      {totalSteps > 0 && (
        <div className='space-y-4 rounded-xl border border-border/70 bg-card/40 p-4 shadow-sm backdrop-blur-sm'>
          <div className='space-y-1'>
            <Label>Execution Stats</Label>
            <p className='text-sm text-muted-foreground'>
              Summary for the current recursion run.
            </p>
          </div>

          <div className='grid grid-cols-2 gap-3 text-sm'>
            <div className='rounded-lg border border-border/60 bg-muted/25 p-3'>
              <div className='text-xs tracking-[0.18em] text-muted-foreground'>
                Operations Needed
              </div>
              <div className='mt-2 text-xl font-semibold'>{totalSteps}</div>
            </div>
            <div className='rounded-lg border border-border/60 bg-muted/25 p-3'>
              <div className='text-xs tracking-[0.18em] text-muted-foreground'>Total Calls</div>
              <div className='mt-2 text-xl font-semibold'>{totalCalls}</div>
            </div>
            <div className='rounded-lg border border-border/60 bg-muted/25 p-3'>
              <div className='text-xs tracking-[0.18em] text-muted-foreground'>Memo Hits</div>
              <div className='mt-2 text-xl font-semibold'>{memoHits}</div>
            </div>
            <div className='rounded-lg border border-border/60 bg-muted/25 p-3'>
              <div className='text-xs tracking-[0.18em] text-muted-foreground'>Tree Depth</div>
              <div className='mt-2 text-xl font-semibold'>{maxDepth}</div>
            </div>
            <div className='rounded-lg border border-border/60 bg-muted/25 p-3'>
              <div className='text-xs tracking-[0.18em] text-muted-foreground'>Exec Time</div>
              <div className='mt-2 text-xl font-semibold'>{executionTime.toFixed(2)}ms</div>
            </div>
          </div>

          {result !== null && result !== undefined && (
            <div className='rounded-lg border border-border/60 bg-muted/25 p-3'>
              <div className='mb-2 text-xs tracking-[0.18em] text-muted-foreground'>Result</div>
              <code className='block wrap-break-word font-mono text-xl text-foreground'>
                {formatNodeValue(result)}
              </code>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
