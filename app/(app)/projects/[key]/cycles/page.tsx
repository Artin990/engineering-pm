"use client";

import { use, useState } from "react";
import { Plus, Rocket, X, Layers } from "lucide-react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { useProjectStore } from "@/lib/project-store";
import { useI18n } from "@/lib/i18n/context";
import {
  getCycleStatusLabel,
  type Cycle,
  type CycleStatus,
} from "@/components/features/types";
import { JalaliDatePicker } from "@/components/ui/jalali-date-picker";
import { formatLocaleDate, faNumber, faPercent } from "@/lib/format";

export default function CyclesPage({
  params,
}: {
  params: Promise<{ key: string }>;
}) {
  const { key } = use(params);
  const { locale, dir } = useI18n();
  const isEn = locale === "en";
  const { cycles, addCycle } = useProjectStore();
  const [createOpen, setCreateOpen] = useState(false);

  const [name, setName] = useState("");
  const [goal, setGoal] = useState("");
  const [startDate, setStartDate] = useState("");
  const [endDate, setEndDate] = useState("");
  const [status, setStatus] = useState<CycleStatus>("planned");

  const handleCreateCycle = (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim()) return;

    const newCycle: Cycle = {
      id: `c-${Date.now()}`,
      name: name.trim(),
      goal: goal.trim() || undefined,
      startDate: startDate || new Date().toISOString().slice(0, 10),
      endDate: endDate || new Date(Date.now() + 14 * 86400000).toISOString().slice(0, 10),
      status,
      progress: 0,
      totalEstimate: 0,
      doneEstimate: 0,
    };

    addCycle(newCycle);
    setName("");
    setGoal("");
    setStartDate("");
    setEndDate("");
    setStatus("planned");
    setCreateOpen(false);
  };

  return (
    <section dir={dir} aria-label={isEn ? "Cycles" : "سایکل‌ها"} className="space-y-5 pb-8">
      <header className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-[20px] font-bold text-[var(--text-primary)]">
            {isEn ? `Cycles (Sprints) — ${key}` : `سایکل‌ها (اسپرینت‌ها) — ${key}`}
          </h1>
          <p className="text-[13px] text-[var(--text-muted)] mt-1">
            {isEn
              ? "Iterative sprint planning, goals, and weighted progress tracking"
              : "برنامه‌ریزی دوره‌ای، اهداف اسپرینت و محاسبه پیشرفت وزنی"}
          </p>
        </div>
        <Button onClick={() => setCreateOpen(true)} className="gap-1.5">
          <Plus size={16} />
          {isEn ? "New Cycle" : "سایکل جدید"}
        </Button>
      </header>

      {cycles.length === 0 ? (
        <div className="fd-card flex flex-col items-center justify-center border-dashed p-12 text-center">
          <Layers className="size-11 text-[var(--text-muted)] mb-3 opacity-60" />
          <h3 className="text-[16px] font-semibold text-[var(--text-primary)]">
            {isEn ? "No cycles defined yet" : "هنوز سایکلی برای این پروژه تعریف نشده است"}
          </h3>
          <p className="text-[13px] text-[var(--text-muted)] mt-1 max-w-sm">
            {isEn
              ? "Create your first sprint cycle to plan deliverables and track velocity."
              : "می‌توانید اولین سایکل یا اسپرینت خود را برای برنامه‌ریزی و ارزیابی پیشرفت بسازید."}
          </p>
          <div className="mt-4">
            <Button size="sm" onClick={() => setCreateOpen(true)} className="gap-1.5">
              <Plus size={15} />
              {isEn ? "Create First Cycle" : "ایجاد اولین سایکل"}
            </Button>
          </div>
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
          {cycles.map((cycle) => (
            <Card key={cycle.id}>
              <CardHeader className="pb-3">
                <div className="flex items-center justify-between gap-2">
                  <CardTitle className="flex items-center gap-2 text-[16px]">
                    <Rocket size={16} className="text-[var(--primary)]" />
                    {cycle.name}
                  </CardTitle>
                  <Badge
                    variant={
                      cycle.status === "active"
                        ? "default"
                        : cycle.status === "completed"
                          ? "success"
                          : "secondary"
                    }
                    className="text-[11px]"
                  >
                    {getCycleStatusLabel(cycle.status, locale)}
                  </Badge>
                </div>
                <p className="text-[12.5px] text-[var(--text-muted)] mt-1">
                  {formatLocaleDate(cycle.startDate, locale)} {isEn ? "to" : "تا"}{" "}
                  {formatLocaleDate(cycle.endDate, locale)}
                </p>
                {cycle.goal && (
                  <p className="fd-inner text-[12.5px] text-[var(--text-secondary)] mt-2 p-2.5">
                    <strong>{isEn ? "Goal:" : "هدف:"}</strong> {cycle.goal}
                  </p>
                )}
              </CardHeader>
              <CardContent className="space-y-3">
                <div>
                  <div className="mb-1.5 flex items-center justify-between text-[12.5px]">
                    <span className="text-[var(--text-muted)]">
                      {isEn ? "Weighted Progress" : "پیشرفت وزنی اسپرینت"}
                    </span>
                    <span className="font-semibold tabular-nums">
                      {isEn
                        ? `${Math.round((cycle.progress ?? 0) * 100)}%`
                        : faPercent(cycle.progress ?? 0)}
                    </span>
                  </div>
                  <div className="h-2 w-full overflow-hidden rounded-full bg-[#222222]">
                    <div
                      className="h-full rounded-full bg-gradient-to-r from-[#c10801] via-[#e85002] to-[#f16001] transition-[width] duration-300"
                      style={{
                        width: `${Math.min(100, Math.max(0, (cycle.progress ?? 0) * 100))}%`,
                      }}
                    />
                  </div>
                </div>
                <div className="flex items-center justify-between text-[12.5px] text-[var(--text-muted)] border-t border-[var(--border-hairline)] pt-2.5 tabular-nums">
                  <span>
                    {isEn
                      ? `Points: ${cycle.doneEstimate ?? 0} of ${cycle.totalEstimate ?? 0}`
                      : `استوری‌پوینت: ${faNumber(cycle.doneEstimate ?? 0)} از ${faNumber(cycle.totalEstimate ?? 0)}`}
                  </span>
                  <span>
                    {isEn
                      ? `${Math.max(0, (cycle.totalEstimate ?? 0) - (cycle.doneEstimate ?? 0))} remaining`
                      : `${faNumber(Math.max(0, (cycle.totalEstimate ?? 0) - (cycle.doneEstimate ?? 0)))} باقی‌مانده`}
                  </span>
                </div>
              </CardContent>
            </Card>
          ))}
        </div>
      )}

      {/* Create Cycle Modal */}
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
                {isEn ? "Create New Cycle" : "ساخت سایکل جدید"}
              </h2>
              <button
                type="button"
                onClick={() => setCreateOpen(false)}
                className="fd-control p-1 text-[var(--text-muted)] hover:bg-white/[0.06] cursor-pointer"
              >
                <X size={18} />
              </button>
            </div>

            <form onSubmit={handleCreateCycle} className="mt-4 space-y-4">
              <div>
                <label className="block text-[12.5px] font-medium text-[var(--text-secondary)] mb-1">
                  {isEn ? "Cycle / Sprint Name" : "نام اسپرینت / سایکل"}{" "}
                  <span className="text-[var(--primary)]">*</span>
                </label>
                <Input
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder={isEn ? "e.g. Sprint 3" : "مثال: اسپرینت ۳"}
                  autoFocus
                />
              </div>

              <div>
                <label className="block text-[12.5px] font-medium text-[var(--text-secondary)] mb-1">
                  {isEn ? "Cycle Goal" : "هدف اصلی سایکل"}
                </label>
                <textarea
                  value={goal}
                  onChange={(e) => setGoal(e.target.value)}
                  rows={2}
                  placeholder={
                    isEn
                      ? "e.g. Deliver payment module and finalize QA"
                      : "مثال: تحویل ماژول پرداخت و تست‌های نهایی"
                  }
                  className="fd-control w-full border border-[var(--border-hairline)] bg-[var(--bg-recessed)] p-2.5 text-[13px] text-[var(--text-primary)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--focus-ring)] resize-none"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <JalaliDatePicker
                  label={isEn ? "Start Date" : "تاریخ شروع (شمسی)"}
                  value={startDate}
                  onChange={setStartDate}
                  placeholder={isEn ? "Select date" : "۱۴۰۵/۰۱/۰۱"}
                />
                <JalaliDatePicker
                  label={isEn ? "End Date" : "تاریخ پایان (شمسی)"}
                  value={endDate}
                  onChange={setEndDate}
                  placeholder={isEn ? "Select date" : "۱۴۰۵/۰۱/۱۵"}
                />
              </div>

              <div>
                <label className="block text-[12.5px] font-medium text-[var(--text-secondary)] mb-1">
                  {isEn ? "Initial Status" : "وضعیت اولیه"}
                </label>
                <Select value={status} onValueChange={(v) => setStatus(v as CycleStatus)}>
                  <SelectTrigger className="w-full">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="planned">{getCycleStatusLabel("planned", locale)}</SelectItem>
                    <SelectItem value="active">{getCycleStatusLabel("active", locale)}</SelectItem>
                    <SelectItem value="completed">{getCycleStatusLabel("completed", locale)}</SelectItem>
                  </SelectContent>
                </Select>
              </div>

              <div className="mt-6 flex justify-end gap-2 border-t border-[var(--border-hairline)] pt-4">
                <Button type="button" variant="outline" onClick={() => setCreateOpen(false)}>
                  {isEn ? "Cancel" : "انصراف"}
                </Button>
                <Button type="submit" className="gap-1.5" disabled={!name.trim()}>
                  <Plus size={16} />
                  {isEn ? "Create Cycle" : "ایجاد سایکل"}
                </Button>
              </div>
            </form>
          </div>
        </div>
      )}
    </section>
  );
}
