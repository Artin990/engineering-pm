"use client";

import { useEffect, useState } from "react";
import { useTheme } from "next-themes";
import { Moon, Sun } from "lucide-react";
import { Button } from "@/components/ui/button";
import { useTransitionStore } from "@/lib/transition-store";

/**
 * سوییچ Dark/Light همراه با انیمیشن موج دایره‌ای از مرکز صفحه.
 */
export function ThemeToggle() {
  const { resolvedTheme, setTheme } = useTheme();
  const triggerRipple = useTransitionStore((s) => s.triggerRipple);
  const [mounted, setMounted] = useState(false);

  useEffect(() => {
    setMounted(true);
  }, []);

  const isDark = mounted && resolvedTheme === "dark";

  return (
    <Button
      variant="ghost"
      size="icon"
      aria-label={mounted ? (isDark ? "حالت روشن" : "حالت تیره") : "تغییر تم"}
      onClick={() => triggerRipple("theme", () => setTheme(isDark ? "light" : "dark"))}
      className="rounded-full transition-colors duration-200"
    >
      <Sun className="size-4 rotate-0 scale-100 transition-transform duration-300 dark:-rotate-90 dark:scale-0" />
      <Moon className="absolute size-4 rotate-90 scale-0 transition-transform duration-300 dark:rotate-0 dark:scale-100" />
    </Button>
  );
}
