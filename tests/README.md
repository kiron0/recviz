# Test Suite

This directory contains the dedicated Vitest suite for RecViz.

- `unit/`: pure logic tests for parsing, execution, tree construction, graph shaping, formatting, and template metadata.
- `integration/`: end-to-end logic tests that execute each built-in recursion template with its real default inputs and validate the resulting trace/tree/graph pipeline.
- `components/`: `jsdom`-based React interaction tests for UI behavior and container orchestration.
- `browser/`: Playwright coverage for real browser flows such as SVG export and download verification.

The current suite is intentionally centered on the core execution engine and visualization data pipeline because those are the highest-value features supported by the current dependency set.
