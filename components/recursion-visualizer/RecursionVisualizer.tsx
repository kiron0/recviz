'use client';

import React, { useEffect, useState } from 'react';
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Header } from './Header';
import { CodeEditor } from './CodeEditor';
import { ControlPanel } from './ControlPanel';
import { Legend } from './Legend';
import { NodeDetailsPanel } from './NodeDetailsPanel';
import { TemplateSelector } from './TemplateSelector';
import { VisualizationCanvas } from './VisualizationCanvas';
import { useRecursionExecution } from '@/hooks/useRecursionExecution';
import { RECURSION_TEMPLATES } from '@/lib/templates';
import type { RecursionNode } from '@/lib/tree-builder';

export function RecursionVisualizer() {
  const [selectedTemplate, setSelectedTemplate] = useState('fibonacci');
  const [code, setCode] = useState(RECURSION_TEMPLATES.fibonacci.code);
  const [enableMemoization, setEnableMemoization] = useState(false);
  const [selectedNode, setSelectedNode] = useState<RecursionNode | null>(null);

  const template = RECURSION_TEMPLATES[selectedTemplate];

  const {
    trace,
    currentStep,
    isPlaying,
    isLoading,
    error,
    executionSpeed,
    result,
    executionTime,
    executeWithArgs,
    togglePlayPause,
    reset,
    setCurrentStep,
    setExecutionSpeed,
    getTreeRoot
  } = useRecursionExecution({
    code,
    argumentTypes: template.parameters.map((parameter) => parameter.type),
    enableMemoization,
    maxSteps: 10000
  });

  useEffect(() => {
    setCode(template.code);
    setSelectedNode(null);
  }, [selectedTemplate, template]);

  const treeRoot = getTreeRoot();

  return (
    <div className='flex min-h-screen flex-col bg-background text-foreground'>
      <Header />
      <main className='flex-1 p-4 sm:p-5'>
        <div className='grid h-full gap-4 xl:grid-cols-[380px_minmax(0,1fr)]'>
          <div className='flex min-h-0 flex-col gap-4'>
            <TemplateSelector
              selectedTemplate={selectedTemplate}
              onTemplateSelect={setSelectedTemplate}
            />

            <CodeEditor
              code={code}
              onCodeChange={setCode}
              parameters={template.parameters}
              onExecute={executeWithArgs}
              isLoading={isLoading}
              error={error}
            />

            <ControlPanel
              isPlaying={isPlaying}
              onPlayPause={togglePlayPause}
              onReset={reset}
              currentStep={currentStep}
              totalSteps={trace?.totalSteps || 0}
              onStepChange={setCurrentStep}
              executionSpeed={executionSpeed}
              onSpeedChange={setExecutionSpeed}
              result={result}
              executionTime={executionTime}
              memoHits={trace?.memoHits || 0}
              totalCalls={trace?.totalCalls || 0}
              maxDepth={trace?.maxDepth || 0}
              enableMemoization={enableMemoization}
              onMemoizationToggle={setEnableMemoization}
            />
          </div>

          <div className='grid min-h-0 gap-4 xl:grid-rows-[minmax(0,1fr)_minmax(280px,auto)]'>
            <Card className='overflow-hidden border-border/70 bg-card/95 shadow-xl'>
              <CardHeader className='border-b border-border/60 bg-muted/20'>
                <div className='flex flex-wrap items-start justify-between gap-3'>
                  <div>
                    <CardTitle>Recursion Graph</CardTitle>
                    <CardDescription>
                      Card-based tree view modeled after the QuanticDev recursion visualizer layout.
                    </CardDescription>
                  </div>
                  <div className='flex flex-wrap gap-2'>
                    <Badge variant='outline'>{template.name}</Badge>
                    <Badge variant='outline'>
                      {trace ? `${trace.totalCalls} calls` : 'No execution'}
                    </Badge>
                    <Badge variant='outline'>
                      {trace ? `Depth ${trace.maxDepth}` : 'Awaiting run'}
                    </Badge>
                  </div>
                </div>
              </CardHeader>
              <CardContent className='h-[62vh] min-h-[520px] p-0'>
                {trace && treeRoot ? (
                  <VisualizationCanvas
                    trace={trace}
                    currentStep={currentStep}
                    onNodeClick={(node) => setSelectedNode(node)}
                  />
                ) : (
                  <div className='flex h-full items-center justify-center bg-[radial-gradient(circle_at_top,_rgba(56,189,248,0.08),_transparent_30%),linear-gradient(to_bottom,_rgba(15,23,42,0.35),_rgba(15,23,42,0.05))] px-6 text-center text-muted-foreground'>
                    <div className='max-w-md space-y-3 rounded-2xl border border-border/60 bg-card/85 px-6 py-8 shadow-lg backdrop-blur'>
                      <div className='text-lg font-semibold text-foreground'>No execution yet</div>
                      <p className='text-sm'>
                        Run one of the templates to build a top-down recursion tree with active-call highlighting.
                      </p>
                    </div>
                  </div>
                )}
              </CardContent>
            </Card>

            <div className='grid gap-4 lg:grid-cols-[320px_minmax(0,1fr)]'>
              <Legend />
              {selectedNode ? (
                <NodeDetailsPanel node={selectedNode} />
              ) : (
                <Card className='border-border/70 bg-card/90 shadow-lg'>
                  <CardHeader className='border-b border-border/60 bg-muted/20'>
                    <CardTitle>Node Details</CardTitle>
                    <CardDescription>
                      Click any node in the graph to inspect its arguments and return value.
                    </CardDescription>
                  </CardHeader>
                  <CardContent className='flex min-h-[220px] items-center justify-center text-center text-sm text-muted-foreground'>
                    Select a node from the graph after running the visualization.
                  </CardContent>
                </Card>
              )}
            </div>
          </div>
        </div>
      </main>
    </div>
  );
}
