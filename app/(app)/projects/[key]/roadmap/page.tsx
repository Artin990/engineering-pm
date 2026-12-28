"use client";

import { use } from "react";
import { CalendarDays, GitBranch, Map } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { cn } from "@/lib/utils";
import { formatLocaleDate, faNumber, faPercent } from "@/lib/format";
import { useProjectStore } from "@/lib/project-store";
import { useI18n } from "@/lib/i18n/context";
import {
  getCycleStatusLabel,
  getMilestoneStatusLabel,
} from "@/components/features/types";

const MILESTONE_DOT: Record<string, string> = {
  completed: "bg-emerald-500",
  active: "bg-[#e85002]",
  planned: "bg-[#646464]",
};

const CYCLE_BADGE: Record<string, string> = {
  completed: "bg-emerald-500/12 text-emerald-400",
  active: "bg-[var(--accent-pop-soft)] text-[#f16001]",
  planned: "bg-white/[0.06] text-[var(--text-secondary)]",
};

export default function RoadmapPage({
  params,
}: {
  params: Promise<{ key: string }>;
}) {
  const { key } = use(params);
  const { locale, dir } = useI18n();
  const isEn = locale === "en";
  const { milestones, cycles, issues } = useProjectStore();

  const sortedMilestones = [...milestones].sort((a, b) => a.order - b.order);

  const milestoneStats = sortedMilestones.map((m) => {
    const mIssues = issues.filter((i) => i.milestoneId === m.id);
    const done = mIssues.filter((i) => i.status === "done").length;
    return {
      milestone: m,
      total: mIssues.length,
      done,
      pct: mIssues.length ? done / mIssues.length : 0,
    };
  });

  const activeCycle = cycles.find((c) => c.status === "active");
  const allDates = [
    ...sortedMilestones.map((m) => m.targetDate).filter(Boolean),
    activeCycle?.startDate,
    activeCycle?.endDate,
  ]
    .filter(Boolean)
    .map((d) => new Date(d as string).getTime())
    .filter((t) => Number.isFinite(t));
  const timelineStart = allDates.length ? Math.min(...allDates) : Date.now();
  const timelineEnd = allDates.length ? Math.max(...allDates) : Date.now() + 86400000;
  const span = timelineEnd - timelineStart || 1;
  const pctOf = (d: string) => {
    const t = new Date(d).getTime();
    if (!Number.isFinite(t)) return 0;
    return Math.min(100, Math.max(0, ((t - timelineStart) / span) * 100));
  };

  const cycleIssues = (cycleId: string) =>
    issues.filter((i) => i.cycleId === cycleId);

  return (
    <div dir={dir} className="flex flex-col gap-5 pb-8">
      <div>
        <h1 className="text-[20px] font-bold text-[var(--text-primary)]">
          {isEn ? `Roadmap — ${key}` : `رودمپ — ${key}`}
        </h1>
        <p className="mt-1 text-[13px] text-[var(--text-muted)]">
          {isEn
            ? "Timeline overview of project milestones and sprint cycles"
            : `نمای زمانی مایلستون‌ها و سایکل‌های پروژه ${key}`}
        </p>
      </div>

      {sortedMilestones.length === 0 && cycles.length === 0 ? (
        <div className="fd-card flex flex-col items-center justify-center border-dashed p-12 text-center">
          <Map className="size-11 text-[var(--text-muted)] mb-3 opacity-60" />
          <h3 className="text-[16px] font-semibold text-[var(--text-primary)]">
            {isEn ? "Roadmap is empty" : "رودمپ پروژه هنوز شکل نگرفته است"}
          </h3>
          <p className="text-[13px] text-[var(--text-muted)] mt-1 max-w-sm">
            {isEn
              ? "Add your first milestone or sprint cycle to visualize the project timeline."
              : "با ساخت اولین سایکل یا مایلستون، تایم‌لاین بصری پروژه در این بخش ترسیم می‌شود."}
          </p>
        </div>
      ) : (
        <>
          {sortedMilestones.length > 0 && (
            <Card>
              <CardHeader>
                <CardTitle>{isEn ? "Milestone Timeline" : "تایم‌لاین مایلستون‌ها"}</CardTitle>
              </CardHeader>
              <CardContent>
                <div className="relative pt-10 pb-8">
                  {activeCycle && (
                    <div
                      className="absolute top-[28px] h-[10px] rounded-full bg-[var(--accent-pop-soft)] ring-1 ring-[var(--accent-pop-border)]"
                      style={{
                        insetInlineStart: `${pctOf(activeCycle.startDate)}%`,
                        width: `${Math.max(5, pctOf(activeCycle.endDate) - pctOf(activeCycle.startDate))}%`,
                      }}
                      title={`${isEn ? "Active cycle" : "سایکل جاری"}: ${activeCycle.name}`}
                    />
                  )}

                  <div className="absolute top-[32px] h-[3px] w-full rounded-full bg-[var(--border)]" />

                  <div className="relative flex justify-between">
                    {sortedMilestones.map((milestone, idx) => {
                      const pos = milestone.targetDate
                        ? Math.min(Math.max(pctOf(milestone.targetDate), 5), 95)
                        : (idx / (sortedMilestones.length - 1 || 1)) * 90 + 5;

                      return (
                        <div
                          key={milestone.id}
                          className="absolute flex flex-col items-center ltr:-translate-x-1/2 rtl:translate-x-1/2"
                          style={{ insetInlineStart: `${pos}%` }}
                        >
                          <span
                            className={cn(
                              "size-[14px] rounded-full border-2 border-[#121212] transition-transform hover:scale-125",
                              MILESTONE_DOT[milestone.status] ?? "bg-[#646464]"
                            )}
                          />
                          <span className="mt-1.5 text-[11px] text-[var(--text-muted)] whitespace-nowrap">
                            {milestone.targetDate
                              ? formatLocaleDate(milestone.targetDate, locale)
                              : "—"}
                          </span>
                          <span className="mt-0.5 max-w-[100px] truncate text-center text-[12px] font-medium text-[var(--text-primary)]">
                            {milestone.title}
                          </span>
                        </div>
                      );
                    })}
                  </div>
                </div>
              </CardContent>
            </Card>
          )}

          {milestoneStats.length > 0 && (
            <div className="flex flex-col gap-3">
              <h2 className="text-[15px] font-semibold text-[var(--text-primary)]">
                {isEn ? "Milestones" : "مایلستون‌ها"}
              </h2>
              <div className="grid gap-4 md:grid-cols-2">
                {milestoneStats.map(({ milestone, total, done, pct }) => (
                  <Card key={milestone.id}>
                    <CardHeader className="pb-2">
                      <div className="flex items-start justify-between gap-2">
                        <div className="flex items-center gap-2">
                          <span
                            className={cn(
                              "size-2.5 rounded-full",
                              MILESTONE_DOT[milestone.status] ?? "bg-[#646464]"
                            )}
                          />
                          <CardTitle className="text-[14.5px]">{milestone.title}</CardTitle>
                        </div>
                        <Badge variant="secondary" className="text-[11px]">
                          {getMilestoneStatusLabel(milestone.status, locale)}
                        </Badge>
                      </div>
                    </CardHeader>
                    <CardContent className="flex flex-col gap-3">
                      {milestone.description && (
                        <p className="text-[12.5px] text-[var(--text-muted)]">
                          {milestone.description}
                        </p>
                      )}
                      <div>
                        <div className="flex items-center justify-between text-[11.5px] text-[var(--text-muted)]">
                          <span>{isEn ? "Progress" : "پیشرفت"}</span>
                          <span className="tabular-nums">
                            {isEn ? `${Math.round(pct * 100)}%` : faPercent(pct)}
                          </span>
                        </div>
                        <div className="mt-1 h-1.5 w-full overflow-hidden rounded-full bg-[#242424]">
                          <div
                            className="h-full rounded-full bg-gradient-to-r from-[#c10801] via-[#e85002] to-[#f16001]"
                            style={{ width: `${Math.round(pct * 100)}%` }}
                          />
                        </div>
                      </div>
                      <div className="flex items-center justify-between text-[12px] text-[var(--text-secondary)]">
                        <span className="flex items-center gap-1.5">
                          <CalendarDays size={13} className="text-[var(--text-muted)]" />
                          {milestone.targetDate
                            ? formatLocaleDate(milestone.targetDate, locale)
                            : isEn
                              ? "No due date"
                              : "بدون تاریخ"}
                        </span>
                        <span className="tabular-nums">
                          {isEn
                            ? `${done} of ${total} issues`
                            : `${faNumber(done)} از ${faNumber(total)} ایشو`}
                        </span>
                      </div>
                    </CardContent>
                  </Card>
                ))}
              </div>
            </div>
          )}

          {cycles.length > 0 && (
            <div className="flex flex-col gap-3">
              <h2 className="text-[15px] font-semibold text-[var(--text-primary)]">
                {isEn ? "Cycles" : "سایکل‌ها"}
              </h2>
              <div className="flex flex-col gap-3">
                {cycles.map((cycle) => {
                  const cIssues = cycleIssues(cycle.id);
                  const doneIssues = cIssues.filter((i) => i.status === "done");
                  const progress = cIssues.length
                    ? doneIssues.length / cIssues.length
                    : cycle.progress ?? 0;

                  return (
                    <Card key={cycle.id}>
                      <CardHeader className="pb-2">
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <div className="flex items-center gap-2">
                            <GitBranch size={16} className="text-[var(--primary)]" />
                            <CardTitle className="text-[14.5px]">{cycle.name}</CardTitle>
                          </div>
                          <Badge
                            variant="secondary"
                            className={cn("text-[11px]", CYCLE_BADGE[cycle.status])}
                          >
                            {getCycleStatusLabel(cycle.status, locale)}
                          </Badge>
                        </div>
                      </CardHeader>
                      <CardContent className="flex flex-col gap-3">
                        <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-[12px] text-[var(--text-muted)]">
                          <span>
                            {formatLocaleDate(cycle.startDate, locale)} —{" "}
                            {formatLocaleDate(cycle.endDate, locale)}
                          </span>
                          {cycle.goal && (
                            <span className="text-[var(--text-secondary)]">
                              {isEn ? `Goal: ${cycle.goal}` : `هدف: ${cycle.goal}`}
                            </span>
                          )}
                          <span className="tabular-nums">
                            {isEn
                              ? `${cIssues.length} issues (${doneIssues.length} done)`
                              : `${faNumber(cIssues.length)} ایشو (${faNumber(doneIssues.length)} انجام‌شده)`}
                          </span>
                        </div>
                        <div className="h-1.5 w-full overflow-hidden rounded-full bg-[#242424]">
                          <div
                            className="h-full rounded-full bg-gradient-to-r from-[#c10801] via-[#e85002] to-[#f16001]"
                            style={{ width: `${Math.round(progress * 100)}%` }}
                          />
                        </div>
                      </CardContent>
                    </Card>
                  );
                })}
              </div>
            </div>
          )}
        </>
      )}
    </div>
  );
}
