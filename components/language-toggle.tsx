"use client";

import React from "react";
import { useI18n } from "@/lib/i18n/context";
import { Button } from "@/components/ui/button";
import { Languages } from "lucide-react";
import { useTransitionStore } from "@/lib/transition-store";

export function LanguageToggle({ className = "" }: { className?: string }) {
  const { locale, toggleLocale } = useI18n();
  const triggerRipple = useTransitionStore((s) => s.triggerRipple);

  return (
    <Button
      variant="ghost"
      size="sm"
      aria-label={locale === "fa" ? "تغییر زبان به انگلیسی" : "Switch language to Persian"}
      onClick={() => triggerRipple("lang", () => toggleLocale())}
      className={`relative flex items-center gap-1.5 px-3 h-9 text-xs font-semibold rounded-full transition-all duration-200 hover:bg-white/[0.08] border border-[var(--border-hairline)] bg-[var(--bg-card)] ${className}`}
      title={locale === "fa" ? "تغییر زبان به انگلیسی (English)" : "Switch to Persian (فارسی)"}
    >
      <Languages className="size-3.5 text-[var(--text-muted)]" />
      <span className="uppercase tracking-wider text-[11px] font-bold text-[var(--text-primary)]">
        {locale === "fa" ? "EN" : "فا"}
      </span>
    </Button>
  );
}
