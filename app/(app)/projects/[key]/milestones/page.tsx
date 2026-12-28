"use client";

import { useState } from "react";
import { useParams } from "next/navigation";
import { ChevronDown, ChevronUp, Inbox, Plus, X } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { cn } from "@/lib/utils";
import { formatLocaleDate, faNumber, faPercent } from "@/lib/format";
import { useProjectStore } from "@/lib/project-store";
import { useI18n } from "@/lib/i18n/context";
import { JalaliDatePicker } from "@/components/ui/jalali-date-picker";
import {
  getIssueStatusLabel,
  getMilestoneStatusLabel,
  type Issue,
  type Milestone,
  type MilestoneStatus,
} from "@/components/features/types";

const STATUS_BADGE: Record<MilestoneStatus, string> = {
  completed: "bg-emerald-500/12 text-emerald-400 border-emerald-500/25",
  active: "bg-[var(--accent-pop-soft)] text-[#f16001] border-[var(--accent-pop-border)]",
  planned: "bg-white/[0.06] text-[var(--text-secondary)]",
};

function MilestoneCard({
  milestone,
  issues,
  expanded,
  onToggle,
  locale,
}: {
  milestone: Milestone;
  issues: Issue[];
  expanded: boolean;
  onToggle: () => void;
  locale: "fa" | "en";
}) {
  const isEn = locale === "en";
  const done = issues.filter((i) => i.status === "done").length;
  const pct = issues.length ? done / issues.length : 0;

  return (
    <div className="fd-card transition-all">
      <button
        type="button"
        onClick={onToggle}
        className="flex w-full flex-col gap-3 p-5 text-start cursor-pointer"
      >
        <div className="flex items-start justify-between gap-2">
          <div>
            <h3 className="text-[16px] font-semibold text-[var(--text-primary)]">
              {milestone.title}
            </h3>
            {milestone.description && (
              <p className="mt-1 text-[13px] leading-6 text-[var(--text-muted)]">
                {milestone.description}
              </p>
            )}
          </div>
          <Badge
            variant="secondary"
            className={cn("shrink-0", STATUS_BADGE[milestone.status])}
          >
            {getMilestoneStatusLabel(milestone.status, locale)}
          </Badge>
        </div>

        <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-[12.5px] text-[var(--text-secondary)] tabular-nums">
          <span>
            {isEn ? "Due: " : "سررسید: "}
            {milestone.targetDate ? formatLocaleDate(milestone.targetDate, locale) : "—"}
          </span>
          <span>{isEn ? `${issues.length} issues` : `${faNumber(issues.length)} ایشو`}</span>
          <span>{isEn ? `${done} completed` : `${faNumber(done)} انجام‌شده`}</span>
        </div>

        <div>
          <div className="flex items-center justify-between text-[12px] text-[var(--text-muted)]">
            <span>{isEn ? "Progress" : "پیشرفت"}</span>
            <span className="tabular-nums">
              {isEn ? `${Math.round(pct * 100)}%` : faPercent(pct)}
            </span>
          </div>
          <div className="mt-1.5 h-1.5 w-full overflow-hidden rounded-full bg-[#242424]">
            <div
              className="h-full rounded-full bg-gradient-to-r from-[#c10801] via-[#e85002] to-[#f16001] transition-[width] duration-300"
              style={{ width: `${Math.round(pct * 100)}%` }}
            />
          </div>
        </div>

        <span className="inline-flex items-center gap-1 text-[12px] text-[var(--primary)] font-medium">
          {expanded ? (
            <>
              {isEn ? "Hide" : "بستن"} <ChevronUp size={14} />
            </>
          ) : (
            <>
              {isEn
                ? `Show issues (${issues.length})`
                : `نمایش ایشوها (${faNumber(issues.length)})`}{" "}
              <ChevronDown size={14} />
            </>
          )}
        </span>
      </button>

      {expanded && (
        <div className="border-t border-[var(--border-hairline)] p-4">
          {issues.length === 0 ? (
            <p className="text-[13px] text-[var(--text-muted)]">
              {isEn
                ? "No issues linked to this milestone yet."
                : "هیچ ایشویی برای این مایلستون تعریف نشده است."}
            </p>
          ) : (
            <ul className="flex flex-col gap-2">
              {issues.map((i) => (
                <li
                  key={i.id}
                  className="fd-inner flex items-center justify-between p-2.5 text-[13px]"
                >
                  <div className="flex items-center gap-2 min-w-0">
                    <span className="font-mono text-[11px] text-[var(--text-muted)]" dir="ltr">
                      {i.key}
                    </span>
                    <span className="truncate text-[var(--text-primary)]">{i.title}</span>
                  </div>
                  <Badge variant="secondary" className="text-[10.5px] shrink-0">
                    {getIssueStatusLabel(i.status, locale)}
                  </Badge>
                </li>
              ))}
            </ul>
          )}
        </div>
      )}
    </div>
  );
}

export default function MilestonesPage() {
  const params = useParams<{ key?: string }>();
  const projectKey = (params?.key || "PM").toUpperCase();
  const { locale, dir } = useI18n();
  const isEn = locale === "en";

  const { milestones, issues, addMilestone } = useProjectStore();
  const [expandedId, setExpandedId] = useState<string | null>(null);
  const [createOpen, setCreateOpen] = useState(false);

  const [title, setTitle] = useState("");
  const [description, setDescription] = useState("");
  const [targetDate, setTargetDate] = useState("");
  const [status, setStatus] = useState<MilestoneStatus>("planned");

  const handleCreateMilestone = (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim()) return;

    const newMs: Milestone = {
      id: `ms-${Date.now()}`,
      title: title.trim(),
      description: description.trim() || undefined,
      targetDate: targetDate || undefined,
      status,
      order: milestones.length + 1,
    };

    addMilestone(newMs);
    setTitle("");
    setDescription("");
    setTargetDate("");
    setStatus("planned");
    setCreateOpen(false);
  };

  return (
    <div dir={dir} className="flex flex-col gap-5 pb-8">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-[20px] font-bold text-[var(--text-primary)]">
            {isEn ? `Milestones — ${projectKey}` : `مایلستون‌های پروژه ${projectKey}`}
          </h1>
          <p className="mt-1 text-[13px] text-[var(--text-muted)]">
            {isEn
              ? "Key delivery checkpoints and project targets"
              : "نقاط عطف و اهداف کلیدی تحویل پروژه"}
          </p>
        </div>
        <Button onClick={() => setCreateOpen(true)} className="gap-1.5">
          <Plus size={16} />
          {isEn ? "New Milestone" : "ساخت مایلستون"}
        </Button>
      </div>

      {milestones.length === 0 ? (
        <div className="fd-card flex flex-col items-center gap-4 border-dashed p-12 text-center">
          <span className="flex size-12 items-center justify-center rounded-full bg-white/[0.05] text-[var(--text-muted)]">
            <Inbox size={22} />
          </span>
          <div>
            <p className="font-semibold text-[var(--text-primary)]">
              {isEn ? "No milestones yet" : "مایلستونی یافت نشد"}
            </p>
            <p className="mt-1 text-[13px] text-[var(--text-muted)]">
              {isEn
                ? "Create your first project milestone to track key deliverables."
                : "اولین مایلستون پروژه را بسازید."}
            </p>
          </div>
          <Button size="sm" onClick={() => setCreateOpen(true)}>
            {isEn ? "Create Milestone" : "ساخت مایلستون جدید"}
          </Button>
        </div>
      ) : (
        <div className="grid gap-4 md:grid-cols-2">
          {milestones.map((m) => (
            <MilestoneCard
              key={m.id}
              milestone={m}
              issues={issues.filter((i) => i.milestoneId === m.id)}
              expanded={expandedId === m.id}
              onToggle={() => setExpandedId((cur) => (cur === m.id ? null : m.id))}
              locale={locale}
            />
          ))}
        </div>
      )}

      {/* Create Milestone Modal */}
      {createOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 backdrop-blur-md p-4"
          onClick={() => setCreateOpen(false)}
        >
          <div
            className="fd-card w-full max-w-[480px] border-[var(--border-strong)] p-6 shadow-2xl fd-page-in"
            onClick={(e) => e.stopPropagation()}
            dir={dir}
          >
            <div className="flex items-center justify-between border-b border-[var(--border-hairline)] pb-3">
              <h2 className="text-[17px] font-bold text-[var(--text-primary)]">
                {isEn ? "Create New Milestone" : "ساخت مایلستون جدید"}
              </h2>
              <button
                type="button"
                onClick={() => setCreateOpen(false)}
                className="fd-control p-1 text-[var(--text-muted)] hover:bg-white/[0.06] cursor-pointer"
              >
                <X size={18} />
              </button>
            </div>

            <form onSubmit={handleCreateMilestone} className="mt-4 space-y-4">
              <div>
                <label className="block text-[12.5px] font-medium text-[var(--text-secondary)] mb-1">
                  {isEn ? "Milestone Title" : "عنوان مایلستون"}{" "}
                  <span className="text-[var(--primary)]">*</span>
                </label>
                <Input
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                  placeholder={isEn ? "e.g. Public Beta Launch" : "مثال: انتشار نسخه بتا"}
                  autoFocus
                />
              </div>

              <div>
                <label className="block text-[12.5px] font-medium text-[var(--text-secondary)] mb-1">
                  {isEn ? "Description" : "توضیحات"}
                </label>
                <textarea
                  value={description}
                  onChange={(e) => setDescription(e.target.value)}
                  rows={2}
                  placeholder={
                    isEn ? "Key outcomes for this milestone..." : "اهداف کلیدی این مایلستون..."
                  }
                  className="fd-control w-full border border-[var(--border-hairline)] bg-[var(--bg-recessed)] p-2.5 text-[13px] text-[var(--text-primary)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--focus-ring)] resize-none"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <JalaliDatePicker
                  label={isEn ? "Target Date" : "تاریخ سررسید (شمسی)"}
                  value={targetDate}
                  onChange={setTargetDate}
                  placeholder={isEn ? "Select date" : "انتخاب تاریخ"}
                />
                <div>
                  <label className="block text-[12.5px] font-medium text-[var(--text-secondary)] mb-1">
                    {isEn ? "Status" : "وضعیت"}
                  </label>
                  <Select value={status} onValueChange={(v) => setStatus(v as MilestoneStatus)}>
                    <SelectTrigger className="w-full">
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="planned">
                        {getMilestoneStatusLabel("planned", locale)}
                      </SelectItem>
                      <SelectItem value="active">
                        {getMilestoneStatusLabel("active", locale)}
                      </SelectItem>
                      <SelectItem value="completed">
                        {getMilestoneStatusLabel("completed", locale)}
                      </SelectItem>
                    </SelectContent>
                  </Select>
                </div>
              </div>

              <div className="mt-6 flex justify-end gap-2 border-t border-[var(--border-hairline)] pt-4">
                <Button type="button" variant="outline" onClick={() => setCreateOpen(false)}>
                  {isEn ? "Cancel" : "انصراف"}
                </Button>
                <Button type="submit" className="gap-1.5" disabled={!title.trim()}>
                  <Plus size={16} />
                  {isEn ? "Create Milestone" : "ایجاد مایلستون"}
                </Button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
