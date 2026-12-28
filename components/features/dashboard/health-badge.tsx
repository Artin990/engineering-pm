"use client";

import { Badge } from "@/components/ui/badge";
import { getProjectHealthLabel, type ProjectHealth } from "@/components/features/types";
import { useI18n } from "@/lib/i18n/context";

interface HealthBadgeProps {
  health: ProjectHealth;
  reason?: string;
}

const variantMap: Record<ProjectHealth, "success" | "warning" | "destructive" | "secondary"> = {
  on_track: "success",
  at_risk: "warning",
  off_track: "destructive",
  blocked: "secondary",
};

/**
 * Colour-coded health badge for project status (locale-aware FA/EN).
 */
export function HealthBadge({ health, reason }: HealthBadgeProps) {
  const { locale } = useI18n();
  return (
    <div className="flex items-center gap-[8px]">
      <Badge variant={variantMap[health]}>
        {getProjectHealthLabel(health, locale)}
      </Badge>
      {reason ? (
        <span className="text-[13px] text-[var(--text-muted)]">{reason}</span>
      ) : null}
    </div>
  );
}
