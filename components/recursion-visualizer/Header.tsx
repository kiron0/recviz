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
      <header className="border-b border-border bg-card px-6 py-4">
        <div className="flex items-center justify-between">
          <div>
            <h1 className="text-2xl font-bold">Recursion Tree Visualizer</h1>
            <p className="text-sm text-muted-foreground mt-1">
              Understand recursive function execution through interactive
              visualization
            </p>
          </div>

          <div className="flex gap-2">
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
