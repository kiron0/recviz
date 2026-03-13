const MISTAKES = [
  {
    title: "Missing or weak base cases",
    description:
      "If a stopping condition does not catch every terminating branch, recursion runs until the step limit or stack fails.",
  },
  {
    title: "Arguments that do not shrink",
    description:
      "Every recursive call must move toward a smaller or simpler state. If the state does not change, the tree never converges.",
  },
  {
    title: "Forgetting to return recursive results",
    description:
      "Calling the recursive branch without returning or combining its value leaves parent frames with undefined or stale output.",
  },
  {
    title: "Using mutable shared state carelessly",
    description:
      "Mutating arrays or globals across branches can hide bugs because sibling calls observe the same changing data.",
  },
]

export function MistakesSection() {
  return (
    <section className="mx-auto w-full max-w-6xl py-8">
      <div className="mb-6 max-w-xl space-y-2">
        <h2 className="text-2xl font-semibold">Common recursion mistakes</h2>
        <p className="text-muted-foreground">
          The most common failure modes in recursion traces—check these first
          when the output doesn&apos;t make sense.
        </p>
      </div>
      <div className="grid gap-4">
        {MISTAKES.map((item) => (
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
