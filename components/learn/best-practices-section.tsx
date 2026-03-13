const BEST_PRACTICES = [
  {
    title: "Define the subproblem signature first",
    description:
      "Write down exactly what each function argument means. That makes repeated states and memoization keys obvious.",
  },
  {
    title: "Make base cases boring and explicit",
    description:
      "Keep base cases near the top of the function and return literal, easy-to-verify answers whenever possible.",
  },
  {
    title: "Check progress on every branch",
    description:
      "For each recursive call, confirm which argument shrinks and why that guarantees termination.",
  },
  {
    title: "Use the visualizer to compare traces",
    description:
      "Run a plain trace first, then memoized comparison. The delta in calls and repeated subproblems often explains the algorithm faster than code alone.",
  },
]

export function BestPracticesSection() {
  return (
    <section className="mx-auto w-full max-w-6xl py-8">
      <div className="mb-6 max-w-xl space-y-2">
        <h2 className="text-2xl font-semibold">Best practices</h2>
        <p className="text-muted-foreground">
          Use this checklist when writing new recursive functions or reviewing a
          trace.
        </p>
      </div>
      <div className="grid gap-4">
        {BEST_PRACTICES.map((item) => (
          <article
            key={item.title}
            className="border-border/70 bg-card/60 rounded-2xl border p-5 shadow-sm"
          >
            <h3 className="text-lg font-semibold">{item.title}</h3>
            <p className="text-muted-foreground mt-2 text-sm leading-relaxed">
              {item.description}
            </p>
          </article>
        ))}
      </div>
    </section>
  )
}

