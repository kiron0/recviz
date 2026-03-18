import Link from "next/link"
import {
  ArrowRight,
  BrainCircuit,
  Bug,
  CheckCircle2,
  Sparkles,
} from "lucide-react"

const infoCards = [
  {
    icon: Sparkles,
    title: "Start simple",
    description:
      "Factorial and Fibonacci are still the best first traces because the base cases are obvious and the tree shape is easy to verify.",
  },
  {
    icon: Bug,
    title: "Debug by state",
    description:
      "When recursion breaks, inspect the argument tuple for each node before reading more code. Wrong state almost always explains wrong output.",
  },
  {
    icon: CheckCircle2,
    title: "Compare before optimizing",
    description:
      "Plain vs memoized traces make the cost of repeated subproblems concrete and measurable.",
  },
]

export function InfoSection() {
  return (
    <section className="mx-auto flex w-full max-w-7xl flex-col gap-8 pt-28 pb-12 px-6 sm:px-8">
      <div className="space-y-5">
        <div className="bg-primary/10 text-primary inline-flex items-center gap-2 rounded-full px-3 py-1 text-sm font-medium">
          <BrainCircuit className="size-4" />
          Learn and practice
        </div>
        <div className="max-w-3xl space-y-4">
          <h1 className="text-4xl font-bold tracking-tight sm:text-5xl">
            Recursion examples, common mistakes, and practical habits
          </h1>
          <p className="text-muted-foreground text-lg leading-relaxed">
            Use this page as the fast reference before opening the visualizer:
            what a recursive state should represent, where bugs usually come
            from, and which examples show each pattern clearly.
          </p>
        </div>
        <div className="flex flex-wrap gap-3">
          <Link
            href="/visualize"
            className="bg-primary text-primary-foreground hover:bg-primary/90 inline-flex items-center gap-2 rounded-full px-5 py-3 text-sm font-medium transition-colors"
          >
            Open Visualizer
            <ArrowRight className="size-4" />
          </Link>
          <Link
            href="/"
            className="border-border/70 bg-card hover:bg-muted inline-flex items-center gap-2 rounded-full border px-5 py-3 text-sm font-medium transition-colors"
          >
            Back Home
          </Link>
        </div>
      </div>

      <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
        {infoCards.map((card) => (
          <div
            key={card.title}
            className="border-border/70 bg-card/60 rounded-2xl border p-5 shadow-sm"
          >
            <div className="bg-primary/10 text-primary mb-4 flex size-10 items-center justify-center rounded-xl">
              <card.icon className="size-5" />
            </div>
            <h2 className="text-lg font-semibold">{card.title}</h2>
            <p className="text-muted-foreground mt-2 text-sm leading-relaxed">
              {card.description}
            </p>
          </div>
        ))}
      </div>
    </section>
  )
}
