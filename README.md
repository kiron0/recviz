<p align="center">
  <img src="public/apple-touch-icon.png" width="64" height="64" alt="">
</p>

<h1 align="center">RecViz</h1>

<p align="center">
  <strong>See JavaScript recursion as a call tree.</strong><br>
  Step through calls, inspect return values, and see what memoization skips.
</p>

<p align="center">
  <a href="https://recviz.kiron.dev/visualize"><strong>Open the visualizer</strong></a>
  &nbsp;·&nbsp;
  <a href="https://recviz.kiron.dev/learn">Learn recursion</a>
  &nbsp;·&nbsp;
  <a href="#run-locally">Run locally</a>
</p>

<p align="center">
  <a href="https://recviz.kiron.dev/visualize">
    <img src="docs/recviz.webp" alt="The RecViz visualizer showing a Fibonacci call tree">
  </a>
</p>

## Try it with Fibonacci

1. [Open RecViz](https://recviz.kiron.dev/visualize) and run the Fibonacci example.
2. Step through the call tree. Select a node to see which arguments went in and what value came back.
3. Turn on memoization and run it again. Watch where RecViz reuses a result instead of tracing the same calls twice.

New to recursion? The [lessons](https://recviz.kiron.dev/learn) explain base cases and recursive calls. In the visualizer, a browser Web Worker runs the JavaScript and collects the trace used to draw the tree.

## Run locally

Install [Bun](https://bun.sh/), then run these from the repository root:

```sh
bun install
bun run dev
```

Open [localhost:3000/visualize](http://localhost:3000/visualize).

## Check your changes

```sh
bun run test
bun run lint
bun run build
```
