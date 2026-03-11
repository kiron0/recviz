"use client";

import { Button } from "@/components/ui/button";
import { useTheme } from "next-themes";
import { HelpCircle as HelpIcon, Moon, Sun } from "lucide-react";
import { useEffect, useState } from "react";
import { Help } from "./Help";

export function Header() {
  const [showHelp, setShowHelp] = useState(false);
  const [mounted, setMounted] = useState(false);
  const { resolvedTheme, setTheme } = useTheme();

  useEffect(() => {
    setMounted(true);
  }, []);

  const toggleTheme = () => {
    setTheme(resolvedTheme === "dark" ? "light" : "dark");
  };

  const isDark = mounted && resolvedTheme === "dark";

  return (
    <>
      <header className="border-b border-border bg-card px-4 py-3 sm:px-6 sm:py-4">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div className="min-w-0">
            <h1 className="text-xl font-bold sm:text-2xl">Recursion Tree Visualizer</h1>
            <p className="mt-1 max-w-2xl text-sm text-muted-foreground">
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
              <HelpIcon className="w-4 h-4" />
              Help
            </Button>

            <Button
              onClick={toggleTheme}
              variant="outline"
              size="sm"
              className="p-0 w-10 h-10"
              aria-label={isDark ? "Switch to light theme" : "Switch to dark theme"}
            >
              {isDark ? (
                <Sun className="w-4 h-4" />
              ) : (
                <Moon className="w-4 h-4" />
              )}
            </Button>
          </div>
        </div>
      </header>

      {showHelp && <Help onClose={() => setShowHelp(false)} />}
    </>
  );
}
