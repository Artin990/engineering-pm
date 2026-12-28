"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { useParams } from "next/navigation";
import { Plus, Search, SortAsc, UserCheck, AlertCircle, Check, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { Input } from "@/components/ui/input";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Skeleton } from "@/components/ui/skeleton";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { cn } from "@/lib/utils";
import { faNumber } from "@/lib/format";
import { useUserRole } from "@/lib/role-context";
import { useProjectStore } from "@/lib/project-store";
import { useI18n } from "@/lib/i18n/context";
import {
  ISSUE_PRIORITY_LABEL,
  getIssueStatusLabel,
  type Issue,
  type IssuePriority,
  type IssueStatus,
} from "@/components/features/types";
import { IssuesTable } from "@/components/features/issues/issues-table";
import { IssuesBoard } from "@/components/features/issues/issues-board";
import { IssueDetailPanel } from "@/components/features/issues/issue-detail-panel";
import { CreateIssueDialog } from "@/components/features/issues/create-issue-dialog";

type SortField = "updatedAt" | "priority" | "estimate" | "dueDate";

const SORT_LABELS: Record<SortField, string> = {
  updatedAt: "آخرین به‌روزرسانی",
  priority: "اولویت",
  estimate: "تخمین",
  dueDate: "سررسید",
};

const PRIORITY_ORDER: IssuePriority[] = ["urgent", "high", "medium", "low", "none"];

const ALL_STATUSES: IssueStatus[] = [
  "backlog",
  "todo",
  "in_progress",
  "in_review",
  "blocked",
  "done",
  "cancelled",
];

export default function IssuesPage() {
  const params = useParams<{ key: string }>();
  const projectKey = (params?.key || "PM").toUpperCase();

  const { isAdmin, profile } = useUserRole();
  const { locale, dir } = useI18n();
  const isEn = locale === "en";
  const { issues, addIssue, updateIssue, deleteIssue } = useProjectStore();

  const sortLabels: Record<SortField, string> = isEn
    ? {
        updatedAt: "Last Updated",
        priority: "Priority",
        estimate: "Estimate",
        dueDate: "Due Date",
      }
    : SORT_LABELS;

  const priorityLabel = (p: IssuePriority) => {
    if (!isEn) return ISSUE_PRIORITY_LABEL[p];
    const map: Record<IssuePriority, string> = {
      urgent: "Urgent",
      high: "High",
      medium: "Medium",
      low: "Low",
      none: "None",
    };
    return map[p];
  };

  const [view, setView] = useState("board");
  const [scopeFilter, setScopeFilter] = useState<"all" | "my">("all");
  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState<string>("all");
  const [priorityFilter, setPriorityFilter] = useState<string>("all");
  const [sortField, setSortField] = useState<SortField>("updatedAt");
  const [createOpen, setCreateOpen] = useState(false);
  const [requestModalOpen, setRequestModalOpen] = useState(false);
  const [requestSubmitted, setRequestSubmitted] = useState(false);
  const [requestType, setRequestType] = useState<"blocker" | "help" | "review">("blocker");
  const [requestText, setRequestText] = useState("");
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const selected = useMemo(
    () => (selectedId ? issues.find((i) => i.id === selectedId) ?? null : null),
    [selectedId, issues]
  );

  const searchRef = useRef<HTMLInputElement>(null);

  // Handle status changes (drag and drop or menu)
  const handleStatusChange = (issueId: string, nextStatus: IssueStatus) => {
    // Normal members cannot move to done/cancelled, nor move cards out of review
    if (!isAdmin && (nextStatus === "done" || nextStatus === "cancelled")) {
      return;
    }
    const current = issues?.find((i) => i.id === issueId);
    if (!isAdmin && current && (current.status === "in_review" || current.status === "done" || current.status === "cancelled")) {
      return;
    }

    updateIssue(issueId, { status: nextStatus });
  };

  // Handle creating a new issue
  const handleCreate = (newIssue: Issue) => {
    addIssue(newIssue);
  };

  // Handle deleting an issue
  const handleDeleteIssue = (issueId: string) => {
    deleteIssue(issueId);
    if (selectedId === issueId) {
      setSelectedId(null);
    }
  };

  // Handle Request Submission (creates a real blocker/support issue in the project store)
  const handleRequestSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!requestText.trim()) return;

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

    const typeTitleMap = {
      blocker: "گزارش مانع (Blocker)",
      help: "درخواست پشتیبانی",
      review: "درخواست بازبینی",
    };

    const reqId =
      typeof crypto !== "undefined" && crypto.randomUUID
        ? crypto.randomUUID()
        : `00000000-0000-4000-8000-${Date.now().toString(16).padStart(12, "0")}`;

    addIssue({
      id: reqId,
      key: `${projectKey}-${nextNum}`,
      title: `[${typeTitleMap[requestType]}] ${requestText.trim().slice(0, 120)}`,
      description: requestText.trim(),
      type: requestType === "blocker" ? "bug" : "task",
      status: requestType === "blocker" ? "blocked" : "todo",
      priority: requestType === "blocker" ? "urgent" : "high",
      estimate: 1,
      assignee: null,
      labels: [],
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
      prCount: 0,
      prOpenCount: 0,
    });

    setRequestSubmitted(true);
    setTimeout(() => {
      setRequestSubmitted(false);
      setRequestModalOpen(false);
      setRequestText("");
    }, 1800);
  };

  // Keyboard shortcuts
  useEffect(() => {
    const handler = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      const typing =
        target &&
        (target.tagName === "INPUT" ||
          target.tagName === "TEXTAREA" ||
          target.isContentEditable);
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "k") {
        e.preventDefault();
        searchRef.current?.focus();
        return;
      }
      if (typing) return;
      if (e.key === "/") {
        e.preventDefault();
        searchRef.current?.focus();
      } else if (e.key.toLowerCase() === "c") {
        e.preventDefault();
        setCreateOpen(true);
      }
    };
    window.addEventListener("keydown", handler);
    return () => window.removeEventListener("keydown", handler);
  }, []);

  const filtered = useMemo(() => {
    if (!issues) return [];
    let out = issues;

    // Filter by My Tasks if selected (exact match to avoid "علی" matching "علیرضا")
    if (scopeFilter === "my") {
      out = out.filter((i) => {
        if (!i.assignee) return false;
        if (profile.id && i.assignee.id === profile.id) return true;
        if (profile.email && i.assignee.email && i.assignee.email.toLowerCase() === profile.email.toLowerCase()) return true;
        if (profile.name && i.assignee.displayName && i.assignee.displayName.trim().toLowerCase() === profile.name.trim().toLowerCase()) return true;
        if (profile.github && i.assignee.githubLogin && i.assignee.githubLogin.toLowerCase() === profile.github.toLowerCase()) return true;
        return false;
      });
    }

    if (search.trim()) {
      const q = search.trim().toLowerCase();
      out = out.filter(
        (i) => i.title.toLowerCase().includes(q) || i.key.toLowerCase().includes(q)
      );
    }
    if (statusFilter !== "all")
      out = out.filter((i) => i.status === (statusFilter as IssueStatus));
    if (priorityFilter !== "all")
      out = out.filter((i) => i.priority === (priorityFilter as IssuePriority));
    return out;
  }, [issues, search, statusFilter, priorityFilter, scopeFilter, profile.name, profile.email, profile.github, profile.id]);

  const sorted = useMemo(() => {
    const arr = [...filtered];
    arr.sort((a, b) => {
      switch (sortField) {
        case "priority":
          return (
            PRIORITY_ORDER.indexOf(a.priority) - PRIORITY_ORDER.indexOf(b.priority)
          );
        case "estimate":
          return (b.estimate ?? 0) - (a.estimate ?? 0);
        case "dueDate": {
          if (!a.dueDate) return 1;
          if (!b.dueDate) return -1;
          return a.dueDate.localeCompare(b.dueDate);
        }
        default:
          return (b.updatedAt ?? "").localeCompare(a.updatedAt ?? "");
      }
    });
    return arr;
  }, [filtered, sortField]);

  return (
    <div dir={dir} className="flex flex-col gap-4 pb-8 max-w-full">
      {/* Page header */}
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-[20px] font-bold text-[var(--text-primary)]">
            {isEn ? `Issues & Board — ${projectKey}` : `ایشوها و بورد کاری — ${projectKey}`}
          </h1>
          <p className="mt-1 text-[13px] text-[var(--text-muted)]">
            {isAdmin
              ? isEn
                ? "Manage tasks, review completed work, and set final issue statuses"
                : "مدیریت و کنترل تسک‌ها، بازبینی کارهای آماده و تعیین وضعیت نهایی توسط کارفرما"
              : isEn
                ? `Task view for ${profile.name} (move tasks to In Review for final approval)`
                : `نمای وظایف برای ${profile.name} (انتقال تسک‌ها تا ستون در حال بازبینی جهت بررسی و تأیید نهایی کارفرما)`}
          </p>
        </div>

        <div className="flex items-center gap-2">
          <Button
            variant="outline"
            onClick={() => setRequestModalOpen(true)}
            className="gap-1.5 border-[var(--accent-pop-border)] text-[#f16001] hover:bg-[var(--accent-pop-soft)]"
          >
            <AlertCircle size={15} />
            {isEn ? "Report Blocker / Request" : "ثبت گزارش مانع / درخواست"}
          </Button>

          <Button onClick={() => setCreateOpen(true)} className="gap-1.5">
            <Plus size={16} />
            {isEn ? "New Issue" : "ساخت ایشو جدید"}
          </Button>
        </div>
      </div>

      {/* Toolbar */}
      <div className="fd-card flex flex-wrap items-center justify-between gap-3 p-3">
        <div className="fd-control flex items-center gap-1 bg-[#0b0b0b] p-1 border border-[var(--border-hairline)]">
          <button
            type="button"
            onClick={() => setScopeFilter("all")}
            className={`fd-chip px-3 py-1 text-[12px] font-medium transition-colors cursor-pointer ${
              scopeFilter === "all"
                ? "bg-[#e85002] text-white font-bold"
                : "text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
            }`}
          >
            {isEn ? "All Tasks" : "همه تسک‌ها"}
          </button>
          <button
            type="button"
            onClick={() => setScopeFilter("my")}
            className={`fd-chip px-3 py-1 text-[12px] font-medium transition-colors flex items-center gap-1.5 cursor-pointer ${
              scopeFilter === "my"
                ? "bg-[#e85002] text-white font-bold"
                : "text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
            }`}
          >
            <UserCheck size={13} />
            {isEn ? "My Tasks" : "تسک‌های من"}
          </button>
        </div>

        <div className="flex flex-wrap items-center gap-2.5 flex-1 justify-end">
          <div className="relative min-w-[200px] max-w-sm flex-1">
            <Search
              size={15}
              className="pointer-events-none absolute end-3 top-1/2 -translate-y-1/2 text-[var(--text-muted)]"
            />
            <Input
              ref={searchRef}
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder={
                isEn ? "Search title or issue key… (Ctrl+K)" : "جست‌وجو در عنوان یا کلید ایشو… (Ctrl+K)"
              }
              className="pe-9"
              dir={dir}
            />
          </div>
          <Select value={statusFilter} onValueChange={setStatusFilter}>
            <SelectTrigger className="w-[150px]">
              <SelectValue placeholder={isEn ? "Status" : "وضعیت"} />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="all">{isEn ? "All Statuses" : "همه وضعیت‌ها"}</SelectItem>
              {ALL_STATUSES.map((s) => (
                <SelectItem key={s} value={s}>
                  {getIssueStatusLabel(s, locale)}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
          <Select value={priorityFilter} onValueChange={setPriorityFilter}>
            <SelectTrigger className="w-[140px]">
              <SelectValue placeholder={isEn ? "Priority" : "اولویت"} />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="all">{isEn ? "All Priorities" : "همه اولویت‌ها"}</SelectItem>
              {PRIORITY_ORDER.map((p) => (
                <SelectItem key={p} value={p}>
                  {priorityLabel(p)}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <Button variant="outline" className="gap-1.5">
                <SortAsc size={15} />
                {isEn ? `Sort: ${sortLabels[sortField]}` : `مرتب‌سازی: ${sortLabels[sortField]}`}
              </Button>
            </DropdownMenuTrigger>
            <DropdownMenuContent align="start">
              <DropdownMenuLabel>{isEn ? "Sort by" : "مرتب‌سازی بر اساس"}</DropdownMenuLabel>
              <DropdownMenuSeparator />
              {(Object.keys(SORT_LABELS) as SortField[]).map((f) => (
                <DropdownMenuItem
                  key={f}
                  onClick={() => setSortField(f)}
                  className={cn(sortField === f && "bg-[var(--surface)] font-semibold")}
                >
                  {sortLabels[f]}
                </DropdownMenuItem>
              ))}
            </DropdownMenuContent>
          </DropdownMenu>
        </div>
      </div>

      {/* List / Board toggle */}
      <Tabs value={view} onValueChange={setView}>
        <div className="flex items-center justify-between">
          <TabsList>
            <TabsTrigger value="board">{isEn ? "Kanban Board" : "بورد کانبان"}</TabsTrigger>
            <TabsTrigger value="list">{isEn ? "Table List" : "لیست جدولی"}</TabsTrigger>
          </TabsList>
          {issues !== null && (
            <span className="text-[13px] text-[var(--text-muted)] font-medium tabular-nums">
              {filtered.length === 0
                ? isEn
                  ? "No results found"
                  : "نتیجه‌ای یافت نشد"
                : isEn
                  ? `${sorted.length} issues`
                  : `${faNumber(sorted.length)} ایشو یافت شد`}
            </span>
          )}
        </div>

        <TabsContent value="board" className="mt-[16px]">
          {issues === null ? (
            <div className="flex gap-[12px] overflow-x-auto pb-4">
              {Array.from({ length: 5 }).map((_, i) => (
                <Skeleton key={i} className="h-[360px] w-[280px] rounded-[10px] shrink-0" />
              ))}
            </div>
          ) : (
            <IssuesBoard
              issues={sorted}
              onIssueMove={handleStatusChange}
              onIssueClick={(iss) => setSelectedId(iss.id)}
            />
          )}
        </TabsContent>

        <TabsContent value="list" className="mt-[16px]">
          <IssuesTable
            issues={sorted}
            loading={false}
            error={false}
            onRetry={() => {}}
            onRowClick={(iss) => setSelectedId(iss.id)}
            onCreate={() => setCreateOpen(true)}
          />
        </TabsContent>
      </Tabs>

      {/* Issue Detail Panel */}
      <IssueDetailPanel
        issue={selected}
        onClose={() => setSelectedId(null)}
        onUpdateIssue={(updates) => {
          if (selected) updateIssue(selected.id, updates);
        }}
        onDeleteIssue={handleDeleteIssue}
      />

      {/* Create Issue Dialog */}
      <CreateIssueDialog
        open={createOpen}
        onClose={() => setCreateOpen(false)}
        projectKey={projectKey}
        onCreate={handleCreate}
      />

      {/* Request / Blocker Modal */}
      {requestModalOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 backdrop-blur-md p-4"
          onClick={() => setRequestModalOpen(false)}
        >
          <div
            className="fd-card w-full max-w-[460px] border-[var(--border-strong)] p-6 shadow-2xl fd-page-in"
            onClick={(e) => e.stopPropagation()}
            dir={dir}
          >
            <div className="flex items-center justify-between border-b border-[var(--border-hairline)] pb-3">
              <div className="flex items-center gap-2">
                <AlertCircle className="size-5 text-[#f16001]" />
                <h2 className="text-[16px] font-bold text-[var(--text-primary)]">
                  {isEn ? "Report Blocker or Support Request" : "ثبت گزارش مانع یا درخواست پشتیبانی"}
                </h2>
              </div>
              <button
                type="button"
                onClick={() => setRequestModalOpen(false)}
                className="fd-control p-1 text-[var(--text-muted)] hover:bg-white/[0.06] cursor-pointer"
              >
                <X size={18} />
              </button>
            </div>

            {requestSubmitted ? (
              <div className="py-8 text-center space-y-2">
                <div className="inline-flex size-12 items-center justify-center rounded-full bg-emerald-500/10 text-emerald-500 mb-2">
                  <Check size={24} />
                </div>
                <h3 className="text-[16px] font-bold text-[var(--text-primary)]">
                  {isEn
                    ? "Your request was sent to the project lead"
                    : "درخواست شما با موفقیت به مدیر پروژه ارسال شد"}
                </h3>
                <p className="text-[12px] text-[var(--text-muted)]">
                  {isEn
                    ? "Live notification recorded for the admin and team."
                    : "اطلاع‌رسانی بلادرنگ برای ادمین و اعضای تیم ثبت گردید."}
                </p>
              </div>
            ) : (
              <form onSubmit={handleRequestSubmit} className="mt-4 space-y-4">
                <div>
                  <label className="block text-[12.5px] font-medium text-[var(--text-secondary)] mb-1">
                    {isEn ? "Request Type" : "نوع درخواست"}
                  </label>
                  <Select
                    value={requestType}
                    onValueChange={(v: "blocker" | "help" | "review") => setRequestType(v)}
                  >
                    <SelectTrigger className="w-full">
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="blocker">
                        {isEn
                          ? "Technical Blocker (work is blocked)"
                          : "مسدودکننده فنی (Blocker — کار من متوقف شده)"}
                      </SelectItem>
                      <SelectItem value="help">
                        {isEn
                          ? "Architecture / Technical Help"
                          : "درخواست کمک / راهنمایی معماری"}
                      </SelectItem>
                      <SelectItem value="review">
                        {isEn ? "Fast PR / Code Review" : "درخواست بازبینی سریع PR / کد"}
                      </SelectItem>
                    </SelectContent>
                  </Select>
                </div>

                <div>
                  <label className="block text-[12.5px] font-medium text-[var(--text-secondary)] mb-1">
                    {isEn ? "Details" : "شرح درخواست یا مانع"}{" "}
                    <span className="text-[var(--primary)]">*</span>
                  </label>
                  <textarea
                    rows={4}
                    value={requestText}
                    onChange={(e) => setRequestText(e.target.value)}
                    placeholder={
                      isEn
                        ? "Describe what is blocking your progress or what help you need..."
                        : "توضیح دهید چه عاملی مانع پیشرفت شما شده است یا به چه کمکی نیاز دارید..."
                    }
                    className="fd-control w-full border border-[var(--border-hairline)] bg-[var(--bg-recessed)] p-3 text-[13px] text-[var(--text-primary)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--focus-ring)] resize-none"
                    autoFocus
                  />
                </div>

                <div className="flex justify-end gap-2 border-t border-[var(--border-hairline)] pt-4">
                  <Button type="button" variant="outline" onClick={() => setRequestModalOpen(false)}>
                    {isEn ? "Cancel" : "انصراف"}
                  </Button>
                  <Button type="submit" disabled={!requestText.trim()}>
                    {isEn ? "Send to Project Lead" : "ارسال به مدیر پروژه"}
                  </Button>
                </div>
              </form>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
