import {
  Layers,
  MousePointer,
  Move,
  Pencil,
  PenTool,
  Settings,
  Zap,
} from "lucide-react"

import type { DemoSeedEdge, DemoSeedNode } from "@/types/graph"
import type { HomeFeature, HomeToolbarPreviewMode } from "@/types/home"

export const HOME_FEATURES: HomeFeature[] = [
  {
    icon: Zap,
    title: "Step-by-step execution",
    description:
      "Play through every recursive call in order, so you can see exactly how the recursion unfolds over time.",
  },
  {
    icon: PenTool,
    title: "Templates & custom code",
    description:
      "Start from curated recursion templates or write your own JavaScript function and parameters directly in the editor.",
  },
  {
    icon: Layers,
    title: "Memoization insights",
    description:
      "Toggle memoization on and off to compare total calls, memo hits, and performance for overlapping subproblems.",
  },
  {
    icon: MousePointer,
    title: "Interactive recursion tree",
    description:
      "Pan, zoom, and click nodes in the recursion tree to inspect arguments, depth, and return values.",
  },
  {
    icon: Pencil,
    title: "Execution stats & details",
    description:
      "See total calls, depth, execution time, and final result, plus rich node details in the sidebar.",
  },
]

export const HOME_DEMO_NODES: DemoSeedNode[] = [
  { id: 0, x: 260, y: 55, label: "f(n)" },
  { id: 1, x: 120, y: 130, label: "f(n-1)" },
  { id: 2, x: 260, y: 130, label: "f(n-2)" },
  { id: 3, x: 400, y: 130, label: "f(n-3)" },
  { id: 4, x: 120, y: 215, label: "f(n-2)" },
  { id: 5, x: 260, y: 215, label: "f(n-3)" },
  { id: 6, x: 400, y: 215, label: "f(n-4)" },
  { id: 7, x: 260, y: 300, label: "base" },
]

export const HOME_DEMO_EDGES: DemoSeedEdge[] = [
  { from: 0, to: 1, label: "recurse" },
  { from: 0, to: 2, label: "recurse" },
  { from: 0, to: 3, label: "recurse" },
  { from: 1, to: 4, label: "split" },
  { from: 2, to: 5, label: "split" },
  { from: 3, to: 6, label: "split" },
  { from: 4, to: 7, label: "return" },
  { from: 5, to: 7, label: "return" },
  { from: 6, to: 7, label: "return" },
]

export const HOME_TOOLBAR_PREVIEW_MODES: HomeToolbarPreviewMode[] = [
  { icon: Move, label: "Step-by-step", active: true },
  { icon: Zap, label: "Memoization", active: false },
  { icon: Settings, label: "Theme", active: false },
  { icon: MousePointer, label: "Help", active: false },
  { icon: Layers, label: "Stats", active: false },
]
