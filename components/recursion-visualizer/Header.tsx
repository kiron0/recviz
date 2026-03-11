"use client"

import { useState } from "react"
import { HelpCircle as HelpIcon, Moon, Sun } from "lucide-react"
import { useTheme } from "next-themes"

import { Button } from "@/components/ui/button"

import { Help } from "./help"

export function Header() {
  const [showHelp, setShowHelp] = useState(false)
  const { resolvedTheme, setTheme } = useTheme()

  const toggleTheme = () => {
    setTheme(resolvedTheme === "dark" ? "light" : "dark")
  }

  const isDark = resolvedTheme === "dark"

  return (
    <>
      <header className="border-border bg-card border-b px-4 py-3 sm:px-6 sm:py-4">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div className="min-w-0">
            <h1 className="text-xl font-bold sm:text-2xl">
              Recursion Tree Visualizer
            </h1>
            <p className="text-muted-foreground mt-1 max-w-2xl text-sm">
              Understand recursive function execution through interactive
              visualization
            </p>
          </div>

          <div className="flex shrink-0 gap-2 self-start sm:self-auto">
            <Button
              onClick={() => setShowHelp(true)}
              variant="outline"
              size="sm"
              className="gap-2"
            >
              <HelpIcon className="h-4 w-4" />
              Help
            </Button>

            <Button
              onClick={toggleTheme}
              variant="outline"
              size="sm"
              aria-label={
                isDark ? "Switch to light theme" : "Switch to dark theme"
              }
            >
              <Sun className="hidden h-4 w-4 dark:block" />
              <Moon className="h-4 w-4 dark:hidden" />
            </Button>
          </div>
        </div>
      </header>

      <Help open={showHelp} onOpenChange={setShowHelp} />
    </>
  )
}
