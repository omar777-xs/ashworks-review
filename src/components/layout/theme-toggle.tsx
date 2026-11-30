"use client";

import { Moon, Sun } from "lucide-react";
import { useTranslations } from "next-intl";
import { Button } from "@/components/ui/button";

/** Flips light/dark on <html> and remembers it in a cookie (no database, no flash). */
export function ThemeToggle() {
  const t = useTranslations("Common");

  function toggle() {
    const dark = document.documentElement.classList.toggle("dark");
    document.cookie = `theme=${dark ? "dark" : "light"}; path=/; max-age=31536000; samesite=lax`;
  }

  return (
    <Button
      type="button"
      variant="ghost"
      size="sm"
      onClick={toggle}
      className="justify-start gap-2 px-3"
    >
      <Sun className="size-4 dark:hidden" aria-hidden />
      <Moon className="hidden size-4 dark:block" aria-hidden />
      <span className="rail-label dark:hidden">{t("darkMode")}</span>
      <span className="rail-label hidden dark:inline">{t("lightMode")}</span>
    </Button>
  );
}
