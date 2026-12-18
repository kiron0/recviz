<h1 align="center">RecViz</h1>

<p align="center">
  See how a recursive JavaScript function runs, one call at a time.
</p>

<p align="center">
  <a href="https://recviz.kiron.dev/visualize"><strong>Open the visualizer</strong></a>
  &nbsp;·&nbsp;
  <a href="https://recviz.kiron.dev/learn">Learn recursion</a>
</p>

![RecViz showing the recursive call tree for a Fibonacci example](docs/recviz.webp)

## Try Fibonacci

1. Open the visualizer and run the Fibonacci example.
2. Step through the calls. Select a node to inspect its arguments and return value.
3. Turn on memoization and run it again. Compare what happens when the same input appears twice.

RecViz runs the JavaScript in a browser Web Worker and turns the execution trace into a call tree. The [recursion lessons](https://recviz.kiron.dev/learn) are a good starting point if you’re new to base cases and recursive calls.

## Run locally

Install [Bun](https://bun.sh/), then run these commands from the repository root:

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
