"use client"

import { useCallback, useEffect, useRef, useState } from "react"
import type { ExecutionTrace, RecursionNode } from "@/utils"
import {
  buildExecutionTree,
  createExecutionDiagnostic,
  DEFAULT_MAX_STEPS,
  extractFunctionName,
  parseArguments,
  parseGlobalVariables,
  type ExecutionDiagnostic,
  type GlobalVariableInput,
} from "@/utils"

import { executeRecursiveFunctionWithWorker } from "@/components/visualize/lib/worker-client"

export interface UseRecursionExecutionOptions {
  code: string
  argumentTypes: Array<"number" | "string" | "array">
  enableMemoization: boolean
  enableStepByStepAnimation: boolean
  maxSteps?: number
}

interface ExecutionRunOptions {
  animate?: boolean
}

export function useRecursionExecution(options: UseRecursionExecutionOptions) {
  const {
    code,
    argumentTypes,
    enableMemoization,
    enableStepByStepAnimation,
    maxSteps = DEFAULT_MAX_STEPS,
  } = options
  const [trace, setTrace] = useState<ExecutionTrace | null>(null)
  const [executionId, setExecutionId] = useState(0)
  const [currentStep, setCurrentStep] = useState(0)
  const [isPlaying, setIsPlaying] = useState(false)
  const [isLoading, setIsLoading] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [diagnostic, setDiagnostic] = useState<ExecutionDiagnostic | null>(null)
  const [executionSpeed, setExecutionSpeed] = useState(1)
  const [result, setResult] = useState<unknown>(null)
  const [executionTime, setExecutionTime] = useState(0)
  const animationRef = useRef<NodeJS.Timeout | null>(null)

  useEffect(() => {
    return () => {
      if (animationRef.current) {
        clearTimeout(animationRef.current)
      }
    }
  }, [])

  useEffect(() => {
    if (!isPlaying || !trace) return

    const speed = Math.max(0.5, executionSpeed)
    const delay = Math.max(100 / speed, 50)

    animationRef.current = setTimeout(() => {
      setCurrentStep((prev) => {
        const next = prev + 1
        if (next >= trace.totalSteps - 1) {
          setIsPlaying(false)
        }
        return next >= trace.totalSteps ? trace.totalSteps - 1 : next
      })
    }, delay)

    return () => {
      if (animationRef.current) {
        clearTimeout(animationRef.current)
      }
    }
  }, [isPlaying, trace, currentStep, executionSpeed])

  const execute = useCallback(
    async (
      args: unknown[],
      globalVariables: GlobalVariableInput[] = [],
      runOptions?: ExecutionRunOptions
    ) => {
      setIsLoading(true)
      setError(null)
      setDiagnostic(null)
      setIsPlaying(false)
      setCurrentStep(0)

      try {
        const functionName = extractFunctionName(code)
        const result = await executeRecursiveFunctionWithWorker({
          code,
          functionName,
          args,
          globalVariables,
          enableMemoization,
          maxSteps,
        })

        if (!result.success) {
          setError(result.error || "Execution failed")
          setDiagnostic(result.diagnostic)
          setTrace(null)
          setResult(null)
          setExecutionTime(0)
          return
        }

        if (!Array.isArray(result.trace)) {
          setError("Execution did not produce a valid trace")
          setDiagnostic(
            createExecutionDiagnostic(
              "Execution did not produce a valid trace",
              "invalid_trace"
            )
          )
          setTrace(null)
          setResult(null)
          setExecutionTime(0)
          return
        }

        const executionTrace = buildExecutionTree(result.trace)
        const shouldAnimate = runOptions?.animate ?? enableStepByStepAnimation
        setTrace(executionTrace)
        setExecutionId((prev) => prev + 1)
        setResult(result.result)
        setExecutionTime(result.executionTime)
        if (shouldAnimate) {
          setCurrentStep(0)
          setIsPlaying(executionTrace.totalSteps > 1)
        } else {
          setCurrentStep(Math.max(executionTrace.totalSteps - 1, 0))
          setIsPlaying(false)
        }
        setError(null)
        setDiagnostic(null)
      } catch (err) {
        const message = err instanceof Error ? err.message : "Execution failed"
        setError(message)
        setDiagnostic(createExecutionDiagnostic(message))
        setTrace(null)
        setResult(null)
        setExecutionTime(0)
        setIsPlaying(false)
      } finally {
        setIsLoading(false)
      }
    },
    [code, enableMemoization, enableStepByStepAnimation, maxSteps]
  )

  const executeWithArgs = useCallback(
    async (
      rawArgs: string[],
      rawGlobalVariables: Array<{ name: string; value: string }> = [],
      runOptions?: ExecutionRunOptions
    ) => {
      try {
        const functionName = extractFunctionName(code)
        const args = parseArguments(rawArgs, argumentTypes)
        const globalVariables = parseGlobalVariables(
          rawGlobalVariables,
          functionName
        )
        await execute(args, globalVariables, runOptions)
      } catch (err) {
        const message =
          err instanceof Error ? err.message : "Failed to parse arguments"
        setError(message)
        setDiagnostic(createExecutionDiagnostic(message, "validation_error"))
      }
    },
    [argumentTypes, code, execute]
  )

  const togglePlayPause = useCallback(() => {
    if (!trace) return
    if (currentStep >= trace.totalSteps - 1) {
      setCurrentStep(0)
      setIsPlaying(true)
    } else {
      setIsPlaying(!isPlaying)
    }
  }, [trace, isPlaying, currentStep])

  const reset = useCallback(() => {
    setCurrentStep(0)
    setIsPlaying(false)
  }, [])

  const replayExecution = useCallback(() => {
    if (!trace) return

    setCurrentStep(0)
    setIsPlaying(trace.totalSteps > 1)
  }, [trace])

  const clearExecution = useCallback(() => {
    if (animationRef.current) {
      clearTimeout(animationRef.current)
      animationRef.current = null
    }

    setTrace(null)
    setExecutionId((prev) => prev + 1)
    setCurrentStep(0)
    setIsPlaying(false)
    setIsLoading(false)
    setError(null)
    setDiagnostic(null)
    setResult(null)
    setExecutionTime(0)
  }, [])

  const clearExecutionFeedback = useCallback(() => {
    setError(null)
    setDiagnostic(null)
  }, [])

  const getCurrentNodes = useCallback((): RecursionNode[] => {
    if (!trace || trace.nodes.length === 0) return []

    const visibleNodeIds = new Set<string>()
    const clampedStep = Math.min(
      currentStep,
      trace.executionSequence.length - 1
    )

    for (let index = 0; index <= clampedStep; index++) {
      const event = trace.executionSequence[index]
      if (event.startsWith("call-")) {
        visibleNodeIds.add(event.slice(5))
      }
    }

    return trace.nodes.filter((node) => visibleNodeIds.has(node.id))
  }, [trace, currentStep])

  const getHighlightedNode = useCallback((): RecursionNode | null => {
    if (!trace || trace.nodes.length === 0) return null

    const event =
      trace.executionSequence[
        Math.min(currentStep, trace.executionSequence.length - 1)
      ]
    const nodeId = event.replace(/^(call|return)-/, "")
    return trace.nodes.find((node) => node.id === nodeId) || null
  }, [trace, currentStep])

  const getTreeRoot = useCallback((): RecursionNode | null => {
    if (!trace || trace.nodes.length === 0) return null
    return trace.nodes.find((n) => n.depth === 0) || null
  }, [trace])

  return {
    trace,
    executionId,
    currentStep,
    isPlaying,
    isLoading,
    error,
    diagnostic,
    executionSpeed,
    result,
    executionTime,

    execute,
    executeWithArgs,
    togglePlayPause,
    reset,
    replayExecution,
    clearExecution,
    clearExecutionFeedback,
    setCurrentStep,
    setExecutionSpeed,

    getCurrentNodes,
    getHighlightedNode,
    getTreeRoot,
  }
}
