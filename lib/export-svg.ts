import { buildViewerGraph, getNodeTone } from "@/lib/recursion-visualizer"
import type { ExecutionTrace } from "@/lib/tree-builder"

import {
  getBezierPath,
  getEdgeGeometry,
  getNodeDisplayValue,
  isNearlyStraightEdge,
  type NodeFontSize,
} from "../components/visualize/canvas/helpers"

export const SVG_EXPORT_THEME = {
  background: "#ffffff",
  primaryText: "#0f172a",
  secondaryText: "#475569",
  border: "#cbd5e1",
  callEdge: "#94a3b8",
  returnEdge: "#334155",
  activeEdge: "#0ea5e9",
  nodeBackground: "#ffffff",
  currentNodeBackground: "#0ea5e9",
  memoizedBorder: "#14b8a6",
  baseBorder: "#475569",
  recursiveBorder: "#64748b",
  labelBackground: "#ffffff",
  labelBorder: "#cbd5e1",
  currentNodeText: "#ffffff",
  nodeText: "#0f172a",
} as const

export function buildExportSvg({
  graph,
  trace,
  currentStep,
  nodeRadius,
  nodeDiameter,
  nodeBorderWidth,
  nodeFontSize,
  edgeLabelSize,
  visibleNodeIds,
}: {
  graph: NonNullable<ReturnType<typeof buildViewerGraph>>
  trace: ExecutionTrace
  currentStep: number
  nodeRadius: number
  nodeDiameter: number
  nodeBorderWidth: number
  nodeFontSize: NodeFontSize
  edgeLabelSize: number
  visibleNodeIds: Set<string>
}) {
  const header = `<?xml version="1.0" encoding="UTF-8"?>`
  const markers = [
    `<marker id="tree-arrow-export" markerWidth="10" markerHeight="10" refX="8" refY="5" orient="auto" markerUnits="strokeWidth">`,
    `<path d="M 0 0 L 10 5 L 0 10 z" fill="currentColor" />`,
    `</marker>`,
    `<marker id="tree-arrow-export-active" markerWidth="10" markerHeight="10" refX="8" refY="5" orient="auto" markerUnits="strokeWidth">`,
    `<path d="M 0 0 L 10 5 L 0 10 z" fill="${SVG_EXPORT_THEME.activeEdge}" />`,
    `</marker>`,
  ].join("")

  const edgesMarkup = graph.edges
    .map((edge) => {
      if (currentStep < edge.callStep) return ""

      const child = graph.nodes[edge.fromId]
      const parent = graph.nodes[edge.toId]
      if (
        !child ||
        !parent ||
        !visibleNodeIds.has(edge.fromId) ||
        !visibleNodeIds.has(edge.toId)
      ) {
        return ""
      }

      const resolved = edge.returnStep !== -1 && currentStep >= edge.returnStep
      const isCurrentCall = currentStep === edge.callStep
      const isCurrentReturn = currentStep === edge.returnStep
      const callGeometry = getEdgeGeometry(
        parent.coord,
        child.coord,
        nodeRadius
      )
      const returnGeometry = getEdgeGeometry(
        child.coord,
        parent.coord,
        nodeRadius
      )
      const callPath = getBezierPath(
        callGeometry.startX,
        callGeometry.startY,
        callGeometry.endX,
        callGeometry.endY
      )
      const returnPath = getBezierPath(
        returnGeometry.startX,
        returnGeometry.startY,
        returnGeometry.endX,
        returnGeometry.endY
      )
      const isStraightEdge = isNearlyStraightEdge(
        parent.coord,
        child.coord,
        nodeRadius
      )
      const baseEdgeStrokeWidth = isStraightEdge ? 3 : 2
      const activeEdgeStrokeWidth = isStraightEdge ? 4 : 3

      if (!resolved) {
        const stroke = isCurrentCall
          ? SVG_EXPORT_THEME.activeEdge
          : SVG_EXPORT_THEME.callEdge
        return [
          `<path d="${callPath}" stroke="${stroke}" stroke-width="${isCurrentCall ? activeEdgeStrokeWidth : baseEdgeStrokeWidth}" stroke-linecap="round" fill="none" marker-end="${isCurrentCall ? "url(#tree-arrow-export-active)" : "url(#tree-arrow-export)"}" color="${stroke}" />`,
        ].join("")
      }

      const stroke = isCurrentReturn
        ? SVG_EXPORT_THEME.activeEdge
        : SVG_EXPORT_THEME.returnEdge
      const labelMarkup = edge.label
        ? [
            `<rect x="${returnGeometry.labelX - edgeLabelSize * 1.2}" y="${returnGeometry.labelY - edgeLabelSize * 0.75}" width="${edgeLabelSize * 2.4}" height="${edgeLabelSize * 1.4}" rx="${edgeLabelSize * 0.35}" fill="${SVG_EXPORT_THEME.labelBackground}" stroke="${SVG_EXPORT_THEME.labelBorder}" stroke-width="1" />`,
            `<text x="${returnGeometry.labelX}" y="${returnGeometry.labelY + edgeLabelSize * 0.05}" text-anchor="middle" dominant-baseline="middle" font-family="ui-sans-serif, system-ui, sans-serif" font-weight="600" font-size="${edgeLabelSize * 1.5}" fill="${stroke}">${escapeXml(edge.label)}</text>`,
          ].join("")
        : ""

      return [
        `<path d="${returnPath}" stroke="${stroke}" stroke-width="${isCurrentReturn ? activeEdgeStrokeWidth : baseEdgeStrokeWidth}" stroke-linecap="round" fill="none" marker-end="${isCurrentReturn ? "url(#tree-arrow-export-active)" : "url(#tree-arrow-export)"}" color="${stroke}" />`,
        labelMarkup,
      ].join("")
    })
    .join("")

  const nodesMarkup = trace.nodes
    .map((node) => {
      const graphNode = graph.nodes[node.id]
      if (!graphNode || !visibleNodeIds.has(node.id)) return ""

      const tone = getNodeTone(node)
      const isCurrent = graphNode.times.includes(currentStep)
      const displayValue = getNodeDisplayValue(node, graphNode.argsLabel)
      const displayLength = displayValue.length
      const borderColor =
        tone === "memoized"
          ? SVG_EXPORT_THEME.memoizedBorder
          : tone === "base"
            ? SVG_EXPORT_THEME.baseBorder
            : SVG_EXPORT_THEME.recursiveBorder
      const fontSize =
        displayLength <= 2
          ? nodeFontSize.large
          : displayLength === 3
            ? nodeFontSize.medium
            : nodeFontSize.small

      return [
        `<g data-recviz-node="true" data-node-tone="${tone}" transform="translate(${graphNode.coord[0]} ${graphNode.coord[1]})">`,
        `<circle r="${nodeDiameter / 2}" fill="${isCurrent ? SVG_EXPORT_THEME.currentNodeBackground : SVG_EXPORT_THEME.nodeBackground}" stroke="${borderColor}" stroke-width="${nodeBorderWidth}" />`,
        `<text x="0" y="0" text-anchor="middle" dominant-baseline="middle" font-family="ui-sans-serif, system-ui, sans-serif" font-weight="700" font-size="${fontSize}" fill="${isCurrent ? SVG_EXPORT_THEME.currentNodeText : SVG_EXPORT_THEME.nodeText}">${escapeXml(displayValue)}</text>`,
        `</g>`,
      ].join("")
    })
    .join("")

  return [
    header,
    `<svg xmlns="http://www.w3.org/2000/svg" width="${graph.bottomRight[0]}" height="${graph.bottomRight[1]}" viewBox="0 0 ${graph.bottomRight[0]} ${graph.bottomRight[1]}" fill="none">`,
    `<defs>${markers}</defs>`,
    `<rect data-recviz-background="true" width="${graph.bottomRight[0]}" height="${graph.bottomRight[1]}" fill="${SVG_EXPORT_THEME.background}" />`,
    edgesMarkup,
    nodesMarkup,
    `</svg>`,
    ``,
  ].join("\n")
}

export function escapeXml(value: string) {
  return value
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&apos;")
}
