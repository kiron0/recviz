'use client';

import React, { useState } from 'react';
import { Card } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { X } from 'lucide-react';

interface HelpProps {
  onClose: () => void;
}

export function Help({ onClose }: HelpProps) {
  return (
    <div className='fixed inset-0 bg-black/50 flex items-center justify-center z-50 p-4'>
      <Card className='w-full max-w-2xl max-h-96 overflow-y-auto'>
        <div className='p-6'>
          <div className='flex justify-between items-center mb-4'>
            <h2 className='text-2xl font-bold'>How to Use</h2>
            <Button
              onClick={onClose}
              variant='ghost'
              size='sm'
              className='p-0 w-8 h-8'
            >
              <X className='w-4 h-4' />
            </Button>
          </div>

          <div className='space-y-4 text-sm'>
            <section>
              <h3 className='font-semibold text-base mb-2'>Getting Started</h3>
              <p className='text-muted-foreground'>
                Select a recursive algorithm from the template dropdown or write your own code. Set the
                parameters and click Execute to visualize the recursion tree.
              </p>
            </section>

            <section>
              <h3 className='font-semibold text-base mb-2'>Understanding the Visualization</h3>
              <ul className='list-disc list-inside space-y-2 text-muted-foreground'>
                <li>
                  <strong className='text-foreground'>Blue nodes</strong> represent regular recursive calls
                </li>
                <li>
                  <strong className='text-foreground'>Purple nodes</strong> represent base cases (recursion
                  terminators)
                </li>
                <li>
                  <strong className='text-foreground'>Green nodes</strong> represent memoized values (cached
                  results)
                </li>
              </ul>
            </section>

            <section>
              <h3 className='font-semibold text-base mb-2'>Playback Controls</h3>
              <ul className='list-disc list-inside space-y-2 text-muted-foreground'>
                <li>
                  <strong className='text-foreground'>Play/Pause</strong> - Animate through execution steps
                </li>
                <li>
                  <strong className='text-foreground'>Reset</strong> - Return to the first step
                </li>
                <li>
                  <strong className='text-foreground'>Speed Control</strong> - Adjust animation speed (0.5x to 10x)
                </li>
                <li>
                  <strong className='text-foreground'>Step Slider</strong> - Jump to any execution step
                </li>
              </ul>
            </section>

            <section>
              <h3 className='font-semibold text-base mb-2'>Canvas Interactions</h3>
              <ul className='list-disc list-inside space-y-2 text-muted-foreground'>
                <li>
                  <strong className='text-foreground'>Scroll</strong> - Zoom in and out
                </li>
                <li>
                  <strong className='text-foreground'>Middle/Right Click + Drag</strong> - Pan the view
                </li>
                <li>
                  <strong className='text-foreground'>Click Node</strong> - View detailed node information
                </li>
              </ul>
            </section>

            <section>
              <h3 className='font-semibold text-base mb-2'>Memoization</h3>
              <p className='text-muted-foreground'>
                Enable memoization to cache function results and avoid redundant calculations. You'll see
                performance comparison in the statistics panel showing the reduction in recursive calls.
              </p>
            </section>

            <section>
              <h3 className='font-semibold text-base mb-2'>Writing Custom Code</h3>
              <p className='text-muted-foreground'>
                Write JavaScript recursive functions. The visualizer will automatically trace all function calls,
                including nested recursions. Make sure your function handles base cases to prevent infinite
                recursion.
              </p>
            </section>
          </div>
        </div>
      </Card>
    </div>
  );
}
