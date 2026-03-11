"use client";

import { DialogHelper } from "@/components/dialog-helper";

interface HelpProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
}

export function Help({ open, onOpenChange }: HelpProps) {
  return (
    <DialogHelper
      open={open}
      setOpen={onOpenChange}
      title="How to Use"
      description="Learn how to explore recursive execution, inspect nodes, and compare memoized runs."
      className="max-w-4xl"
    >
        <div className="space-y-4 text-sm">
          <section>
            <h3 className="mb-2 text-base font-semibold">Getting Started</h3>
            <p className="text-muted-foreground">
              Select a recursive algorithm from the template dropdown or write
              your own code. Set the parameters, choose your execution options,
              and click Execute to build the recursion tree.
            </p>
          </section>

          <section>
            <h3 className="mb-2 text-base font-semibold">
              Understanding the Visualization
            </h3>
            <ul className="list-inside list-disc space-y-2 text-muted-foreground">
              <li>
                <strong className="text-foreground">Blue highlighted nodes</strong>{" "}
                show the currently active call while stepping through execution
              </li>
              <li>
                <strong className="text-foreground">Standard nodes</strong>{" "}
                represent regular recursive calls
              </li>
              <li>
                <strong className="text-foreground">Base-case nodes</strong>{" "}
                represent base cases (recursion terminators)
              </li>
              <li>
                <strong className="text-foreground">Green nodes</strong>{" "}
                represent memoized values (cached results)
              </li>
              <li>
                <strong className="text-foreground">Node tooltips</strong> show
                the call signature and current return value or pending state
              </li>
            </ul>
          </section>

          <section>
            <h3 className="mb-2 text-base font-semibold">Options</h3>
            <ul className="list-inside list-disc space-y-2 text-muted-foreground">
              <li>
                <strong className="text-foreground">Enable step-by-step animation</strong>{" "}
                auto-plays the execution trace one step at a time
              </li>
              <li>
                <strong className="text-foreground">Animation off</strong> jumps
                straight to the completed execution state without playing the trace
              </li>
              <li>
                <strong className="text-foreground">Enable memoization</strong>{" "}
                caches repeated calls so overlapping subproblems are reused
              </li>
              <li>
                <strong className="text-foreground">Animation speed</strong>{" "}
                controls how quickly the trace advances when animation is enabled
              </li>
            </ul>
          </section>

          <section>
            <h3 className="mb-2 text-base font-semibold">
              Execution Navigation
            </h3>
            <ul className="list-inside list-disc space-y-2 text-muted-foreground">
              <li>
                <strong className="text-foreground">First / Previous / Next / Last</strong>{" "}
                buttons move through the execution timeline
              </li>
              <li>
                <strong className="text-foreground">Step slider</strong> lets
                you jump to any execution point directly
              </li>
              <li>
                <strong className="text-foreground">Status text</strong> shows
                the current event log and total operations needed for the run
              </li>
            </ul>
          </section>

          <section>
            <h3 className="mb-2 text-base font-semibold">
              Canvas Interactions
            </h3>
            <ul className="list-inside list-disc space-y-2 text-muted-foreground">
              <li>
                <strong className="text-foreground">Mouse wheel</strong> zooms
                the tree on desktop
              </li>
              <li>
                <strong className="text-foreground">Drag</strong> pans the tree
                around the stage
              </li>
              <li>
                <strong className="text-foreground">Pinch</strong> zooms on touch devices
              </li>
              <li>
                <strong className="text-foreground">Click Node</strong> - View
                detailed node information
              </li>
            </ul>
          </section>

          <section>
            <h3 className="mb-2 text-base font-semibold">Stats and Details</h3>
            <p className="text-muted-foreground">
              The right sidebar shows execution stats such as total calls,
              memo hits, depth, execution time, and final result. Selecting a
              node reveals its arguments, return value, depth, execution order,
              child calls, and status.
            </p>
          </section>

          <section>
            <h3 className="mb-2 text-base font-semibold">
              Writing Custom Code
            </h3>
            <p className="text-muted-foreground">
              Write JavaScript recursive functions. The visualizer will
              automatically trace all function calls, including nested
              recursions. Make sure your function handles base cases to
              prevent infinite recursion. You can also switch between light and
              dark theme from the header while exploring the visualization.
            </p>
          </section>
        </div>
    </DialogHelper>
  );
}
