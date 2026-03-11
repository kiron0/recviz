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
import { Separator } from '@/components/ui/separator';
import { formatNodeValue, getNodeTone } from '@/lib/recursion-visualizer';
import type { RecursionNode } from '@/lib/tree-builder';

interface NodeDetailsPanelProps {
  node: RecursionNode;
}

export function NodeDetailsPanel({ node }: NodeDetailsPanelProps) {
  const tone = getNodeTone(node);

  return (
    <Card className='border-border/70 bg-card/90 shadow-lg'>
      <CardHeader className='border-b border-border/60 bg-muted/20'>
        <CardTitle>Node Details</CardTitle>
        <CardDescription>
          Inspect the selected function call in the recursion graph.
        </CardDescription>
      </CardHeader>
      <CardContent className='space-y-4 pt-6'>
        <div className='flex flex-wrap gap-2'>
          <Badge variant='outline'>{node.functionName}</Badge>
          <Badge
            variant='outline'
            className={
              tone === 'memoized'
                ? 'border-emerald-400/40 bg-emerald-500/15 text-emerald-200'
                : tone === 'base'
                  ? 'border-violet-400/40 bg-violet-500/15 text-violet-200'
                  : 'border-sky-400/40 bg-sky-500/15 text-sky-200'
            }
          >
            {tone === 'memoized' ? 'Memoized' : tone === 'base' ? 'Base case' : 'Recursive call'}
          </Badge>
        </div>

        <div>
          <div className='mb-2 text-xs uppercase tracking-[0.18em] text-muted-foreground'>Arguments</div>
          <code className='block rounded-lg border border-border/60 bg-muted/30 p-3 font-mono text-sm wrap-break-word'>
            {formatNodeValue(node.arguments)}
          </code>
        </div>

        <div>
          <div className='mb-2 text-xs uppercase tracking-[0.18em] text-muted-foreground'>Return Value</div>
          <code className='block rounded-lg border border-border/60 bg-muted/30 p-3 font-mono text-sm wrap-break-word'>
            {node.returnValue !== null && node.returnValue !== undefined
              ? formatNodeValue(node.returnValue)
              : 'pending'}
          </code>
        </div>

        <Separator />

        <div className='grid grid-cols-2 gap-3 text-sm'>
          <div className='rounded-lg border border-border/60 bg-muted/25 p-3'>
            <div className='text-xs uppercase tracking-[0.18em] text-muted-foreground'>Depth</div>
            <div className='mt-2 text-xl font-semibold'>{node.depth}</div>
          </div>
          <div className='rounded-lg border border-border/60 bg-muted/25 p-3'>
            <div className='text-xs uppercase tracking-[0.18em] text-muted-foreground'>Execution #</div>
            <div className='mt-2 text-xl font-semibold'>{node.executionOrder + 1}</div>
          </div>
          <div className='rounded-lg border border-border/60 bg-muted/25 p-3'>
            <div className='text-xs uppercase tracking-[0.18em] text-muted-foreground'>Child Calls</div>
            <div className='mt-2 text-xl font-semibold'>{node.children.length}</div>
          </div>
          <div className='rounded-lg border border-border/60 bg-muted/25 p-3'>
            <div className='text-xs uppercase tracking-[0.18em] text-muted-foreground'>Status</div>
            <div className='mt-2 text-xl font-semibold capitalize'>{node.status}</div>
          </div>
        </div>
      </CardContent>
    </Card>
  );
}
