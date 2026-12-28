"use client";

import { use, useState } from "react";
import {
  Bug,
  CircleDot,
  GitMerge,
  MessageSquare,
  Sparkles,
  UserPlus,
  Wrench,
  Layers,
  Activity as ActivityIcon,
} from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { formatLocaleDate, faRelativeTime } from "@/lib/format";
import { useProjectStore } from "@/lib/project-store";
import { useI18n } from "@/lib/i18n/context";
import type { ActivityEvent } from "@/components/features/types";

const VERB_ICON: Record<string, React.ReactNode> = {
  created: <CircleDot className="size-4 text-[var(--primary)]" />,
  updated: <Wrench className="size-4 text-[var(--text-muted)]" />,
  commented: <MessageSquare className="size-4 text-[var(--text-muted)]" />,
  assigned: <UserPlus className="size-4 text-emerald-500" />,
  merged: <GitMerge className="size-4 text-[#f16001]" />,
  opened: <Sparkles className="size-4 text-[#d9c3ab]" />,
  closed: <CircleDot className="size-4 text-rose-500" />,
  fixed: <Bug className="size-4 text-rose-400" />,
};

export default function ProjectActivityPage({
  params,
}: {
  params: Promise<{ key: string }>;
}) {
  const { key } = use(params);
  const { locale, dir } = useI18n();
  const isEn = locale === "en";
  const { activities, issues } = useProjectStore();
  const [filterKind, setFilterKind] = useState<"all" | "internal" | "github">("all");

  const computedActivities: ActivityEvent[] =
    activities.length > 0
      ? activities
      : issues.map((i) => ({
          id: `act-${i.id}`,
          kind: "internal" as const,
          verb: i.status === "done" ? "merged" : "created",
          entityType: "issue",
          actor: i.assignee || null,
          title: isEn
            ? `Issue ${i.key}: ${i.title} (${i.status === "done" ? "Completed" : "Created"})`
            : `ایشو ${i.key}: ${i.title} (${i.status === "done" ? "تکمیل شد" : "ثبت شد"})`,
          createdAt: i.updatedAt || i.createdAt || new Date().toISOString(),
        }));

  const filtered = computedActivities.filter((a) =>
    filterKind === "all" ? true : a.kind === filterKind
  );

  return (
    <section dir={dir} aria-label={isEn ? "Activity" : "فعالیت"} className="space-y-5 pb-8">
      <header className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-[20px] font-bold text-[var(--text-primary)]">
            {isEn ? `Activity Feed — ${key}` : `گزارش فعالیت — پروژه ${key}`}
          </h1>
          <p className="text-[13px] text-[var(--text-muted)] mt-1">
            {isEn
              ? "Live events, commits, issue updates, and project changes"
              : "رویدادهای زنده، کامیت‌ها، ایجاد ایشوها و تغییرات ساختار پروژه"}
          </p>
        </div>

        <div className="fd-control flex items-center gap-1 border border-[var(--border-hairline)] bg-[#0b0b0b] p-1">
          {[
            { id: "all" as const, label: isEn ? "All Events" : "همه رویدادها" },
            { id: "internal" as const, label: isEn ? "Workspace" : "رویدادهای داخلی" },
            { id: "github" as const, label: "GitHub" },
          ].map((tab) => (
            <button
              key={tab.id}
              type="button"
              onClick={() => setFilterKind(tab.id)}
              className={`fd-chip px-3 py-1 text-[12px] font-medium transition-colors cursor-pointer ${
                filterKind === tab.id
                  ? "bg-[#e85002] text-white font-semibold"
                  : "text-[var(--text-muted)] hover:text-[var(--text-primary)]"
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>
      </header>

      <Card>
        <CardHeader className="pb-3 border-b border-[var(--border-hairline)]">
          <CardTitle className="text-[15px] flex items-center gap-2">
            <ActivityIcon size={17} className="text-[var(--primary)]" />
            {isEn ? "Live Team Timeline" : "تایم‌لاین زنده فعالیت‌های تیم"}
          </CardTitle>
        </CardHeader>
        <CardContent className="pt-6">
          {filtered.length === 0 ? (
            <div className="fd-inner flex flex-col items-center justify-center py-12 px-4 text-center">
              <Layers className="size-10 text-[var(--text-muted)] mb-2.5 opacity-60" />
              <h3 className="text-[15px] font-semibold text-[var(--text-primary)]">
                {isEn ? "No activity recorded yet" : "هنوز فعالیتی ثبت نشده است"}
              </h3>
              <p className="text-[13px] text-[var(--text-muted)] mt-1 max-w-sm">
                {isEn
                  ? "Creating issues, updating statuses, starting cycles, or pushing commits will appear here live."
                  : "با ایجاد ایشوها، تغییر وضعیت تسک‌ها، ایجاد اسپرینت‌ها یا پوش کامیت‌های گیت‌هاب، رویدادها به صورت زنده در این بخش ثبت می‌شوند."}
              </p>
            </div>
          ) : (
            <ol className="relative space-y-5 border-s border-[var(--border-hairline)] ps-5 me-2">
              {filtered.map((a) => (
                <li key={a.id} className="relative">
                  <span className="absolute -start-[33px] top-[2px] flex size-7 items-center justify-center rounded-full border border-[var(--border-hairline)] bg-[var(--bg-recessed)]">
                    {VERB_ICON[a.verb] ?? <CircleDot className="size-4" />}
                  </span>
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="text-[13.5px] font-bold text-[var(--text-primary)]">
                      {a.actor?.displayName || a.actorLogin || (isEn ? "Developer" : "توسعه‌دهنده")}
                    </span>
                    <Badge
                      variant={a.kind === "github" ? "default" : "secondary"}
                      className="text-[10px] px-2 py-0.5"
                    >
                      {a.kind === "github" ? "GitHub" : isEn ? "Workspace" : "سیستم داخلی"}
                    </Badge>
                    <span className="text-[13px] text-[var(--text-secondary)]">
                      {a.title}
                    </span>
                  </div>
                  <div className="mt-1 flex items-center gap-2 text-[11px] text-[var(--text-muted)]">
                    {!isEn && (
                      <>
                        <span>{faRelativeTime(a.createdAt)}</span>
                        <span>•</span>
                      </>
                    )}
                    <span>{formatLocaleDate(a.createdAt, locale)}</span>
                  </div>
                </li>
              ))}
            </ol>
          )}
        </CardContent>
      </Card>
    </section>
  );
}
