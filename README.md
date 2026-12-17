# RecViz

RecViz draws the call tree of a recursive JavaScript function. Step through calls and return values, inspect the arguments at a node, or enable memoization to see which calls reuse an earlier result.

[Open the visualizer](https://recviz.kiron.dev/visualize) · [Learn recursion](https://recviz.kiron.dev/learn)

![The RecViz visualizer showing a Fibonacci call tree](docs/recviz.webp)

## Run locally

Install [Bun](https://bun.sh/) and run these commands from the repository root.

```sh
bun install
bun run dev
```

Open [localhost:3000/visualize](http://localhost:3000/visualize) and try the Fibonacci example. The browser uses a Web Worker to run the function and collect its execution trace.

## Check your changes

Use `bun run test` for unit tests, `bun run lint` for linting and `bun run build` for the production build.
