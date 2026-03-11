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
import {
  Tooltip,
  TooltipContent,
  TooltipProvider,
  TooltipTrigger,
} from '@/components/ui/tooltip';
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

const NODE_DIAMETER_MIN = 52;
const NODE_DIAMETER_MAX = 86;
const STEPPER_BUTTON_CLASS =
  'text-white hover:bg-white/10 hover:text-white disabled:opacity-100 disabled:text-white/35 disabled:hover:bg-transparent';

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
  const totalOperations = maxTime + 1;
  const isCompactViewport = viewportSize.width > 0 && viewportSize.width < 640;
  const responsiveNodeScale = clamp(
    Math.min(
      viewportSize.width > 0 ? viewportSize.width / 960 : 1,
      viewportSize.height > 0 ? viewportSize.height / 760 : 1
    ),
    0.6,
    1
  );
  const nodeDiameter = lerp(NODE_DIAMETER_MIN, NODE_DIAMETER_MAX, responsiveNodeScale);
  const nodeRadius = nodeDiameter / 2;
  const edgeLabelSize = lerp(14, 22, responsiveNodeScale);
  const nodeFontSize = getNodeFontSize(nodeDiameter);
  const nodeBorderWidth = Math.max(3, Math.round(nodeDiameter * 0.06));
  const nodeRingWidth = Math.max(2, Math.round(nodeDiameter * 0.045));
  const viewportPadding = isCompactViewport ? 12 : 32;
  const fitWidth = Math.max(viewportSize.width - viewportPadding * 2, 0);
  const fitHeight = Math.max(viewportSize.height - viewportPadding * 2, 0);
  const scale =
    fitWidth > 0 && fitHeight > 0
      ? Math.min(fitWidth / graph.bottomRight[0], fitHeight / graph.bottomRight[1], 1)
      : 1;
  const scaledWidth = graph.bottomRight[0] * scale;
  const scaledHeight = graph.bottomRight[1] * scale;

  return (
    <div className='relative flex h-full flex-col overflow-hidden bg-[radial-gradient(circle_at_top,rgba(59,130,246,0.18),transparent_22%),linear-gradient(180deg,#14181f_0%,#0b0e13_100%)] text-white'>
      <div className='border-b border-white/10 bg-black/15 px-3 py-3 backdrop-blur sm:px-5 sm:py-4'>
        <div className='space-y-2 sm:space-y-0'>
          <div className='flex items-center justify-between text-[11px] text-white/60 sm:hidden'>
            <span>Timeline</span>
            <span>
              {totalOperations} {totalOperations === 1 ? 'operation' : 'operations'} needed
            </span>
          </div>
          <div className='min-w-0 px-1 sm:hidden'>
            <Slider
              value={[currentStep]}
              min={0}
              max={maxTime}
              step={1}
              onValueChange={(value) => onStepChange(value[0] ?? 0)}
              className='recviz-stepper'
            />
          </div>
          <div className='grid grid-cols-4 gap-2 sm:hidden'>
            <Button
              type='button'
              variant='ghost'
              size='icon'
              className={`h-9 w-full ${STEPPER_BUTTON_CLASS}`}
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
              className={`h-9 w-full ${STEPPER_BUTTON_CLASS}`}
              onClick={() => onStepChange(Math.max(0, currentStep - 1))}
              disabled={currentStep <= 0}
              aria-label='Go to previous step'
            >
              <ChevronLeft className='size-4' />
            </Button>
            <Button
              type='button'
              variant='ghost'
              size='icon'
              className={`h-9 w-full ${STEPPER_BUTTON_CLASS}`}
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
              className={`h-9 w-full ${STEPPER_BUTTON_CLASS}`}
              onClick={() => onStepChange(maxTime)}
              disabled={currentStep >= maxTime}
              aria-label='Go to last step'
            >
              <ChevronsRight className='size-4' />
            </Button>
          </div>

          <div className='hidden items-center gap-2 sm:flex'>
            <Button
              type='button'
              variant='ghost'
              size='icon'
              className={`size-8 ${STEPPER_BUTTON_CLASS}`}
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
              className={`size-8 ${STEPPER_BUTTON_CLASS}`}
              onClick={() => onStepChange(Math.max(0, currentStep - 1))}
              disabled={currentStep <= 0}
              aria-label='Go to previous step'
            >
              <ChevronLeft className='size-4' />
            </Button>
            <div className='min-w-0 flex-1 px-1'>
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
              className={`size-8 ${STEPPER_BUTTON_CLASS}`}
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
              className={`size-8 ${STEPPER_BUTTON_CLASS}`}
              onClick={() => onStepChange(maxTime)}
              disabled={currentStep >= maxTime}
              aria-label='Go to last step'
            >
              <ChevronsRight className='size-4' />
            </Button>
          </div>
        </div>

        <div className='mt-4 space-y-2 text-center'>
          <div className='wrap-break-word font-mono text-sm font-semibold text-white sm:text-base'>
            {headline}
          </div>
          <div className='text-[11px] text-white/60 sm:text-xs'>
            {currentLog} | {totalOperations} {totalOperations === 1 ? 'operation' : 'operations'} needed
          </div>
        </div>
      </div>

      <div ref={viewportRef} className='relative flex-1 overflow-auto sm:overflow-hidden'>
        <div
          className='flex min-h-full min-w-full items-start justify-start p-3 sm:items-center sm:justify-center sm:p-8'
          style={{
            minHeight: viewportSize.height || undefined,
            minWidth: viewportSize.width || undefined,
          }}
        >
          <div
            className='relative mx-auto'
            style={{
              width: scaledWidth,
              height: scaledHeight,
            }}
          >
            <div
              className={cn('absolute left-1/2', isCompactViewport ? 'top-0' : 'top-1/2')}
              style={{
                width: graph.bottomRight[0],
                height: graph.bottomRight[1],
                transform: isCompactViewport
                  ? `translateX(-50%) scale(${scale})`
                  : `translate(-50%, -50%) scale(${scale})`,
                transformOrigin: isCompactViewport ? 'top center' : 'center',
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
                    markerWidth='10'
                    markerHeight='10'
                    refX='8'
                    refY='5'
                    orient='auto'
                    markerUnits='strokeWidth'
                  >
                    <path d='M 0 0 L 10 5 L 0 10 z' fill='currentColor' />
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
                  const callGeometry = getEdgeGeometry(parent.coord, child.coord, nodeRadius);
                  const returnGeometry = getEdgeGeometry(child.coord, parent.coord, nodeRadius);

                  return (
                    <React.Fragment key={edge.id}>
                      {!resolved && (
                        <g className={cn('text-white/45', isCurrentCall && 'text-sky-300')}>
                          <path
                            d={`M ${callGeometry.startX} ${callGeometry.startY} L ${callGeometry.endX} ${callGeometry.endY}`}
                            stroke='currentColor'
                            strokeWidth={isCurrentCall ? 3.5 : 2.5}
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
                            strokeWidth={isCurrentReturn ? 3.5 : 2.5}
                            strokeLinecap='round'
                            fill='none'
                            markerEnd='url(#tree-arrow)'
                          />
                          {edge.label && (
                            <text
                              x={returnGeometry.labelX}
                              y={returnGeometry.labelY}
                              textAnchor='middle'
                              className='fill-current font-semibold'
                              paintOrder='stroke'
                              stroke='#0b0e13'
                              strokeWidth='6'
                              style={{ fontSize: `${edgeLabelSize}px` }}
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

              <TooltipProvider>
                {trace.nodes.map((node) => {
                  const graphNode = graph.nodes[node.id];
                  if (!graphNode || !visibleNodeIds.has(node.id)) return null;

                  const tone = getNodeTone(node);
                  const isCurrent = graphNode.times.includes(currentStep);
                  const displayValue = getNodeDisplayValue(node);
                  const displayLength = displayValue.length;
                  const tooltipText = `${node.functionName}(${graphNode.argsLabel}) -> ${
                    node.returnValue !== null && node.returnValue !== undefined
                      ? summarizeNodeValue(node.returnValue, 24)
                      : 'pending'
                  }`;

                  return (
                    <Tooltip key={node.id}>
                      <TooltipTrigger asChild>
                        <button
                          type='button'
                          onClick={() => onNodeClick(node)}
                          className={cn(
                            'absolute flex items-center justify-center rounded-full transition-all duration-200',
                            'bg-[#20242b] text-white',
                            tone === 'memoized' && 'border-emerald-300/90',
                            tone === 'base' && 'border-slate-100',
                            tone === 'recursive' && 'border-white/90',
                            isCurrent
                              ? 'z-10 scale-[1.04] bg-sky-500'
                              : 'hover:scale-[1.03] hover:border-sky-200'
                          )}
                          style={{
                            left: graphNode.coord[0] - nodeRadius,
                            top: graphNode.coord[1] - nodeRadius,
                            width: nodeDiameter,
                            height: nodeDiameter,
                            borderWidth: nodeBorderWidth,
                            boxShadow: isCurrent
                              ? `0 0 0 1px rgba(125, 211, 252, 0.2), 0 0 0 ${nodeRingWidth}px rgba(56, 189, 248, 0.35), 0 24px 36px rgba(14, 165, 233, 0.2)`
                              : '0 20px 32px rgba(0, 0, 0, 0.45)',
                          }}
                        >
                          <span
                            className='font-semibold leading-none tracking-tight'
                            style={{
                              fontSize:
                                displayLength <= 2
                                  ? `${nodeFontSize.large}px`
                                  : displayLength === 3
                                    ? `${nodeFontSize.medium}px`
                                    : `${nodeFontSize.small}px`,
                            }}
                          >
                            {displayValue}
                          </span>
                        </button>
                      </TooltipTrigger>
                      <TooltipContent side='top' sideOffset={8}>
                        {tooltipText}
                      </TooltipContent>
                    </Tooltip>
                  );
                })}
              </TooltipProvider>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

function getEdgeGeometry(from: [number, number], to: [number, number], nodeRadius: number) {
  const dx = to[0] - from[0];
  const dy = to[1] - from[1];
  const length = Math.max(Math.hypot(dx, dy), 1);
  const ux = dx / length;
  const uy = dy / length;

  const startX = from[0] + ux * nodeRadius;
  const startY = from[1] + uy * nodeRadius;
  const endX = to[0] - ux * nodeRadius;
  const endY = to[1] - uy * nodeRadius;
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

function clamp(value: number, min: number, max: number) {
  return Math.min(Math.max(value, min), max);
}

function lerp(min: number, max: number, amount: number) {
  return min + (max - min) * amount;
}

function getNodeFontSize(nodeDiameter: number) {
  return {
    large: Math.round(nodeDiameter * 0.56),
    medium: Math.round(nodeDiameter * 0.44),
    small: Math.round(nodeDiameter * 0.3),
  };
}
