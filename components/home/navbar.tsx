"use client"

import * as React from "react"
import Link from "next/link"
import { Config } from "@/config"
import { RefreshCw } from "lucide-react"
import { motion } from "motion/react"

import { cn } from "@/lib/utils"
import { useAnchorScroll } from "@/hooks/use-anchor-scroll"
import { ThemeSwitcher } from "@/components/theme-switcher"

export function Navbar() {
  const [scrolled, setScrolled] = React.useState(false)

  const { scrollToId } = useAnchorScroll()

  React.useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 20)
    window.addEventListener("scroll", onScroll)
    return () => window.removeEventListener("scroll", onScroll)
  }, [])

  return (
    <motion.nav
      initial={{ clipPath: "inset(0 50% 0 50% round 999px)", scale: 0.96 }}
      animate={{ clipPath: "inset(0 0% 0 0% round 999px)", scale: 1 }}
      transition={{
        duration: 0.65,
        ease: [0.22, 1, 0.36, 1],
      }}
      className={cn(
        "fixed top-0 right-0 left-0 z-50 transition-all duration-300",
        scrolled
          ? "bg-background/70 shadow-sm backdrop-blur-xs"
          : "bg-transparent"
      )}
    >
      <div className="mx-auto flex h-16 w-full max-w-7xl items-center justify-between px-6 sm:px-8">
        <Link
          href="/"
          onClick={() => scrollToId("hero")}
          className="group flex items-center gap-2.5"
        >
          <div className="bg-primary/15 border-primary/20 group-hover:bg-primary/25 flex h-8 w-8 items-center justify-center rounded-lg border transition-colors">
            <RefreshCw className="text-primary size-4" />
          </div>
          <span className="text-lg font-bold tracking-tight">
            {Config.title}
          </span>
        </Link>
        <div className="flex items-center gap-3">
          <Link
            href="/learn"
            className="text-muted-foreground hover:text-foreground hidden text-sm font-medium transition-colors sm:inline-flex"
          >
            Learn
          </Link>
          <Link
            href="/visualize"
            className="bg-primary text-primary-foreground hover:bg-primary/90 inline-flex items-center rounded-full px-4 py-2 text-sm font-medium transition-colors"
          >
            Open App
          </Link>
          <ThemeSwitcher className="text-primary" />
        </div>
      </div>
    </motion.nav>
  )
}
