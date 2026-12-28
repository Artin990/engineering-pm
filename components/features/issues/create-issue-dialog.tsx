"use client";

import { useEffect, useState } from "react";
import { X, Plus, AlertCircle } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  ISSUE_PRIORITY_LABEL,
  ISSUE_TYPE_LABEL,
  getCycleStatusLabel,
  getIssueStatusLabel,
  type Issue,
  type IssuePriority,
  type IssueStatus,
  type IssueType,
} from "@/components/features/types";
import { useProjectStore } from "@/lib/project-store";
import { useI18n } from "@/lib/i18n/context";
import { JalaliDatePicker } from "@/components/ui/jalali-date-picker";

interface CreateIssueDialogProps {
  open: boolean;
  onClose: () => void;
  projectKey: string;
  onCreate: (newIssue: Issue) => void;
}

const TYPE_LABEL_EN: Record<IssueType, string> = {
  task: "Task",
  bug: "Bug",
  feature: "Feature",
  improvement: "Improvement",
  chore: "Chore",
  research: "Research",
};

const PRIORITY_LABEL_EN: Record<IssuePriority, string> = {
  urgent: "Urgent",
  high: "High",
  medium: "Medium",
  low: "Low",
  none: "None",
};

export function CreateIssueDialog({
  open,
  onClose,
  projectKey,
  onCreate,
}: CreateIssueDialogProps) {
  const { locale, dir } = useI18n();
  const isEn = locale === "en";
  const { members, milestones, cycles, issues } = useProjectStore();
  const [title, setTitle] = useState("");
  const [description, setDescription] = useState("");
  const [type, setType] = useState<IssueType>("feature");
  const [status, setStatus] = useState<IssueStatus>("todo");
  const [priority, setPriority] = useState<IssuePriority>("medium");
  const [estimate, setEstimate] = useState("3");
  const [assigneeId, setAssigneeId] = useState<string>("none");
  const [milestoneId, setMilestoneId] = useState<string>("none");
  const [cycleId, setCycleId] = useState<string>("none");
  const [dueDate, setDueDate] = useState("");
  const [error, setError] = useState("");

  const resetForm = () => {
    setTitle("");
    setDescription("");
    setType("feature");
    setStatus("todo");
    setPriority("medium");
    setEstimate("3");
    setAssigneeId("none");
    setMilestoneId("none");
    setCycleId("none");
    setDueDate("");
    setError("");
  };

  useEffect(() => {
    if (!open) {
      resetForm();
    }
  }, [open]);

  if (!open) return null;

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim()) {
      setError(isEn ? "Please enter an issue title." : "لطفاً عنوان ایشو را وارد کنید.");
      return;
    }

    const assignedMember = members.find((m) => m.id === assigneeId) || null;
    const randId =
      typeof crypto !== "undefined" && crypto.randomUUID
        ? crypto.randomUUID()
        : `00000000-0000-4000-8000-${Date.now().toString(16).padStart(12, "0")}`;

    const nextNum =
      issues && issues.length > 0
        ? Math.max(
            ...issues.map((i) => {
              const m = i.key.match(/-(\d+)$/);
              return m ? parseInt(m[1], 10) : 0;
            }),
            0
          ) + 1
        : 1;

    const newIssue: Issue = {
      id: randId,
      key: `${projectKey.toUpperCase()}-${nextNum}`,
      title: title.trim(),
      description: description.trim() || undefined,
      type,
      status,
      priority,
      estimate: Number(estimate) || 1,
      assignee: assignedMember,
      milestoneId: milestoneId !== "none" ? milestoneId : undefined,
      cycleId: cycleId !== "none" ? cycleId : undefined,
      dueDate: dueDate || undefined,
      labels: [
        {
          id: `lbl-${type}`,
          name: isEn ? TYPE_LABEL_EN[type] : ISSUE_TYPE_LABEL[type],
          color: type === "bug" ? "#ef4444" : type === "feature" ? "#e85002" : "#a7a7a7",
        },
      ],
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
      prCount: 0,
      prOpenCount: 0,
    };

    onCreate(newIssue);
    resetForm();
    onClose();
  };

  const statusKeys: IssueStatus[] = [
    "backlog",
    "todo",
    "in_progress",
    "in_review",
    "blocked",
    "done",
    "cancelled",
  ];

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 backdrop-blur-md p-4"
      onClick={onClose}
    >
      <div
        className="fd-card w-full max-w-[620px] border-[var(--border-strong)] p-6 shadow-2xl max-h-[90vh] overflow-y-auto fd-page-in"
        onClick={(e) => e.stopPropagation()}
        dir={dir}
      >
        {/* Header */}
        <div className="flex items-center justify-between border-b border-[var(--border-hairline)] pb-3.5">
          <div>
            <h2 className="text-[18px] font-bold text-[var(--text-primary)]">
              {isEn ? "Create New Issue" : "ایجاد ایشوی جدید"}
            </h2>
            <p className="text-[12.5px] text-[var(--text-muted)]">
              {isEn ? `Project ${projectKey.toUpperCase()}` : `پروژه ${projectKey.toUpperCase()}`}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="fd-control p-1.5 text-[var(--text-muted)] hover:bg-white/[0.06] hover:text-[var(--text-primary)] cursor-pointer"
          >
            <X size={18} />
          </button>
        </div>

        {error && (
          <div className="mt-4 fd-control flex items-center gap-2 bg-rose-500/10 border border-rose-500/25 p-3 text-[13px] text-rose-400">
            <AlertCircle size={16} />
            {error}
          </div>
        )}

        {/* Form */}
        <form onSubmit={handleSubmit} className="mt-4 space-y-4">
          <div>
            <label className="block text-[12.5px] font-medium text-[var(--text-secondary)] mb-1.5">
              {isEn ? "Issue Title" : "عنوان ایشو"}{" "}
              <span className="text-[var(--primary)]">*</span>
            </label>
            <Input
              value={title}
              onChange={(e) => {
                setTitle(e.target.value);
                if (error) setError("");
              }}
              placeholder={
                isEn
                  ? "e.g. Implement two-factor authentication"
                  : "مثال: پیاده‌سازی احراز هویت دومرحله‌ای"
              }
              autoFocus
              className="w-full"
            />
          </div>

          <div>
            <label className="block text-[12.5px] font-medium text-[var(--text-secondary)] mb-1.5">
              {isEn ? "Description & Details" : "توضیحات و جزئیات"}
            </label>
            <textarea
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              rows={3}
              placeholder={
                isEn
                  ? "Acceptance criteria, scope, or implementation notes..."
                  : "توضیحاتی در مورد وظیفه، معیار پذیرش، یا گام‌های اجرا..."
              }
              className="fd-control w-full border border-[var(--border-hairline)] bg-[var(--bg-recessed)] p-3 text-[13px] text-[var(--text-primary)] placeholder:text-[var(--text-muted)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--focus-ring)] resize-none"
            />
          </div>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
            <div>
              <label className="block text-[12px] font-medium text-[var(--text-muted)] mb-1">
                {isEn ? "Type" : "نوع کار"}
              </label>
              <Select value={type} onValueChange={(v) => setType(v as IssueType)}>
                <SelectTrigger className="w-full">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {(Object.keys(ISSUE_TYPE_LABEL) as IssueType[]).map((tKey) => (
                    <SelectItem key={tKey} value={tKey}>
                      {isEn ? TYPE_LABEL_EN[tKey] : ISSUE_TYPE_LABEL[tKey]}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>

            <div>
              <label className="block text-[12px] font-medium text-[var(--text-muted)] mb-1">
                {isEn ? "Priority" : "اولویت"}
              </label>
              <Select value={priority} onValueChange={(v) => setPriority(v as IssuePriority)}>
                <SelectTrigger className="w-full">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {(Object.keys(ISSUE_PRIORITY_LABEL) as IssuePriority[]).map((pKey) => (
                    <SelectItem key={pKey} value={pKey}>
                      {isEn ? PRIORITY_LABEL_EN[pKey] : ISSUE_PRIORITY_LABEL[pKey]}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>

            <div>
              <label className="block text-[12px] font-medium text-[var(--text-muted)] mb-1">
                {isEn ? "Initial Status" : "وضعیت اولیه"}
              </label>
              <Select value={status} onValueChange={(v) => setStatus(v as IssueStatus)}>
                <SelectTrigger className="w-full">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {statusKeys.map((sKey) => (
                    <SelectItem key={sKey} value={sKey}>
                      {getIssueStatusLabel(sKey, locale)}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
          </div>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
            <div>
              <label className="block text-[12px] font-medium text-[var(--text-muted)] mb-1">
                {isEn ? "Assignee" : "مسئول"}
              </label>
              <Select value={assigneeId} onValueChange={setAssigneeId}>
                <SelectTrigger className="w-full">
                  <SelectValue placeholder={isEn ? "Select assignee" : "انتخاب مسئول"} />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="none">{isEn ? "Unassigned" : "بدون مسئول"}</SelectItem>
                  {members.map((m) => (
                    <SelectItem key={m.id} value={m.id}>
                      {m.displayName}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>

            <div>
              <label className="block text-[12px] font-medium text-[var(--text-muted)] mb-1">
                {isEn ? "Story Points" : "تخمین (Story Points)"}
              </label>
              <Select value={estimate} onValueChange={setEstimate}>
                <SelectTrigger className="w-full">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {["1", "2", "3", "5", "8", "13", "21"].map((pt) => (
                    <SelectItem key={pt} value={pt}>
                      {isEn ? `${pt} pts` : `${pt} امتیاز`}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>

            <div>
              <JalaliDatePicker
                label={isEn ? "Due Date" : "تاریخ سررسید (شمسی)"}
                value={dueDate}
                onChange={setDueDate}
                placeholder={isEn ? "Select date" : "۱۴۰۵/۰۱/۱۵"}
              />
            </div>
          </div>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div>
              <label className="block text-[12px] font-medium text-[var(--text-muted)] mb-1">
                {isEn ? "Milestone" : "مایلستون"}
              </label>
              <Select value={milestoneId} onValueChange={setMilestoneId}>
                <SelectTrigger className="w-full">
                  <SelectValue placeholder={isEn ? "No milestone" : "بدون مایلستون"} />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="none">{isEn ? "No milestone" : "بدون مایلستون"}</SelectItem>
                  {milestones.map((ms) => (
                    <SelectItem key={ms.id} value={ms.id}>
                      {ms.title}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>

            <div>
              <label className="block text-[12px] font-medium text-[var(--text-muted)] mb-1">
                {isEn ? "Cycle (Sprint)" : "سایکل (اسپرینت)"}
              </label>
              <Select value={cycleId} onValueChange={setCycleId}>
                <SelectTrigger className="w-full">
                  <SelectValue placeholder={isEn ? "No cycle" : "بدون سایکل"} />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="none">{isEn ? "No cycle" : "بدون سایکل"}</SelectItem>
                  {cycles.map((c) => (
                    <SelectItem key={c.id} value={c.id}>
                      {c.name} ({getCycleStatusLabel(c.status, locale)})
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
          </div>

          <div className="mt-6 flex items-center justify-end gap-2 border-t border-[var(--border-hairline)] pt-4">
            <Button type="button" variant="outline" onClick={onClose}>
              {isEn ? "Cancel" : "انصراف"}
            </Button>
            <Button type="submit" className="gap-1.5">
              <Plus size={16} />
              {isEn ? "Create Issue" : "ایجاد ایشو"}
            </Button>
          </div>
        </form>
      </div>
    </div>
  );
}
