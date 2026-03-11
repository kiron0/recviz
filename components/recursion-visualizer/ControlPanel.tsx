'use client';

import React from 'react';
import { Pause, Play, RotateCcw } from 'lucide-react';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Checkbox } from '@/components/ui/checkbox';
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from '@/components/ui/card';
import { Label } from '@/components/ui/label';
import { Progress } from '@/components/ui/progress';
import { Slider } from '@/components/ui/slider';
import { formatNodeValue } from '@/lib/recursion-visualizer';

interface ControlPanelProps {
  isPlaying: boolean;
  onPlayPause: () => void;
  onReset: () => void;
  currentStep: number;
  totalSteps: number;
  onStepChange: (step: number) => void;
  executionSpeed: number;
  onSpeedChange: (speed: number) => void;
  result: any;
  executionTime: number;
  memoHits: number;
  totalCalls: number;
  maxDepth: number;
  enableMemoization: boolean;
  onMemoizationToggle: (enabled: boolean) => void;
}

export function ControlPanel({
  isPlaying,
  onPlayPause,
  onReset,
  currentStep,
  totalSteps,
  onStepChange,
  executionSpeed,
  onSpeedChange,
  result,
  executionTime,
  memoHits,
  totalCalls,
  maxDepth,
  enableMemoization,
  onMemoizationToggle
}: ControlPanelProps) {
  const progress = totalSteps > 0 ? ((currentStep + 1) / totalSteps) * 100 : 0;

  return (
    <div className='flex flex-col gap-4'>
      <Card className='border-border/70 bg-card/90 shadow-lg'>
        <CardHeader className='border-b border-border/60 bg-muted/20'>
          <CardTitle>Playback</CardTitle>
          <CardDescription>
            Move through the recursive execution in call order.
          </CardDescription>
        </CardHeader>
        <CardContent className='space-y-5 pt-6'>
          <div className='flex gap-2'>
            <Button
              onClick={onPlayPause}
              variant={isPlaying ? 'secondary' : 'default'}
              size='sm'
              className='flex-1'
              disabled={totalSteps === 0}
            >
              {isPlaying ? (
                <>
                  <Pause className='mr-2 size-4' />
                  Pause
                </>
              ) : (
                <>
                  <Play className='mr-2 size-4' />
                  Play
                </>
              )}
            </Button>
            <Button
              onClick={onReset}
              variant='outline'
              size='sm'
              className='flex-1'
              disabled={totalSteps === 0}
            >
              <RotateCcw className='mr-2 size-4' />
              Reset
            </Button>
          </div>

          <div className='space-y-2'>
            <div className='flex items-center justify-between text-xs text-muted-foreground'>
              <span>Step {totalSteps === 0 ? 0 : currentStep + 1}</span>
              <span>{totalSteps}</span>
            </div>
            <Progress value={progress} />
          </div>

          <div className='space-y-3'>
            <div className='flex items-center justify-between'>
              <Label className='text-xs uppercase tracking-[0.2em] text-muted-foreground'>
                Timeline
              </Label>
              <Badge variant='outline'>
                {totalSteps === 0 ? 'Idle' : `${currentStep + 1}/${totalSteps}`}
              </Badge>
            </div>
            <Slider
              value={[currentStep]}
              min={0}
              max={Math.max(totalSteps - 1, 0)}
              step={1}
              disabled={totalSteps === 0}
              onValueChange={(value) => onStepChange(value[0] ?? 0)}
            />
          </div>
        </CardContent>
      </Card>

      <Card className='border-border/70 bg-card/90 shadow-lg'>
        <CardHeader className='border-b border-border/60 bg-muted/20'>
          <CardTitle>Execution Options</CardTitle>
          <CardDescription>
            Control animation speed and whether repeated calls use memoization.
          </CardDescription>
        </CardHeader>
        <CardContent className='space-y-5 pt-6'>
          <div className='space-y-3'>
            <div className='flex items-center justify-between'>
              <Label className='text-xs uppercase tracking-[0.2em] text-muted-foreground'>
                Animation Speed
              </Label>
              <Badge variant='secondary'>{executionSpeed.toFixed(1)}x</Badge>
            </div>
            <Slider
              value={[executionSpeed]}
              min={0.5}
              max={6}
              step={0.5}
              onValueChange={(value) => onSpeedChange(value[0] ?? 1)}
            />
          </div>

          <div className='flex items-start gap-3 rounded-lg border border-border/60 bg-muted/30 p-3'>
            <Checkbox
              id='memoization'
              checked={enableMemoization}
              onCheckedChange={(checked) => onMemoizationToggle(checked === true)}
              className='mt-0.5'
            />
            <div className='space-y-1'>
              <Label htmlFor='memoization' className='text-sm font-medium'>
                Enable Memoization
              </Label>
              <p className='text-xs text-muted-foreground'>
                Cached results are highlighted so duplicate recursive calls are easy to spot.
              </p>
            </div>
          </div>
        </CardContent>
      </Card>

      {totalSteps > 0 && (
        <Card className='border-border/70 bg-card/90 shadow-lg'>
          <CardHeader className='border-b border-border/60 bg-muted/20'>
            <CardTitle>Execution Stats</CardTitle>
            <CardDescription>
              Summary for the current recursion run.
            </CardDescription>
          </CardHeader>
          <CardContent className='space-y-4 pt-6'>
            <div className='grid grid-cols-2 gap-3 text-sm'>
              <div className='rounded-lg border border-border/60 bg-muted/25 p-3'>
                <div className='text-xs uppercase tracking-[0.18em] text-muted-foreground'>Total Calls</div>
                <div className='mt-2 text-2xl font-semibold'>{totalCalls}</div>
              </div>
              <div className='rounded-lg border border-border/60 bg-muted/25 p-3'>
                <div className='text-xs uppercase tracking-[0.18em] text-muted-foreground'>Memo Hits</div>
                <div className='mt-2 text-2xl font-semibold'>{memoHits}</div>
              </div>
              <div className='rounded-lg border border-border/60 bg-muted/25 p-3'>
                <div className='text-xs uppercase tracking-[0.18em] text-muted-foreground'>Tree Depth</div>
                <div className='mt-2 text-2xl font-semibold'>{maxDepth}</div>
              </div>
              <div className='rounded-lg border border-border/60 bg-muted/25 p-3'>
                <div className='text-xs uppercase tracking-[0.18em] text-muted-foreground'>Exec Time</div>
                <div className='mt-2 text-2xl font-semibold'>{executionTime.toFixed(2)}ms</div>
              </div>
            </div>

            {result !== null && result !== undefined && (
              <div className='rounded-lg border border-border/60 bg-muted/25 p-3'>
                <div className='mb-2 text-xs uppercase tracking-[0.18em] text-muted-foreground'>Result</div>
                <code className='block break-words font-mono text-sm text-foreground'>
                  {formatNodeValue(result)}
                </code>
              </div>
            )}
          </CardContent>
        </Card>
      )}
    </div>
  );
}
