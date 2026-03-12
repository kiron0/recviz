# RecViz Enhancement Backlog

Prioritized from the current codebase and product surface.

## Priority Guide

- `P1`: High impact, should be addressed first.
- `P2`: Important, but can follow after the core gaps are handled.
- `P3`: Nice-to-have improvements.

## Enhancement List

| Priority | Area | Enhancement | Why it matters |
| --- | --- | --- | --- |
| P2 | Learning workflow | Add side-by-side comparison mode for memoized vs non-memoized runs. | Memoization is a core concept in the UI, but users cannot directly compare trace size, depth, and runtime impact in one view. |
| P2 | Accessibility | Improve keyboard navigation and screen-reader support for the visualization canvas, node selection, and playback controls. | The main interaction model is still pointer-heavy, which limits usability and weakens accessibility coverage. |
| P2 | Mobile UX | Rework the visualize layout for smaller screens with collapsible panels and more touch-friendly controls. | The desktop-first three-column view works, but the visualization workflow likely becomes cramped on mobile. |
| P2 | Template depth | Expand built-in templates with recursion patterns such as merge sort, DFS/tree traversal, edit distance, and divide-and-conquer examples. | More examples increase the educational value and make the app useful across more coursework and interview prep scenarios. |
| P2 | State analysis | Add per-step call stack and memo table views alongside the tree. | The recursion tree is strong visually, but users still need better insight into stack state and cache evolution during execution. |
| P2 | Testing | Add focused tests for custom code persistence, error states, keyboard interaction, and mobile behavior. | The project already has decent test coverage, so the next gains should target the most fragile product flows. |
| P3 | Onboarding | Add guided walkthroughs or preset tours for first-time users. | The help modal explains the tool, but interactive onboarding would shorten the time to first useful run. |
| P3 | Export options | Expand export beyond SVG to include PNG and structured trace export. | Different users want different outputs for slides, docs, or offline analysis. |
| P3 | Insights | Add derived metrics such as branching factor, repeated-subproblem count, and memoization savings percentage. | These metrics would deepen the educational story without changing the core workflow. |
| P3 | Content | Add a lightweight docs/examples page with common recursion mistakes and best practices. | This would improve SEO and support users who need conceptual help before using the visualizer. |

## Suggested Execution Order

1. Comparison mode and deeper execution insights
2. Accessibility, mobile UX, and template expansion
3. Export, onboarding, and documentation polish
