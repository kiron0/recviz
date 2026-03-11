'use client';

import React, { useEffect, useRef, useState } from 'react';
import {
  ChevronLeft,
  ChevronRight,
  ChevronsLeft,
  ChevronsRight,
} from 'lucide-react';
import { useTheme } from 'next-themes';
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

export function VisualizationCanvas({
  trace,
  currentStep,
  onNodeClick,
  onStepChange,
}: VisualizationCanvasProps) {
  const { resolvedTheme } = useTheme();
  const viewportRef = useRef<HTMLDivElement | null>(null);
  const activePointersRef = useRef(new Map<number, { x: number; y: number }>());
  const dragRef = useRef<{
    pointerId: number;
    startX: number;
    startY: number;
    panStartX: number;
    panStartY: number;
  } | null>(null);
  const pinchRef = useRef<{
    distance: number;
    zoom: number;
    midX: number;
    midY: number;
    panStartX: number;
    panStartY: number;
  } | null>(null);
  const [viewportSize, setViewportSize] = useState({ width: 0, height: 0 });
  const [zoom, setZoom] = useState(1);
  const [pan, setPan] = useState({ x: 0, y: 0 });
  const [isDragging, setIsDragging] = useState(false);
  const [mounted, setMounted] = useState(false);
  const isCompactViewport = viewportSize.width > 0 && viewportSize.width < 640;

  const graph = buildViewerGraph(trace);

  useEffect(() => {
    setMounted(true);
  }, []);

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

  useEffect(() => {
    setZoom(1);
    setPan({ x: 0, y: 0 });
    setIsDragging(false);
    activePointersRef.current.clear();
    dragRef.current = null;
    pinchRef.current = null;
  }, [trace, isCompactViewport]);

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
  const totalOperations = maxTime + 1;
  const isDark = !mounted || resolvedTheme === 'dark';
  const theme = isDark
    ? {
        stageBackground:
          'radial-gradient(circle at top,rgba(59,130,246,0.18),transparent 22%),linear-gradient(180deg,#14181f 0%,#0b0e13 100%)',
        headerBackground: 'rgba(0,0,0,0.15)',
        border: 'rgba(255,255,255,0.1)',
        primaryText: '#ffffff',
        secondaryText: 'rgba(255,255,255,0.6)',
        mutedText: 'rgba(255,255,255,0.35)',
        callEdge: 'rgba(255,255,255,0.45)',
        returnEdge: 'rgba(255,255,255,0.9)',
        activeEdge: '#7dd3fc',
        nodeBackground: '#20242b',
        currentNodeBackground: '#0ea5e9',
        memoizedBorder: 'rgba(110,231,183,0.9)',
        baseBorder: 'rgba(248,250,252,0.95)',
        recursiveBorder: 'rgba(255,255,255,0.9)',
        hoverBorder: '#bae6fd',
        nodeShadow: '0 20px 32px rgba(0, 0, 0, 0.45)',
        activeNodeShadow:
          '0 0 0 1px rgba(125, 211, 252, 0.2), 0 0 0 VAR_RING rgba(56, 189, 248, 0.35), 0 24px 36px rgba(14, 165, 233, 0.2)',
        labelStroke: '#0b0e13',
        buttonClass:
          'text-white hover:bg-white/10 hover:text-white disabled:opacity-100 disabled:text-white/35 disabled:hover:bg-transparent',
      }
    : {
        stageBackground:
          'radial-gradient(circle at top,rgba(14,165,233,0.14),transparent 24%),linear-gradient(180deg,#f8fbff 0%,#e7efff 100%)',
        headerBackground: 'rgba(255,255,255,0.6)',
        border: 'rgba(15,23,42,0.12)',
        primaryText: '#0f172a',
        secondaryText: 'rgba(15,23,42,0.72)',
        mutedText: 'rgba(15,23,42,0.5)',
        callEdge: 'rgba(71,85,105,0.45)',
        returnEdge: 'rgba(15,23,42,0.85)',
        activeEdge: '#0284c7',
        nodeBackground: '#ffffff',
        currentNodeBackground: '#0ea5e9',
        memoizedBorder: 'rgba(5,150,105,0.9)',
        baseBorder: 'rgba(51,65,85,0.92)',
        recursiveBorder: 'rgba(71,85,105,0.9)',
        hoverBorder: '#0ea5e9',
        nodeShadow: '0 18px 28px rgba(15, 23, 42, 0.18)',
        activeNodeShadow:
          '0 0 0 1px rgba(14, 165, 233, 0.18), 0 0 0 VAR_RING rgba(56, 189, 248, 0.22), 0 20px 30px rgba(14, 165, 233, 0.16)',
        labelStroke: '#f8fafc',
        buttonClass:
          'text-slate-700 hover:bg-slate-900/8 hover:text-slate-900 disabled:opacity-100 disabled:text-slate-400 disabled:hover:bg-transparent',
      };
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
  const baseScale =
    fitWidth > 0 && fitHeight > 0
      ? Math.min(fitWidth / graph.bottomRight[0], fitHeight / graph.bottomRight[1], 1)
      : 1;
  const effectiveScale = baseScale * zoom;
  const scaledWidth = graph.bottomRight[0] * effectiveScale;
  const scaledHeight = graph.bottomRight[1] * effectiveScale;

  const handleWheel = (event: React.WheelEvent<HTMLDivElement>) => {
    event.preventDefault();
    const zoomDelta = event.deltaY < 0 ? 0.12 : -0.12;
    setZoom((currentZoom) => clamp(currentZoom + zoomDelta, 0.7, 2.75));
  };

  const handlePointerDown = (event: React.PointerEvent<HTMLDivElement>) => {
    const target = event.target as HTMLElement;
    if (target.closest('[data-node-button="true"]')) {
      return;
    }

    activePointersRef.current.set(event.pointerId, {
      x: event.clientX,
      y: event.clientY,
    });

    event.currentTarget.setPointerCapture(event.pointerId);

    if (activePointersRef.current.size === 1) {
      dragRef.current = {
        pointerId: event.pointerId,
        startX: event.clientX,
        startY: event.clientY,
        panStartX: pan.x,
        panStartY: pan.y,
      };
      pinchRef.current = null;
      setIsDragging(true);
      return;
    }

    if (activePointersRef.current.size === 2) {
      const [firstPoint, secondPoint] = Array.from(activePointersRef.current.values());
      pinchRef.current = {
        distance: getDistance(firstPoint, secondPoint),
        zoom,
        midX: (firstPoint.x + secondPoint.x) / 2,
        midY: (firstPoint.y + secondPoint.y) / 2,
        panStartX: pan.x,
        panStartY: pan.y,
      };
      dragRef.current = null;
      setIsDragging(false);
    }
  };

  const handlePointerMove = (event: React.PointerEvent<HTMLDivElement>) => {
    if (!activePointersRef.current.has(event.pointerId)) return;

    activePointersRef.current.set(event.pointerId, {
      x: event.clientX,
      y: event.clientY,
    });

    if (activePointersRef.current.size === 2 && pinchRef.current) {
      const [firstPoint, secondPoint] = Array.from(activePointersRef.current.values());
      const distance = getDistance(firstPoint, secondPoint);
      const midX = (firstPoint.x + secondPoint.x) / 2;
      const midY = (firstPoint.y + secondPoint.y) / 2;

      setZoom(clamp(pinchRef.current.zoom * (distance / pinchRef.current.distance), 0.7, 2.75));
      setPan({
        x: pinchRef.current.panStartX + (midX - pinchRef.current.midX),
        y: pinchRef.current.panStartY + (midY - pinchRef.current.midY),
      });
      return;
    }

    if (dragRef.current?.pointerId === event.pointerId) {
      setPan({
        x: dragRef.current.panStartX + (event.clientX - dragRef.current.startX),
        y: dragRef.current.panStartY + (event.clientY - dragRef.current.startY),
      });
    }
  };

  const handlePointerEnd = (event: React.PointerEvent<HTMLDivElement>) => {
    activePointersRef.current.delete(event.pointerId);

    if (activePointersRef.current.size < 2) {
      pinchRef.current = null;
    }

    if (dragRef.current?.pointerId === event.pointerId) {
      dragRef.current = null;
    }

    if (activePointersRef.current.size === 0) {
      setIsDragging(false);
      return;
    }

    if (activePointersRef.current.size === 1) {
      const [remainingPointerId, remainingPoint] = Array.from(activePointersRef.current.entries())[0];
      dragRef.current = {
        pointerId: remainingPointerId,
        startX: remainingPoint.x,
        startY: remainingPoint.y,
        panStartX: pan.x,
        panStartY: pan.y,
      };
      setIsDragging(true);
    }
  };

  return (
    <div
      className='relative flex h-full flex-col overflow-hidden transition-colors'
      style={{
        background: theme.stageBackground,
        color: theme.primaryText,
      }}
    >
      <div
        className='border-b px-3 py-3 backdrop-blur sm:px-5 sm:py-4'
        style={{
          borderColor: theme.border,
          backgroundColor: theme.headerBackground,
        }}
      >
        <div className='space-y-2 sm:space-y-0'>
          <div className='flex items-center justify-between text-[11px] sm:hidden' style={{ color: theme.secondaryText }}>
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
              className={`h-9 w-full ${theme.buttonClass}`}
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
              className={`h-9 w-full ${theme.buttonClass}`}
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
              className={`h-9 w-full ${theme.buttonClass}`}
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
              className={`h-9 w-full ${theme.buttonClass}`}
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
              className={`size-8 ${theme.buttonClass}`}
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
              className={`size-8 ${theme.buttonClass}`}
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
              className={`size-8 ${theme.buttonClass}`}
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
              className={`size-8 ${theme.buttonClass}`}
              onClick={() => onStepChange(maxTime)}
              disabled={currentStep >= maxTime}
              aria-label='Go to last step'
            >
              <ChevronsRight className='size-4' />
            </Button>
          </div>
        </div>

        <div className='mt-4 space-y-2 text-center'>
          <div className='wrap-break-word font-mono text-sm font-semibold sm:text-base'>
            {headline}
          </div>
          <div className='text-[11px] sm:text-xs' style={{ color: theme.secondaryText }}>
            {currentLog} | {totalOperations} {totalOperations === 1 ? 'operation' : 'operations'} needed
          </div>
        </div>
      </div>

      <div
        ref={viewportRef}
        className={cn(
          'relative flex-1 overflow-hidden touch-none',
          isDragging ? 'cursor-grabbing' : 'cursor-grab'
        )}
        onWheel={handleWheel}
        onPointerDown={handlePointerDown}
        onPointerMove={handlePointerMove}
        onPointerUp={handlePointerEnd}
        onPointerCancel={handlePointerEnd}
      >
        <div className='absolute inset-0 overflow-hidden'>
          <div
            className='absolute'
            style={{
              left: `calc(50% + ${pan.x}px)`,
              top: isCompactViewport
                ? `${viewportPadding + pan.y}px`
                : `calc(50% + ${pan.y}px)`,
              width: scaledWidth,
              height: scaledHeight,
              transform: isCompactViewport ? 'translateX(-50%)' : 'translate(-50%, -50%)',
            }}
          >
            <div
              style={{
                width: graph.bottomRight[0],
                height: graph.bottomRight[1],
                transform: `scale(${effectiveScale})`,
                transformOrigin: 'top left',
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
                        <g style={{ color: isCurrentCall ? theme.activeEdge : theme.callEdge }}>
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
                        <g style={{ color: isCurrentReturn ? theme.activeEdge : theme.returnEdge }}>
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
                              stroke={theme.labelStroke}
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
                          data-node-button='true'
                          type='button'
                          onClick={() => onNodeClick(node)}
                          className={cn(
                            'absolute flex items-center justify-center rounded-full transition-all duration-200',
                            isCurrent
                              ? 'z-10 scale-[1.04]'
                              : 'hover:scale-[1.03]'
                          )}
                          style={{
                            left: graphNode.coord[0] - nodeRadius,
                            top: graphNode.coord[1] - nodeRadius,
                            width: nodeDiameter,
                            height: nodeDiameter,
                            borderWidth: nodeBorderWidth,
                            color: isDark || isCurrent ? '#ffffff' : theme.primaryText,
                            backgroundColor: isCurrent
                              ? theme.currentNodeBackground
                              : theme.nodeBackground,
                            borderColor:
                              tone === 'memoized'
                                ? theme.memoizedBorder
                                : tone === 'base'
                                  ? theme.baseBorder
                                  : theme.recursiveBorder,
                            boxShadow: isCurrent
                              ? theme.activeNodeShadow.replace('VAR_RING', `${nodeRingWidth}px`)
                              : theme.nodeShadow,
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

function getDistance(
  firstPoint: { x: number; y: number },
  secondPoint: { x: number; y: number }
) {
  return Math.hypot(secondPoint.x - firstPoint.x, secondPoint.y - firstPoint.y);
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
