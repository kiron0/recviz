"use client"

import { useCallback, useEffect, useRef, useState } from "react"

import {
  DEFAULT_MAX_STEPS,
  executeRecursiveFunction,
  extractFunctionName,
  parseArguments,
  parseGlobalVariables,
  type GlobalVariableInput,
} from "@/lib/executor"
import type { ExecutionTrace, RecursionNode } from "@/lib/tree-builder"
import { buildExecutionTree } from "@/lib/tree-builder"

export interface UseRecursionExecutionOptions {
  code: string
  argumentTypes: Array<"number" | "string" | "array">
  enableMemoization: boolean
  enableStepByStepAnimation: boolean
  maxSteps?: number
}

export function useRecursionExecution(options: UseRecursionExecutionOptions) {
  const [trace, setTrace] = useState<ExecutionTrace | null>(null)
  const [executionId, setExecutionId] = useState(0)
  const [currentStep, setCurrentStep] = useState(0)
  const [isPlaying, setIsPlaying] = useState(false)
  const [isLoading, setIsLoading] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [executionSpeed, setExecutionSpeed] = useState(1)
  const [result, setResult] = useState<unknown>(null)
  const [executionTime, setExecutionTime] = useState(0)
  const animationRef = useRef<NodeJS.Timeout | null>(null)

  // Clean up animation on unmount
  useEffect(() => {
    return () => {
      if (animationRef.current) {
        clearTimeout(animationRef.current)
      }
    }
  }, [])

  // Stop animation if all steps completed
  useEffect(() => {
    if (trace && currentStep >= trace.totalSteps - 1 && isPlaying) {
      setIsPlaying(false)
    }
  }, [trace, currentStep, isPlaying])

  // Handle animation loop
  useEffect(() => {
    if (!isPlaying || !trace) return

    const speed = Math.max(0.5, executionSpeed)
    const delay = Math.max(100 / speed, 50)

    animationRef.current = setTimeout(() => {
      setCurrentStep((prev) => {
        const next = prev + 1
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
    async (args: unknown[], globalVariables: GlobalVariableInput[] = []) => {
      setIsLoading(true)
      setError(null)
      setIsPlaying(false)
      setCurrentStep(0)

      try {
        const functionName = extractFunctionName(options.code)
        const result = await executeRecursiveFunction(
          options.code,
          functionName,
          args,
          globalVariables,
          options.enableMemoization,
          options.maxSteps || DEFAULT_MAX_STEPS
        )

        if (!result.success) {
          setError(result.error || "Execution failed")
          setTrace(null)
          setResult(null)
          setExecutionTime(0)
          return
        }

        if (!Array.isArray(result.trace)) {
          setError("Execution did not produce a valid trace")
          setTrace(null)
          setResult(null)
          setExecutionTime(0)
          return
        }

        // Build tree from trace
        const executionTrace = buildExecutionTree(result.trace)
        setTrace(executionTrace)
        setExecutionId((prev) => prev + 1)
        setResult(result.result)
        setExecutionTime(result.executionTime)
        if (options.enableStepByStepAnimation) {
          setCurrentStep(0)
          setIsPlaying(executionTrace.totalSteps > 1)
        } else {
          setCurrentStep(Math.max(executionTrace.totalSteps - 1, 0))
          setIsPlaying(false)
        }
        setError(null)
      } catch (err) {
        setError(err instanceof Error ? err.message : "Execution failed")
        setTrace(null)
        setResult(null)
        setExecutionTime(0)
        setIsPlaying(false)
      } finally {
        setIsLoading(false)
      }
    },
    [options]
  )

  const executeWithArgs = useCallback(
    async (
      rawArgs: string[],
      rawGlobalVariables: Array<{ name: string; value: string }> = []
    ) => {
      try {
        const functionName = extractFunctionName(options.code)
        const args = parseArguments(rawArgs, options.argumentTypes)
        const globalVariables = parseGlobalVariables(
          rawGlobalVariables,
          functionName
        )
        await execute(args, globalVariables)
      } catch (err) {
        setError(
          err instanceof Error ? err.message : "Failed to parse arguments"
        )
      }
    },
    [execute, options.argumentTypes, options.code]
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
    setResult(null)
    setExecutionTime(0)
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
    // State
    trace,
    executionId,
    currentStep,
    isPlaying,
    isLoading,
    error,
    executionSpeed,
    result,
    executionTime,

    // Actions
    execute,
    executeWithArgs,
    togglePlayPause,
    reset,
    clearExecution,
    setCurrentStep,
    setExecutionSpeed,

    // Selectors
    getCurrentNodes,
    getHighlightedNode,
    getTreeRoot,
  }
}
