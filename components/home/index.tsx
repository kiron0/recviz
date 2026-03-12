"use client"

import { CTA } from "@/components/home/cta"
import { FeaturesSection } from "@/components/home/features-section"
import { Footer } from "@/components/home/footer"
import { Hero } from "@/components/home/hero"
import { Navbar } from "@/components/home/navbar"
import { ScrollToTop } from "@/components/home/scroll-to-top"
import { ToolbarPreview } from "@/components/home/toolbar-preview"
import { InstallAppPrompt } from "@/components/install-app-prompt"

export function Home() {
  return (
    <div className="bg-background min-h-screen">
      <Navbar />
      <Hero />
      <ToolbarPreview />
      <FeaturesSection />
      <CTA />
      <Footer />
      <InstallAppPrompt />
      <ScrollToTop />
    </div>
  )
}
