"use client"

import { Footer } from "@/components/home/footer"
import { Navbar } from "@/components/home/navbar"
import { BestPracticesSection } from "@/components/learn/best-practices-section"
import { ExamplesSection } from "@/components/learn/examples-section"
import { InfoSection } from "@/components/learn/info-section"
import { MistakesSection } from "@/components/learn/mistakes-section"
import { ScrollReveal } from "@/components/scroll-reveal"

export function Learn() {
  return (
    <div className="bg-background min-h-screen">
      <Navbar />
      <main id="main-content" className="px-6 pb-20 sm:px-8">
        <ScrollReveal y={28}>
          <InfoSection />
        </ScrollReveal>

        <ScrollReveal delay={0.08} y={28}>
          <ExamplesSection />
        </ScrollReveal>

        <ScrollReveal delay={0.12} y={28}>
          <section className="mx-auto grid w-full max-w-7xl gap-8 px-6 py-8 sm:px-8 lg:grid-cols-2">
            <MistakesSection />
            <BestPracticesSection />
          </section>
        </ScrollReveal>

        <ScrollReveal delay={0.16} y={28}>
          <section className="mx-auto w-full max-w-7xl px-6 py-8 sm:px-8">
            <div className="border-border/70 from-primary/10 via-background to-primary/5 rounded-3xl border bg-linear-to-r p-6 sm:p-8">
              <div className="max-w-2xl space-y-3">
                <h2 className="text-2xl font-semibold">
                  A quick workflow that works
                </h2>
                <p className="text-muted-foreground leading-relaxed">
                  Pick a template, run it with a small input, inspect the base
                  cases, then step through one branch until the return value
                  bubbles back up. If the tree looks repetitive, run the
                  memoized comparison and inspect the derived insights panel for
                  repeated subproblems and savings.
                </p>
              </div>
            </div>
          </section>
        </ScrollReveal>
      </main>
      <Footer />
    </div>
  )
}
