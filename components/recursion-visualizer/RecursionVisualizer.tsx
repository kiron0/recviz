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
    isLoading,
    error,
    executionSpeed,
    result,
    executionTime,
    executeWithArgs,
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
    <div className='flex h-screen flex-col overflow-hidden bg-background text-foreground'>
      <Header />
      <main className='flex-1 overflow-hidden p-4 sm:p-5'>
        <div className='grid h-full min-h-0 gap-4 xl:grid-cols-[340px_minmax(0,1fr)_320px]'>
          <div className='flex min-h-0 flex-col pr-1'>
            <div className='flex min-h-0 flex-1 flex-col gap-4'>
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
            </div>
          </div>

          <div className='min-h-0'>
            <Card className='flex h-full py-0 overflow-hidden border-white/10 bg-[#0b0e13] text-white shadow-2xl'>
              <div className='flex min-h-0 flex-1 flex-col'>
                <CardContent className='min-h-0 flex-1 p-0'>
                  {trace && treeRoot ? (
                    <VisualizationCanvas
                      trace={trace}
                      currentStep={currentStep}
                      onNodeClick={(node) => setSelectedNode(node)}
                      onStepChange={setCurrentStep}
                    />
                  ) : (
                    <div className='flex h-full items-center justify-center bg-[radial-gradient(circle_at_top,rgba(59,130,246,0.18),transparent_24%),linear-gradient(180deg,#14181f_0%,#0b0e13_100%)] px-6 text-center text-white/70'>
                      <div className='max-w-md space-y-3 rounded-2xl border border-white/10 bg-white/3 px-6 py-8 shadow-lg backdrop-blur'>
                        <div className='text-lg font-semibold text-white'>No execution yet</div>
                        <p className='text-sm text-white/60'>
                          Run a template to render the recursive call tree on the stage.
                        </p>
                      </div>
                    </div>
                  )}
                </CardContent>
              </div>
            </Card>
          </div>

          <div className='min-h-0 overflow-y-auto pl-1'>
            <div className='flex min-h-full flex-col gap-4'>
              <ControlPanel
                currentStep={currentStep}
                totalSteps={trace?.totalSteps || 0}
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
                  <CardContent className='flex min-h-55 items-center justify-center text-center text-sm text-muted-foreground'>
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
