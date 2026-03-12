import type { ExecutionTrace, RecursionNode } from "@/lib/tree-builder"

export type NodeTone = "recursive" | "base" | "memoized"
export type GraphPoint = [number, number]

type LayoutTreeNode = {
  id: string
  parent: LayoutTreeNode | null
  children: LayoutTreeNode[]
  x: number
  y: number
  mod: number
  thread?: LayoutTreeNode
}

export type ViewerNodeData = {
  id: string
  coord: GraphPoint
  argsLabel: string
  returnLabel: string
  memoized: boolean
  tone: NodeTone
  times: number[]
}

export type ViewerEdgeData = {
  id: string
  fromId: string
  toId: string
  callStep: number
  returnStep: number
  label?: string
}

export type ViewerGraphData = {
  nodes: Record<string, ViewerNodeData>
  edges: ViewerEdgeData[]
  logs: string[]
  maxTime: number
  bottomRight: GraphPoint
}

const TRANSLATED_BY: GraphPoint = [120, 120]

export function getNodeTone(
  node: Pick<RecursionNode, "isBaseCase" | "isMemoized">
): NodeTone {
  if (node.isMemoized) return "memoized"
  if (node.isBaseCase) return "base"
  return "recursive"
}

export function formatNodeValue(value: unknown) {
  if (value === undefined) return "pending"
  if (typeof value === "number") {
    if (Number.isNaN(value)) return "NaN"
    if (value === Infinity) return "∞"
    if (value === -Infinity) return "-∞"
  }
  if (typeof value === "string") return `"${value}"`

  try {
    return JSON.stringify(value)
  } catch {
    return String(value)
  }
}

export function summarizeNodeValue(value: unknown, maxLength = 32) {
  if (Array.isArray(value)) return formatNodeValue(value)
  const formatted = formatNodeValue(value)
  return formatted.length > maxLength
    ? `${formatted.slice(0, maxLength - 3)}...`
    : formatted
}

export function buildViewerGraph(
  trace: ExecutionTrace | null
): ViewerGraphData | null {
  if (!trace || trace.nodes.length === 0) return null

  const root = trace.nodes.find((node) => node.depth === 0)
  if (!root) return null

  const idMap = new Map(trace.nodes.map((node) => [node.id, node]))
  const parentById = new Map<string, RecursionNode>()
  trace.nodes.forEach((node) => {
    node.children.forEach((child) => {
      parentById.set(child.id, node)
    })
  })
  const rawCoords = layoutTree(root)
  const [minX, maxX, maxY] = getLayoutBounds(rawCoords)
  const scaledBy = getLayoutScale(trace)

  const nodes = trace.nodes.reduce<Record<string, ViewerNodeData>>(
    (acc, node) => {
      const rawCoord = rawCoords[node.id] ?? [0, 0]
      const normalized: GraphPoint = [rawCoord[0] - minX, rawCoord[1]]

      acc[node.id] = {
        id: node.id,
        coord: [
          normalized[0] * scaledBy[0] + TRANSLATED_BY[0],
          normalized[1] * scaledBy[1] + TRANSLATED_BY[1],
        ],
        argsLabel: labelizeArgs(node.arguments),
        returnLabel: summarizeNodeValue(node.returnValue, 20),
        memoized: node.isMemoized,
        tone: getNodeTone(node),
        times: [],
      }

      return acc
    },
    {}
  )

  const edges = trace.nodes.flatMap<ViewerEdgeData>((node) => {
    const parent = parentById.get(node.id)
    if (!parent) return []

    const callIndex = trace.executionSequence.findIndex(
      (event) => event === `call-${node.id}`
    )
    const returnIndex = trace.executionSequence.findIndex(
      (event) => event === `return-${node.id}`
    )

    return [
      {
        id: `${node.id}->${parent.id}`,
        fromId: node.id,
        toId: parent.id,
        callStep: callIndex,
        returnStep: returnIndex,
        label: summarizeNodeValue(node.returnValue, 16),
      },
    ]
  })

  const logs = trace.executionSequence.map((event, time) => {
    const nodeId = event.replace(/^(call|return)-/, "")
    const node = idMap.get(nodeId)
    if (!node) return `Step ${time + 1}`

    const parent = parentById.get(node.id)
    const nodeLabel = `${node.functionName}(${labelizeArgs(node.arguments)})`
    const parentLabel = parent
      ? `${parent.functionName}(${labelizeArgs(parent.arguments)})`
      : null

    if (event.startsWith("call-")) {
      if (!parentLabel) return `${nodeLabel} starts running`
      return `${parentLabel} calls ${nodeLabel}`
    }

    const returnLabel = formatNodeValue(node.returnValue)
    if (!parentLabel) return `${nodeLabel} returns ${returnLabel}`
    if (node.isMemoized)
      return `${nodeLabel} gets ${returnLabel} from memory and returns it to ${parentLabel}`
    return `${nodeLabel} returns ${returnLabel} to ${parentLabel}`
  })

  trace.executionSequence.forEach((event, time) => {
    const nodeId = event.replace(/^(call|return)-/, "")
    nodes[nodeId]?.times.push(time)
  })

  return {
    nodes,
    edges,
    logs,
    maxTime: Math.max(trace.totalSteps - 1, 0),
    bottomRight: [
      (maxX - minX) * scaledBy[0] + TRANSLATED_BY[0] * 2,
      maxY * scaledBy[1] + TRANSLATED_BY[1] * 2,
    ],
  }
}

function labelizeArgs(args: unknown[]) {
  return args.map((value) => summarizeNodeValue(value, 18)).join(", ")
}

function getLayoutBounds(rawCoords: Record<string, GraphPoint>) {
  const coords = Object.values(rawCoords)
  const xs = coords.map(([x]) => x)
  const ys = coords.map(([, y]) => y)
  return [Math.min(...xs), Math.max(...xs), Math.max(...ys)] as const
}

function getLayoutScale(trace: ExecutionTrace): GraphPoint {
  const depthCounts = new Map<number, number>()
  let maxBreadth = 1
  let branchingNodes = 0
  let maxValueLength = 0

  trace.nodes.forEach((node) => {
    const nextCount = (depthCounts.get(node.depth) || 0) + 1
    depthCounts.set(node.depth, nextCount)
    maxBreadth = Math.max(maxBreadth, nextCount)

    if (node.children.length > 1) {
      branchingNodes++
    }

    try {
      for (const arg of node.arguments) {
        maxValueLength = Math.max(maxValueLength, formatNodeValue(arg).length)
      }
      if (node.returnValue !== undefined) {
        maxValueLength = Math.max(
          maxValueLength,
          formatNodeValue(node.returnValue).length
        )
      }
    } catch {
    }
  })

  if (branchingNodes <= 1 && maxBreadth <= 2 && trace.maxDepth >= 4) {
    return [182, 228]
  }

  const baseScale: GraphPoint =
    maxBreadth >= 20
      ? [112, 186]
      : maxBreadth >= 12
        ? [134, 202]
        : maxBreadth >= 8
          ? [154, 214]
          : maxBreadth >= 5
            ? [172, 232]
            : [190, 258]

  if (maxValueLength > 40) {
    const factor =
      maxValueLength > 140 ? 2.05 : maxValueLength > 90 ? 1.8 : 1.55
    return [
      Math.round(baseScale[0] * factor),
      Math.round(baseScale[1] * factor),
    ]
  }

  return baseScale
}

function layoutTree(root: RecursionNode) {
  const rawCoords: Record<string, GraphPoint> = {}

  const layoutRoot: LayoutTreeNode = {
    id: root.id,
    parent: null,
    children: [],
    x: 0,
    y: 0,
    mod: 0,
  }

  initNodes(layoutRoot, root)
  firstTraversal(layoutRoot)
  lastTraversal(layoutRoot, rawCoords)

  return rawCoords
}

function initNodes(
  layoutNode: LayoutTreeNode,
  sourceNode: RecursionNode,
  depth = 0
) {
  sourceNode.children.forEach((child) => {
    const nextNode: LayoutTreeNode = {
      id: child.id,
      parent: layoutNode,
      children: [],
      x: 0,
      y: depth + 1,
      mod: 0,
    }

    layoutNode.children.push(nextNode)
    initNodes(nextNode, child, depth + 1)
  })
}

function firstTraversal(node: LayoutTreeNode): LayoutTreeNode {
  if (node.children.length === 0) return node
  if (node.children.length === 1) {
    node.x = firstTraversal(node.children[0]).x
    return node
  }

  const [firstChild, ...children] = node.children
  let leftChild = firstTraversal(firstChild)

  children.forEach((child) => {
    const rightChild = firstTraversal(child)
    shiftRightSubtree(leftChild, rightChild)
    leftChild = rightChild
  })

  node.x = centralX(node.children)
  return node
}

function shiftRightSubtree(left: LayoutTreeNode, right: LayoutTreeNode) {
  const { li, ri, lo, ro, diff, leftOffset, rightOffset } = contour(left, right)

  right.x += diff
  right.mod += diff

  const adjustedRightOffset =
    right.children.length > 0 ? rightOffset + diff : rightOffset

  if (ri && !li) {
    lo.thread = ri
    lo.mod = adjustedRightOffset - leftOffset
  } else if (li && !ri) {
    ro.thread = li
    ro.mod = leftOffset - adjustedRightOffset + (li.parent?.mod || 0)
  }
}

function contour(
  left: LayoutTreeNode,
  right: LayoutTreeNode,
  leftOuter?: LayoutTreeNode,
  rightOuter?: LayoutTreeNode,
  maxDiff?: number,
  leftOffset = 0,
  rightOffset = 0
): {
  li: LayoutTreeNode | null
  ri: LayoutTreeNode | null
  lo: LayoutTreeNode
  ro: LayoutTreeNode
  diff: number
  leftOffset: number
  rightOffset: number
} {
  const currentDiff = left.x + leftOffset - (right.x + rightOffset) + 1
  maxDiff = Math.max(maxDiff || currentDiff, currentDiff)

  const li = nextRight(left)
  const ri = nextLeft(right)
  let lo = nextLeft(leftOuter || left)
  let ro = nextRight(rightOuter || right)

  if (li && ri) {
    return contour(
      li,
      ri,
      lo || undefined,
      ro || undefined,
      maxDiff,
      leftOffset + left.mod,
      rightOffset + right.mod
    )
  }

  lo = leftOuter || left
  ro = rightOuter || right
  return { li, ri, lo, ro, diff: maxDiff, leftOffset, rightOffset }
}

function lastTraversal(
  node: LayoutTreeNode,
  rawCoords: Record<string, GraphPoint>,
  accMod = 0
) {
  node.x += accMod
  rawCoords[node.id] = [node.x, node.y]
  node.children.forEach((child) =>
    lastTraversal(child, rawCoords, accMod + node.mod)
  )
}

function nextRight(node: LayoutTreeNode) {
  return node.thread || node.children[node.children.length - 1] || null
}

function nextLeft(node: LayoutTreeNode) {
  return node.thread || node.children[0] || null
}

function centralX(nodes: LayoutTreeNode[]) {
  return nodes.length % 2 === 0
    ? (nodes[0].x + nodes[nodes.length - 1].x) / 2
    : nodes[(nodes.length - 1) / 2].x
}
