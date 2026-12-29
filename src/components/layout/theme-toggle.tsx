"use client";

import { Moon, Sun } from "lucide-react";
import { Button } from "@/components/ui/button";
import { applyTheme } from "@/lib/preferences";

export function ThemeToggle() {
  return (
    <Button
      variant="ghost"
      size="icon"
      aria-label="Switch between light and dark mode"
      onClick={() =>
        applyTheme(document.documentElement.classList.contains("dark") ? "light" : "dark")
      }
    >
      <Moon className="size-5 dark:hidden" />
      <Sun className="hidden size-5 dark:block" />
    </Button>
  );
}
