import { Sparkles } from "lucide-react"

import { MonacoCodeEditor } from "@/components/ui/monaco-code-editor"

const EXAMPLES = [
  {
    title: "Fibonacci",
    summary:
      "Classic overlapping-subproblem recursion for learning call trees.",
    code: `function fibonacci(n) {
  if (n <= 1) return n
  return fibonacci(n - 1) + fibonacci(n - 2)
}`,
    focus:
      "Compare memoized and plain runs to see repeated subproblems collapse.",
  },
  {
    title: "Factorial",
    summary:
      "A clean single-branch recursion that makes base cases easy to inspect.",
    code: `function factorial(n) {
  if (n <= 1) return 1
  return n * factorial(n - 1)
}`,
    focus: "Use it to verify termination, return flow, and stack depth.",
  },
  {
    title: "Edit Distance",
    summary:
      "A richer two-index recursion with branching and memoization value.",
    code: `function editDistance(i, j) {
  if (i == source.length) return target.length - j
  if (j == target.length) return source.length - i
  if (source[i] == target[j]) return editDistance(i + 1, j + 1)
  return 1 + Math.min(
    editDistance(i + 1, j),
    editDistance(i, j + 1),
    editDistance(i + 1, j + 1)
  )
}`,
    focus:
      "Inspect repeated states and then turn on memoization to measure savings.",
  },
  {
    title: "Binary Search",
    summary:
      "A divide-and-conquer recursion where each call sharply shrinks the search space.",
    code: `function binarySearch(left, right, target) {
  if (left > right) return -1

  const mid = Math.floor((left + right) / 2)
  if (values[mid] === target) return mid

  if (target < values[mid])
    return binarySearch(left, mid - 1, target)

  return binarySearch(mid + 1, right, target)
}`,
    focus:
      "Use it to verify termination, midpoint updates, and how a recursion can stay narrow while still being efficient.",
  },
]

export function ExamplesSection() {
  return (
    <section className="mx-auto w-full max-w-7xl px-6 py-8 sm:px-8">
      <div className="mb-6 max-w-2xl space-y-2">
        <h2 className="text-2xl font-semibold">Example templates</h2>
        <p className="text-muted-foreground">
          Four solid starting points when you want to inspect a different flavor
          of recursion.
        </p>
      </div>
      <div className="grid gap-4 md:grid-cols-2">
        {EXAMPLES.map((example) => (
          <article
            key={example.title}
            className="border-border/70 bg-card/60 rounded-2xl border p-5 shadow-sm"
          >
            <div className="mb-3 space-y-2">
              <div className="text-primary inline-flex items-center gap-2 text-sm font-medium">
                <Sparkles className="size-4" />
                <span>{example.title}</span>
              </div>
              <p className="text-muted-foreground text-sm leading-relaxed">
                {example.summary}
              </p>
            </div>
            <MonacoCodeEditor
              value={example.code}
              language="javascript"
              height="150px"
              readOnly
              ariaLabel={`${example.title} example code`}
              className="border-border/60 bg-muted/60 border"
              options={{
                lineNumbers: "on",
                renderLineHighlight: "none",
                padding: { top: 12, bottom: 12 },
                domReadOnly: true,
              }}
            />
            <p className="text-muted-foreground mt-4 text-sm leading-relaxed">
              <span className="text-foreground font-medium">
                What to inspect:
              </span>{" "}
              {example.focus}
            </p>
          </article>
        ))}
      </div>
    </section>
  )
}
