'use client';

import React, { useEffect, useState } from 'react';
import { LocateFixed, ZoomIn, ZoomOut } from 'lucide-react';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { cn } from '@/lib/utils';
import {
  buildViewerGraph,
  getNodeTone,
  summarizeNodeValue,
} from '@/lib/recursion-visualizer';
import type { ExecutionTrace, RecursionNode } from '@/lib/tree-builder';

interface VisualizationCanvasProps {
  trace: ExecutionTrace;
  currentStep: number;
  onNodeClick: (node: RecursionNode) => void;
}

const CARD_WIDTH = 188;
const CARD_HEIGHT = 112;
const NODE_RADIUS = 32;

export function VisualizationCanvas({
  trace,
  currentStep,
  onNodeClick
}: VisualizationCanvasProps) {
  const [scale, setScale] = useState(1);

  const graph = buildViewerGraph(trace);

  useEffect(() => {
    setScale(1);
  }, [trace]);

  if (!graph) return null;

  const maxTime = Math.max(graph.maxTime, 0);
  const visibleNodeIds = new Set(
    Object.values(graph.nodes)
      .filter((node) => node.times.some((time) => time <= currentStep))
      .map((node) => node.id)
  );

  const currentLog = graph.logs[currentStep] || graph.logs[graph.logs.length - 1] || 'Ready';

  return (
    <div
      className='relative h-full overflow-auto bg-[radial-gradient(circle_at_top,_rgba(56,189,248,0.08),_transparent_30%),linear-gradient(to_bottom,_rgba(15,23,42,0.35),_rgba(15,23,42,0.05))]'
      onWheel={(event) => {
        event.preventDefault();
        const multiplier = event.deltaY > 0 ? 0.92 : 1.08;
        setScale((previous) =>
          Math.min(1.8, Math.max(0.7, Number((previous * multiplier).toFixed(2))))
        );
      }}
    >
      <div className='sticky top-0 z-20 border-b border-border/60 bg-background/80 px-4 py-3 backdrop-blur'>
        <div className='flex flex-wrap items-center justify-between gap-3'>
          <div className='flex flex-wrap gap-2'>
            <Badge variant='outline'>Step {currentStep + 1} / {maxTime + 1}</Badge>
            <Badge variant='outline'>Nodes {visibleNodeIds.size}</Badge>
            <Badge variant='outline'>Zoom {Math.round(scale * 100)}%</Badge>
          </div>
          <div className='flex items-center gap-2'>
            <Button
              type='button'
              variant='outline'
              size='icon'
              onClick={() => setScale((value) => Math.max(0.7, value - 0.1))}
            >
              <ZoomOut className='size-4' />
            </Button>
            <Button type='button' variant='outline' size='icon' onClick={() => setScale(1)}>
              <LocateFixed className='size-4' />
            </Button>
            <Button
              type='button'
              variant='outline'
              size='icon'
              onClick={() => setScale((value) => Math.min(1.8, value + 0.1))}
            >
              <ZoomIn className='size-4' />
            </Button>
          </div>
        </div>
        <div className='mt-3 rounded-xl border border-primary/20 bg-primary/8 px-4 py-3 font-mono text-xs text-primary'>
          {currentLog}
        </div>
      </div>

      <div
        className='relative min-h-full min-w-full p-6'
        style={{
          width: Math.max(graph.bottomRight[0] * scale + 160, 840),
          height: Math.max(graph.bottomRight[1] * scale + 160, 560),
        }}
      >
        <div
          className='relative'
          style={{
            width: graph.bottomRight[0],
            height: graph.bottomRight[1],
            transform: `scale(${scale})`,
            transformOrigin: 'top left',
          }}
        >
          <svg
            className='pointer-events-none absolute inset-0'
            width={graph.bottomRight[0]}
            height={graph.bottomRight[1]}
            viewBox={`0 0 ${graph.bottomRight[0]} ${graph.bottomRight[1]}`}
            fill='none'
          >
            <defs>
              <marker
                id='graph-arrow'
                markerWidth='8'
                markerHeight='8'
                refX='7'
                refY='4'
                orient='auto'
                markerUnits='strokeWidth'
              >
                <path d='M 0 0 L 8 4 L 0 8 z' fill='currentColor' />
              </marker>
            </defs>

            {graph.edges.map((edge) => {
              if (currentStep < edge.timeRange[0] || currentStep > edge.timeRange[1]) return null;

              const from = graph.nodes[edge.fromId];
              const to = graph.nodes[edge.toId];
              if (!from || !to) return null;

              const isCurrent = currentStep === edge.timeRange[0];
              const startX = from.coord[0];
              const startY = from.coord[1] + (edge.kind === 'call' ? NODE_RADIUS : -NODE_RADIUS / 2);
              const endX = to.coord[0];
              const endY = to.coord[1] - (edge.kind === 'call' ? NODE_RADIUS : CARD_HEIGHT / 2 - 8);
              const midY = (startY + endY) / 2;

              return (
                <g
                  key={edge.id}
                  className={cn(
                    edge.kind === 'return' ? 'text-amber-300/90' : 'text-slate-400/70',
                    isCurrent && edge.kind === 'call' && 'text-primary'
                  )}
                >
                  <path
                    d={`M ${startX} ${startY} C ${startX} ${midY}, ${endX} ${midY}, ${endX} ${endY}`}
                    stroke='currentColor'
                    strokeWidth={isCurrent ? 4 : edge.kind === 'return' ? 3 : 2.5}
                    strokeLinecap='round'
                    fill='none'
                    markerEnd='url(#graph-arrow)'
                  />
                  {edge.label && (
                    <text
                      x={(startX + endX) / 2}
                      y={midY - 8}
                      textAnchor='middle'
                      className='fill-current text-[12px] font-semibold'
                    >
                      {edge.label}
                    </text>
                  )}
                </g>
              );
            })}
          </svg>

          {trace.nodes.map((node) => {
            const graphNode = graph.nodes[node.id];
            if (!graphNode || !visibleNodeIds.has(node.id)) return null;

            const tone = getNodeTone(node);
            const isCurrent = graphNode.times.includes(currentStep);
            const argsLabel = graphNode.argsLabel;
            const returnLabel =
              node.returnValue !== null && node.returnValue !== undefined
                ? summarizeNodeValue(node.returnValue, 24)
                : 'pending';

            return (
              <button
                key={node.id}
                type='button'
                onClick={() => onNodeClick(node)}
                className={cn(
                  'absolute rounded-2xl border p-4 text-left transition-all duration-200',
                  'bg-slate-950/88 shadow-[0_20px_35px_rgba(2,6,23,0.35)] backdrop-blur',
                  tone === 'memoized' && 'border-emerald-400/40 bg-emerald-500/12 text-emerald-50',
                  tone === 'base' && 'border-violet-400/40 bg-violet-500/12 text-violet-50',
                  tone === 'recursive' && 'border-sky-400/35 bg-sky-500/10 text-slate-50',
                  isCurrent
                    ? 'z-10 -translate-y-1 ring-2 ring-primary/75 shadow-[0_0_0_1px_rgba(56,189,248,0.35),0_20px_45px_rgba(14,165,233,0.25)]'
                    : 'hover:-translate-y-1 hover:border-primary/60'
                )}
                style={{
                  left: graphNode.coord[0] - CARD_WIDTH / 2,
                  top: graphNode.coord[1] - CARD_HEIGHT / 2,
                  width: CARD_WIDTH,
                  minHeight: CARD_HEIGHT,
                }}
              >
                <div className='flex items-start justify-between gap-3'>
                  <div>
                    <div className='text-sm font-semibold'>{node.functionName}</div>
                    <div className='mt-1 font-mono text-xs text-slate-300'>{argsLabel}</div>
                  </div>
                  <span className='rounded-full border border-white/10 bg-white/5 px-2 py-1 text-[10px] font-medium uppercase tracking-[0.18em] text-slate-300'>
                    #{node.executionOrder + 1}
                  </span>
                </div>

                <div className='mt-4 grid grid-cols-2 gap-2 text-[11px] text-slate-300'>
                  <div className='rounded-lg border border-white/8 bg-black/10 px-2 py-1.5'>
                    <div className='uppercase tracking-[0.18em] text-slate-400'>Depth</div>
                    <div className='mt-1 text-sm font-semibold text-slate-50'>{node.depth}</div>
                  </div>
                  <div className='rounded-lg border border-white/8 bg-black/10 px-2 py-1.5'>
                    <div className='uppercase tracking-[0.18em] text-slate-400'>Return</div>
                    <div className='mt-1 truncate text-sm font-semibold text-slate-50'>{returnLabel}</div>
                  </div>
                </div>
              </button>
            );
          })}
        </div>
      </div>
    </div>
  );
}
