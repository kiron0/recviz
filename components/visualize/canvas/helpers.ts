import { formatNodeValue, summarizeNodeValue } from "@/lib/recursion-visualizer"
import type { RecursionNode } from "@/lib/tree-builder"

export type NodeFontSize = {
  large: number
  medium: number
  small: number
}

export function getBezierPath(
  startX: number,
  startY: number,
  endX: number,
  endY: number
): string {
  const midY = (startY + endY) / 2
  return `M ${startX} ${startY} C ${startX} ${midY} ${endX} ${midY} ${endX} ${endY}`
}

export function getEdgeGeometry(
  from: [number, number],
  to: [number, number],
  nodeRadius: number
) {
  const dx = to[0] - from[0]
  const dy = to[1] - from[1]
  const length = Math.max(Math.hypot(dx, dy), 1)
  const ux = dx / length
  const uy = dy / length

  const startX = from[0] + ux * nodeRadius
  const startY = from[1] + uy * nodeRadius
  const endX = to[0] - ux * nodeRadius
  const endY = to[1] - uy * nodeRadius
  const midX = (startX + endX) / 2
  const midY = (startY + endY) / 2

  return {
    startX,
    startY,
    endX,
    endY,
    labelX: midX - uy * 20,
    labelY: midY + ux * 20,
  }
}

export function isNearlyStraightEdge(
  from: [number, number],
  to: [number, number],
  nodeRadius: number
) {
  return Math.abs(to[0] - from[0]) <= nodeRadius * 0.6
}

export function getDistance(
  firstPoint: { x: number; y: number },
  secondPoint: { x: number; y: number }
) {
  return Math.hypot(secondPoint.x - firstPoint.x, secondPoint.y - firstPoint.y)
}

export function getNodeDisplayValue(node: RecursionNode, argsLabel: string) {
  if (node.arguments.length === 1) {
    const arg = node.arguments[0]
    if (Array.isArray(arg)) return stripQuotes(formatNodeValue(arg))
    return stripQuotes(summarizeNodeValue(arg, 6))
  }

  if (node.arguments.length > 1) {
    return stripQuotes(formatNodeValue(node.arguments))
  }

  if (node.arguments.length === 0) {
    return node.functionName.slice(0, 2).toUpperCase()
  }

  return argsLabel
}

export function stripQuotes(value: string) {
  return value.startsWith('"') && value.endsWith('"')
    ? value.slice(1, -1)
    : value
}

export function clamp(value: number, min: number, max: number) {
  return Math.min(Math.max(value, min), max)
}

export function lerp(min: number, max: number, amount: number) {
  return min + (max - min) * amount
}

export function getNodeFontSize(nodeDiameter: number): NodeFontSize {
  return {
    large: Math.round(nodeDiameter * 0.56),
    medium: Math.round(nodeDiameter * 0.44),
    small: Math.round(nodeDiameter * 0.3),
  }
}

export function getNodeAriaLabel(
  node: RecursionNode,
  toneLabel: string,
  isCurrent: boolean
) {
  const args = formatNodeValue(node.arguments)
  const returnValue =
    node.returnValue !== null && node.returnValue !== undefined
      ? formatNodeValue(node.returnValue)
      : "pending"
  const currentSuffix = isCurrent ? " Current step." : ""

  return `${node.functionName}. ${toneLabel}. Arguments ${args}. Return value ${returnValue}. Depth ${node.depth}. Execution ${node.executionOrder + 1}.${currentSuffix}`
}
