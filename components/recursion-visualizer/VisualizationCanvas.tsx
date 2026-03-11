'use client';

import React, { useEffect, useRef, useState } from 'react';
import {
  ChevronLeft,
  ChevronRight,
  ChevronsLeft,
  ChevronsRight,
} from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Slider } from '@/components/ui/slider';
import { cn } from '@/lib/utils';
import {
  buildViewerGraph,
  formatNodeValue,
  getNodeTone,
  summarizeNodeValue,
} from '@/lib/recursion-visualizer';
import type { ExecutionTrace, RecursionNode } from '@/lib/tree-builder';

interface VisualizationCanvasProps {
  trace: ExecutionTrace;
  currentStep: number;
  onNodeClick: (node: RecursionNode) => void;
  onStepChange: (step: number) => void;
}

const NODE_DIAMETER = 86;
const NODE_RADIUS = NODE_DIAMETER / 2;
const VIEWPORT_PADDING = 32;

export function VisualizationCanvas({
  trace,
  currentStep,
  onNodeClick,
  onStepChange,
}: VisualizationCanvasProps) {
  const viewportRef = useRef<HTMLDivElement | null>(null);
  const [viewportSize, setViewportSize] = useState({ width: 0, height: 0 });

  const graph = buildViewerGraph(trace);

  useEffect(() => {
    const element = viewportRef.current;
    if (!element) return;

    const updateSize = () => {
      setViewportSize({
        width: element.clientWidth,
        height: element.clientHeight,
      });
    };

    updateSize();

    const observer = new ResizeObserver(() => updateSize());
    observer.observe(element);

    return () => {
      observer.disconnect();
    };
  }, []);

  if (!graph) return null;

  const maxTime = Math.max(graph.maxTime, 0);
  const visibleNodeIds = new Set(
    Object.values(graph.nodes)
      .filter((node) => node.times.some((time) => time <= currentStep))
      .map((node) => node.id)
  );
  const currentLog = graph.logs[currentStep] || graph.logs[graph.logs.length - 1] || 'Ready';
  const rootNode = trace.nodes.find((node) => node.depth === 0) ?? null;
  const rootArgs = rootNode ? graph.nodes[rootNode.id]?.argsLabel ?? '' : '';
  const rootCallLabel = rootNode ? `${rootNode.functionName}(${rootArgs})` : 'Recursion tree';
  const rootReturnStep = rootNode
    ? trace.executionSequence.findIndex((event) => event === `return-${rootNode.id}`)
    : -1;
  const headline =
    rootNode && rootReturnStep !== -1 && currentStep >= rootReturnStep
      ? `${rootCallLabel} returns ${formatNodeValue(rootNode.returnValue)}`
      : `${rootCallLabel} is running`;
  const progress = maxTime === 0 ? 100 : ((currentStep + 1) / (maxTime + 1)) * 100;
  const fitWidth = Math.max(viewportSize.width - VIEWPORT_PADDING * 2, 0);
  const fitHeight = Math.max(viewportSize.height - VIEWPORT_PADDING * 2, 0);
  const scale =
    fitWidth > 0 && fitHeight > 0
      ? Math.min(fitWidth / graph.bottomRight[0], fitHeight / graph.bottomRight[1], 1)
      : 1;
  const scaledWidth = graph.bottomRight[0] * scale;
  const scaledHeight = graph.bottomRight[1] * scale;

  return (
    <div className='relative flex h-full flex-col overflow-hidden bg-[radial-gradient(circle_at_top,rgba(59,130,246,0.18),transparent_22%),linear-gradient(180deg,#14181f_0%,#0b0e13_100%)] text-white'>
      <div className='border-b border-white/10 bg-black/15 px-5 py-4 backdrop-blur'>
        <div className='flex items-center gap-2'>
          <Button
            type='button'
            variant='ghost'
            size='icon'
            className='size-8 text-white hover:bg-white/10 hover:text-white'
            onClick={() => onStepChange(0)}
            disabled={currentStep <= 0}
            aria-label='Go to first step'
          >
            <ChevronsLeft className='size-4' />
          </Button>
          <Button
            type='button'
            variant='ghost'
            size='icon'
            className='size-8 text-white hover:bg-white/10 hover:text-white'
            onClick={() => onStepChange(Math.max(0, currentStep - 1))}
            disabled={currentStep <= 0}
            aria-label='Go to previous step'
          >
            <ChevronLeft className='size-4' />
          </Button>
          <div className='flex-1 px-1'>
            <Slider
              value={[currentStep]}
              min={0}
              max={maxTime}
              step={1}
              onValueChange={(value) => onStepChange(value[0] ?? 0)}
              className='recviz-stepper'
            />
          </div>
          <Button
            type='button'
            variant='ghost'
            size='icon'
            className='size-8 text-white hover:bg-white/10 hover:text-white'
            onClick={() => onStepChange(Math.min(maxTime, currentStep + 1))}
            disabled={currentStep >= maxTime}
            aria-label='Go to next step'
          >
            <ChevronRight className='size-4' />
          </Button>
          <Button
            type='button'
            variant='ghost'
            size='icon'
            className='size-8 text-white hover:bg-white/10 hover:text-white'
            onClick={() => onStepChange(maxTime)}
            disabled={currentStep >= maxTime}
            aria-label='Go to last step'
          >
            <ChevronsRight className='size-4' />
          </Button>
        </div>

        <div className='mt-4 space-y-2 text-center'>
          <div className='font-mono font-semibold text-white'>{headline}</div>
          <div className='text-xs text-white/60'>
            {currentLog} • step {currentStep + 1} of {maxTime + 1} • {visibleNodeIds.size} nodes • {Math.round(progress)}%
          </div>
        </div>
      </div>

      <div ref={viewportRef} className='relative flex-1 overflow-hidden'>
        <div className='flex h-full w-full items-center justify-center p-8'>
          <div
            className='relative'
            style={{
              width: scaledWidth,
              height: scaledHeight,
            }}
          >
            <div
              className='absolute left-1/2 top-1/2'
              style={{
                width: graph.bottomRight[0],
                height: graph.bottomRight[1],
                transform: `translate(-50%, -50%) scale(${scale})`,
                transformOrigin: 'center',
              }}
            >
              <svg
                className='pointer-events-none absolute inset-0 overflow-visible'
                width={graph.bottomRight[0]}
                height={graph.bottomRight[1]}
                viewBox={`0 0 ${graph.bottomRight[0]} ${graph.bottomRight[1]}`}
                fill='none'
              >
                <defs>
                  <marker
                    id='tree-arrow'
                    markerWidth='12'
                    markerHeight='12'
                    refX='10'
                    refY='6'
                    orient='auto'
                    markerUnits='strokeWidth'
                  >
                    <path d='M 0 0 L 12 6 L 0 12 z' fill='currentColor' />
                  </marker>
                </defs>

                {graph.edges.map((edge) => {
                  if (currentStep < edge.callStep) return null;

                  const child = graph.nodes[edge.fromId];
                  const parent = graph.nodes[edge.toId];
                  if (
                    !child ||
                    !parent ||
                    !visibleNodeIds.has(edge.fromId) ||
                    !visibleNodeIds.has(edge.toId)
                  ) {
                    return null;
                  }

                  const resolved = edge.returnStep !== -1 && currentStep >= edge.returnStep;
                  const isCurrentCall = currentStep === edge.callStep;
                  const isCurrentReturn = currentStep === edge.returnStep;
                  const callGeometry = getEdgeGeometry(parent.coord, child.coord);
                  const returnGeometry = getEdgeGeometry(child.coord, parent.coord);

                  return (
                    <React.Fragment key={edge.id}>
                      {!resolved && (
                        <g className={cn('text-white/45', isCurrentCall && 'text-sky-300')}>
                          <path
                            d={`M ${callGeometry.startX} ${callGeometry.startY} L ${callGeometry.endX} ${callGeometry.endY}`}
                            stroke='currentColor'
                            strokeWidth={isCurrentCall ? 4 : 3}
                            strokeLinecap='round'
                            fill='none'
                            markerEnd='url(#tree-arrow)'
                          />
                        </g>
                      )}

                      {resolved && (
                        <g className={cn('text-white/90', isCurrentReturn && 'text-sky-300')}>
                          <path
                            d={`M ${returnGeometry.startX} ${returnGeometry.startY} L ${returnGeometry.endX} ${returnGeometry.endY}`}
                            stroke='currentColor'
                            strokeWidth={isCurrentReturn ? 4 : 3}
                            strokeLinecap='round'
                            fill='none'
                            markerEnd='url(#tree-arrow)'
                          />
                          {edge.label && (
                            <text
                              x={returnGeometry.labelX}
                              y={returnGeometry.labelY}
                              textAnchor='middle'
                              className='fill-current text-[22px] font-semibold'
                              paintOrder='stroke'
                              stroke='#0b0e13'
                              strokeWidth='6'
                            >
                              {edge.label}
                            </text>
                          )}
                        </g>
                      )}
                    </React.Fragment>
                  );
                })}
              </svg>

              {trace.nodes.map((node) => {
                const graphNode = graph.nodes[node.id];
                if (!graphNode || !visibleNodeIds.has(node.id)) return null;

                const tone = getNodeTone(node);
                const isCurrent = graphNode.times.includes(currentStep);
                const displayValue = getNodeDisplayValue(node);
                const displayLength = displayValue.length;

                return (
                  <button
                    key={node.id}
                    type='button'
                    onClick={() => onNodeClick(node)}
                    title={`${node.functionName}(${graphNode.argsLabel}) → ${
                      node.returnValue !== null && node.returnValue !== undefined
                        ? summarizeNodeValue(node.returnValue, 24)
                        : 'pending'
                    }`}
                    className={cn(
                      'absolute flex items-center justify-center rounded-full border-[5px] transition-all duration-200',
                      'bg-[#20242b] text-white shadow-[0_20px_32px_rgba(0,0,0,0.45)]',
                      tone === 'memoized' && 'border-emerald-300/90',
                      tone === 'base' && 'border-slate-100',
                      tone === 'recursive' && 'border-white/90',
                      isCurrent
                        ? 'z-10 scale-[1.04] bg-sky-500 ring-4 ring-sky-400/35 shadow-[0_0_0_1px_rgba(125,211,252,0.2),0_24px_36px_rgba(14,165,233,0.2)]'
                        : 'hover:scale-[1.03] hover:border-sky-200'
                    )}
                    style={{
                      left: graphNode.coord[0] - NODE_RADIUS,
                      top: graphNode.coord[1] - NODE_RADIUS,
                      width: NODE_DIAMETER,
                      height: NODE_DIAMETER,
                    }}
                  >
                    <span
                      className={cn(
                        'font-semibold leading-none tracking-tight',
                        displayLength <= 2 && 'text-5xl',
                        displayLength === 3 && 'text-4xl',
                        displayLength > 3 && 'text-2xl'
                      )}
                    >
                      {displayValue}
                    </span>
                  </button>
                );
              })}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

function getEdgeGeometry(from: [number, number], to: [number, number]) {
  const dx = to[0] - from[0];
  const dy = to[1] - from[1];
  const length = Math.max(Math.hypot(dx, dy), 1);
  const ux = dx / length;
  const uy = dy / length;

  const startX = from[0] + ux * NODE_RADIUS;
  const startY = from[1] + uy * NODE_RADIUS;
  const endX = to[0] - ux * NODE_RADIUS;
  const endY = to[1] - uy * NODE_RADIUS;
  const midX = (startX + endX) / 2;
  const midY = (startY + endY) / 2;

  return {
    startX,
    startY,
    endX,
    endY,
    labelX: midX - uy * 20,
    labelY: midY + ux * 20,
  };
}

function getNodeDisplayValue(node: RecursionNode) {
  if (node.arguments.length === 1) {
    return stripQuotes(summarizeNodeValue(node.arguments[0], 6));
  }

  if (node.arguments.length === 0) {
    return node.functionName.slice(0, 2).toUpperCase();
  }

  return `${node.arguments.length}`;
}

function stripQuotes(value: string) {
  return value.startsWith('"') && value.endsWith('"') ? value.slice(1, -1) : value;
}
