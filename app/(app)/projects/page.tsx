/* eslint-disable @next/next/no-img-element */
"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { createPortal } from "react-dom";
import Link from "next/link";
import {
  Plus,
  RefreshCw,
  ArrowLeft,
  ArrowRight,
  Search,
  X,
  AlertCircle,
  CheckCircle2,
  RotateCcw,
  Trash2,
  Award,
  Layers,
  CheckSquare,
  FolderKanban,
  FileCode2,
} from "lucide-react";

import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { JalaliDatePicker } from "@/components/ui/jalali-date-picker";
import {
  getProjectHealthLabel,
  getProjectStatusLabel,
  type Project,
} from "@/components/features/types";
import { faNumber, formatLocaleDate } from "@/lib/format";
import { useUserRole } from "@/lib/role-context";
import { useI18n } from "@/lib/i18n/context";
import { deleteProjectAction } from "@/app/actions/issues";
import { removeProjectFromLocalStorage } from "@/lib/project-store";
import { createClient } from "@/lib/supabase/client";

interface ApiProjectItem {
  id: string;
  key: string;
  name: string;
  description: string | null;
  status?: Project["status"];
  health?: Project["health"];
  targetDate?: string | null;
}

export default function ProjectsPage() {
  const { isAdmin } = useUserRole();
  const { locale, dir } = useI18n();

  const [mounted, setMounted] = useState(false);
  const [projectsList, setProjectsList] = useState<Project[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState<string>("all");
  const [selectedIndex, setSelectedIndex] = useState(0);

  const [createOpen, setCreateOpen] = useState(false);
  const [projectToDelete, setProjectToDelete] = useState<Project | null>(null);
  const [deleteConfirmText, setDeleteConfirmText] = useState("");
  const [isDeleting, setIsDeleting] = useState(false);
  const [deleteError, setDeleteError] = useState("");

  const [projectToComplete, setProjectToComplete] = useState<Project | null>(null);
  const [completionSuccessRate, setCompletionSuccessRate] = useState(100);
  const [isCompleting, setIsCompleting] = useState(false);
  const [completeSuccessMsg, setCompleteSuccessMsg] = useState("");
  const [completeError, setCompleteError] = useState("");

  // Create form state
  const [name, setName] = useState("");
  const [key, setKey] = useState("");
  const [description, setDescription] = useState("");
  const [teamName, setTeamName] = useState("تیم مهندسی");
  const [githubRepo, setGithubRepo] = useState("");
  const [targetDate, setTargetDate] = useState("");
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");

  const hasHydratedCacheRef = useRef(false);
  const globalChannelRef = useRef<ReturnType<ReturnType<typeof createClient>["channel"]> | null>(null);

  useEffect(() => {
    setMounted(true);
  }, []);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        setCreateOpen(false);
        if (!isDeleting) setProjectToDelete(null);
        if (!isCompleting) setProjectToComplete(null);
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [isDeleting, isCompleting]);

  const fetchProjects = async (isBackground = false) => {
    if (!hasHydratedCacheRef.current) {
      hasHydratedCacheRef.current = true;
      try {
        const saved = localStorage.getItem("flowdeck_projects_list");
        if (saved) {
          const parsed = JSON.parse(saved);
          if (Array.isArray(parsed)) {
            setProjectsList(parsed);
            setLoading(false);
          } else if (!isBackground) {
            setLoading(true);
          }
        } else if (!isBackground) {
          setLoading(true);
        }
      } catch {
        if (!isBackground) setLoading(true);
      }
    }

    if (isBackground) setRefreshing(true);
    try {
      const res = await fetch("/api/v1/projects");
      if (res.status === 401) {
        try {
          localStorage.removeItem("flowdeck_projects_list");
        } catch {
          // ignore
        }
        window.location.href = "/login?redirectTo=/projects";
        return;
      }
      if (res.ok) {
        const json = await res.json();
        if (json.data && Array.isArray(json.data)) {
          setProjectsList((prev) => {
            const prevByKey = new Map(prev.map((p) => [p.key.toUpperCase(), p]));
            const mapped: Project[] = json.data.map(
              (p: ApiProjectItem & { githubRepo?: string | null }) => {
                const existing = prevByKey.get(String(p.key).toUpperCase());
                return {
                  id: p.id,
                  key: p.key,
                  name: p.name,
                  description: p.description,
                  status: p.status || "active",
                  health: p.health || "on_track",
                  targetDate: p.targetDate ? String(p.targetDate).split("T")[0] : null,
                  githubRepo: p.githubRepo ?? existing?.githubRepo ?? null,
                  owner: existing?.owner ?? null,
                  teamName: existing?.teamName ?? "تیم مهندسی",
                  progress: existing?.progress ?? 0,
                  counts: existing?.counts ?? {
                    todo: 0,
                    inProgress: 0,
                    inReview: 0,
                    blocked: 0,
                    done: 0,
                    backlog: 0,
                    cancelled: 0,
                  },
                  openPrs: existing?.openPrs ?? 0,
                  mergedPrs: existing?.mergedPrs ?? 0,
                };
              }
            );

            const sig = (list: Project[]) =>
              JSON.stringify(
                list.map((p) => ({
                  id: p.id,
                  key: p.key,
                  name: p.name,
                  description: p.description,
                  status: p.status,
                  health: p.health,
                  targetDate: p.targetDate,
                  githubRepo: p.githubRepo,
                  progress: p.progress,
                  counts: p.counts,
                }))
              );

            if (sig(prev) === sig(mapped)) return prev;
            try {
              localStorage.setItem("flowdeck_projects_list", JSON.stringify(mapped));
            } catch {
              // ignore
            }
            return mapped;
          });
        }
      }
    } catch {
      // Fallback to cache
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  };

  useEffect(() => {
    fetchProjects(false);

    const interval = setInterval(() => {
      if (typeof document !== "undefined" && document.visibilityState === "visible") {
        fetchProjects(true);
      }
    }, 30000);

    let supabaseClient: ReturnType<typeof createClient> | null = null;
    let channel: ReturnType<ReturnType<typeof createClient>["channel"]> | null = null;
    try {
      supabaseClient = createClient();
      channel = supabaseClient
        .channel("flowdeck_projects_global")
        .on("broadcast", { event: "projects_list_changed" }, () => {
          fetchProjects(true);
        })
        .subscribe();
      globalChannelRef.current = channel;
    } catch {
      // ignore
    }

    return () => {
      clearInterval(interval);
      globalChannelRef.current = null;
      if (channel && supabaseClient) {
        try {
          supabaseClient.removeChannel(channel);
        } catch {
          // ignore
        }
      }
    };
  }, []);

  const handleCompleteProject = (project: Project) => {
    setCompleteError("");
    setCompletionSuccessRate(100);
    setProjectToComplete(project);
  };

  const confirmCompleteProject = async () => {
    if (!projectToComplete) return;
    setIsCompleting(true);
    setCompleteError("");
    try {
      const res = await fetch(
        `/api/v1/projects/${encodeURIComponent(projectToComplete.key)}/archive`,
        {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ successRate: Number(completionSuccessRate) || 100 }),
        }
      );

      if (res.ok) {
        setProjectsList((prev) =>
          prev.map((p) =>
            p.id === projectToComplete.id || p.key === projectToComplete.key
              ? { ...p, status: "completed" as const }
              : p
          )
        );
        setCompleteSuccessMsg(
          locale === "fa"
            ? `پروژه «${projectToComplete.name}» با موفقیت تایید و به تکمیل‌شده‌ها منتقل شد.`
            : `Project "${projectToComplete.name}" marked as completed.`
        );
        setTimeout(() => setCompleteSuccessMsg(""), 4500);
        setProjectToComplete(null);
        fetchProjects(true);
      } else {
        const json = await res.json();
        setCompleteError(json.error || "خطا در تایید و انتقال پروژه.");
      }
    } catch {
      setCompleteError("خطای برقراری ارتباط با سرور.");
    } finally {
      setIsCompleting(false);
    }
  };

  const handleRestoreProject = async (project: Project) => {
    try {
      const res = await fetch(
        `/api/v1/projects/${encodeURIComponent(project.key)}/archive`,
        {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ action: "unarchive" }),
        }
      );

      if (res.ok) {
        setProjectsList((prev) =>
          prev.map((p) =>
            p.id === project.id || p.key === project.key
              ? { ...p, status: "active" as const }
              : p
          )
        );
        setCompleteSuccessMsg(
          locale === "fa"
            ? `پروژه «${project.name}» به پروژه‌های فعال بازگردانده شد.`
            : `Project "${project.name}" restored to active.`
        );
        setTimeout(() => setCompleteSuccessMsg(""), 4000);
        fetchProjects(true);
      }
    } catch {
      // ignore
    }
  };

  const handleCreateProject = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim() || !key.trim()) {
      setError("نام و کلید پروژه الزامی است.");
      return;
    }

    const cleanKey = key.trim().toUpperCase().replace(/[^A-Z0-9]/g, "");
    if (!cleanKey) {
      setError("کلید پروژه باید حداقل یک کاراکتر لاتین یا عدد باشد.");
      return;
    }

    if (projectsList.some((p) => p.key === cleanKey)) {
      setError("پروژه‌ای با این کلید قبلاً وجود دارد.");
      return;
    }

    if (saving) return;
    setSaving(true);
    setError("");

    const cleanRepo = githubRepo
      .trim()
      .replace(/^https?:\/\/github\.com\//i, "")
      .replace(/\/$/, "");

    const newProject: Project = {
      id: `p-${Date.now()}`,
      key: cleanKey,
      name: name.trim(),
      description: description.trim() || null,
      status: "active",
      health: "on_track",
      targetDate: targetDate || null,
      owner: null,
      teamName: teamName.trim() || "تیم مهندسی",
      githubRepo: cleanRepo || null,
      progress: 0,
      counts: {
        todo: 0,
        inProgress: 0,
        inReview: 0,
        blocked: 0,
        done: 0,
        backlog: 0,
        cancelled: 0,
      },
      openPrs: 0,
      mergedPrs: 0,
    };

    const updatedList = [newProject, ...projectsList];
    setProjectsList(updatedList);
    try {
      localStorage.setItem("flowdeck_projects_list", JSON.stringify(updatedList));
      if (cleanRepo) localStorage.setItem(`flowdeck_repo_${cleanKey}`, cleanRepo);
      const orgMembersSaved = localStorage.getItem("flowdeck_org_members");
      const defaultProjectMembers = orgMembersSaved ? JSON.parse(orgMembersSaved) : [];
      localStorage.setItem(
        `flowdeck_project_store_${cleanKey}`,
        JSON.stringify({
          project: newProject,
          issues: [],
          cycles: [],
          milestones: [],
          members: Array.isArray(defaultProjectMembers) ? defaultProjectMembers : [],
        })
      );
    } catch {
      // ignore
    }

    try {
      const res = await fetch("/api/v1/projects", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name: name.trim(),
          key: cleanKey,
          description: description.trim() || undefined,
          targetDate: targetDate || undefined,
          githubRepo: cleanRepo || undefined,
        }),
      });

      if (res.ok) {
        const json = await res.json();
        if (json.data?.id) {
          const persistedProject = { ...newProject, id: json.data.id };
          setProjectsList((prev) =>
            prev.map((p) => (p.key === cleanKey ? persistedProject : p))
          );
          try {
            const listSaved = localStorage.getItem("flowdeck_projects_list");
            if (listSaved) {
              const list: Project[] = JSON.parse(listSaved);
              const updated = list.map((p) => (p.key === cleanKey ? persistedProject : p));
              localStorage.setItem("flowdeck_projects_list", JSON.stringify(updated));
            }
          } catch {
            // ignore
          }
        }
      } else {
        const errJson = await res.json().catch(() => ({}));
        setError(errJson.error || "خطا در ثبت پروژه روی سرور.");
        setProjectsList((prev) => prev.filter((p) => p.key !== cleanKey));
        setSaving(false);
        return;
      }
    } catch {
      // Offline fallback saved locally
    }

    globalChannelRef.current?.send({
      type: "broadcast",
      event: "projects_list_changed",
      payload: { newProject },
    });

    setName("");
    setKey("");
    setDescription("");
    setTargetDate("");
    setGithubRepo("");
    setTeamName("تیم مهندسی");
    setError("");
    setSaving(false);
    setCreateOpen(false);
  };

  // Real derived data (zero fabricated values)
  const filteredProjects = useMemo(() => {
    const q = search.trim().toLowerCase();
    return projectsList.filter((p) => {
      const matchSearch =
        !q ||
        p.name.toLowerCase().includes(q) ||
        p.key.toLowerCase().includes(q) ||
        (p.description && p.description.toLowerCase().includes(q));
      const matchStatus =
        statusFilter === "all"
          ? true
          : statusFilter === "archived"
            ? p.status === "archived" || p.status === "completed"
            : statusFilter === "active"
              ? p.status === "active" || p.status === "planning"
              : p.status === statusFilter;
      return matchSearch && matchStatus;
    });
  }, [projectsList, search, statusFilter]);

  const activeProjects = useMemo(
    () => projectsList.filter((p) => p.status === "active" || p.status === "planning"),
    [projectsList]
  );
  const completedProjects = useMemo(
    () => projectsList.filter((p) => p.status === "completed" || p.status === "archived"),
    [projectsList]
  );

  const avgProgress = useMemo(() => {
    if (projectsList.length === 0) return 0;
    const sum = projectsList.reduce((acc, p) => acc + Math.round((p.progress || 0) * 100), 0);
    return Math.round(sum / projectsList.length);
  }, [projectsList]);

  const totalOpenTasks = useMemo(
    () =>
      projectsList.reduce(
        (acc, p) =>
          acc + (p.counts?.todo || 0) + (p.counts?.inProgress || 0) + (p.counts?.inReview || 0),
        0
      ),
    [projectsList]
  );
  const blockedCount = useMemo(
    () => projectsList.reduce((acc, p) => acc + (p.counts?.blocked || 0), 0),
    [projectsList]
  );

  const safeIndex =
    filteredProjects.length > 0 ? selectedIndex % filteredProjects.length : 0;
  const focusedProject = filteredProjects[safeIndex] || null;

  const peakProject = useMemo(() => {
    if (projectsList.length === 0) return null;
    return [...projectsList].sort((a, b) => (b.progress || 0) - (a.progress || 0))[0];
  }, [projectsList]);

  // Real today date formatted by locale
  const todayLabel = useMemo(() => {
    const now = new Date();
    if (locale === "fa") {
      try {
        const day = new Intl.DateTimeFormat("fa-IR", { day: "numeric" }).format(now);
        const month = new Intl.DateTimeFormat("fa-IR", { month: "short" }).format(now);
        return { day, month };
      } catch {
        return { day: String(now.getDate()), month: "—" };
      }
    }
    return {
      day: new Intl.DateTimeFormat("en-US", { day: "numeric" }).format(now),
      month: new Intl.DateTimeFormat("en-US", { month: "short" }).format(now),
    };
  }, [locale]);

  const timelineCols =
    locale === "fa"
      ? ["۱", "۲", "۳", "۴", "۵", "۶", "۷", "۸", "۹", "۱۰", "۱۱", "۱۲"]
      : ["P1", "P2", "P3", "P4", "P5", "P6", "P7", "P8", "P9", "P10", "P11", "P12"];

  // Compute deterministic bar heights for the Focus/Project Stability card from REAL projects
  const stabilityBars = useMemo(() => {
    const count = Math.min(10, Math.max(projectsList.length, 0));
    if (count === 0) return [];
    return projectsList.slice(0, 10).map((p, i) => {
      const pct = Math.round((p.progress || 0) * 100);
      // Display bar visually with clean floor while keeping true % tooltip
      return {
        key: p.key,
        name: p.name,
        pct,
        height: Math.max(22, Math.min(100, pct > 0 ? pct : 22)),
        isGold: p.health === "at_risk" || p.status === "completed" || i === safeIndex,
      };
    });
  }, [projectsList, safeIndex]);

  const fmtNum = (n: number) => (locale === "fa" ? faNumber(n) : String(n));

  return (
    <div className="space-y-6 w-full max-w-[1480px] mx-auto" dir={dir}>
      {/* ======================================================
          1. EDITORIAL HERO ROW (Exact match to reference)
          ====================================================== */}
      <section className="flex flex-col gap-5 lg:flex-row lg:items-center lg:justify-between">
        <div>
          <p className="text-[12px] font-medium text-[var(--text-muted)]">
            {locale === "fa" ? "برنامه روزانه فضای کاری" : "Your workspace plan"}
          </p>
          <h1 className="mt-0.5 text-[28px] sm:text-[34px] font-normal tracking-[-0.02em] text-[var(--text-primary)] leading-tight">
            {locale === "fa" ? "همه چیز در مسیر امروز" : "Stay on Track Today"}
          </h1>
        </div>

        {/* Center Status Callout Chip (matches "Keep it going!" pill) */}
        <div className="flex items-center gap-3 self-start lg:self-center">
          <div className="fd-control flex size-11 shrink-0 items-center justify-center border border-white/15 bg-gradient-to-br from-white/15 via-white/[0.06] to-transparent shadow-inner">
            <CheckSquare className="size-5 text-[var(--text-primary)]" />
          </div>
          <div>
            <p className="text-[13px] font-semibold text-[var(--text-primary)] leading-tight">
              {blockedCount > 0
                ? locale === "fa"
                  ? `${fmtNum(blockedCount)} تسک بلاک‌شده`
                  : `${blockedCount} blocked tasks`
                : locale === "fa"
                  ? "ادامه بده، عالیه!"
                  : "Keep it going!"}
            </p>
            <p className="text-[11px] text-[var(--text-muted)] mt-0.5">
              {loading
                ? locale === "fa"
                  ? "در حال همگام‌سازی..."
                  : "Syncing workspace..."
                : locale === "fa"
                  ? `${fmtNum(activeProjects.length)} پروژه فعال در حال اجراست`
                  : `${activeProjects.length} active projects running smoothly`}
            </p>
          </div>
        </div>

        {/* End CTAs: Crisp White Pill + Steel-Slate Gradient Pill */}
        <div className="flex flex-wrap items-center gap-2.5">
          {isAdmin ? (
            <button
              type="button"
              onClick={() => setCreateOpen(true)}
              className="fd-btn-white inline-flex items-center gap-1.5 px-5 py-2.5 text-[12px] cursor-pointer"
            >
              <Plus size={14} />
              <span>{locale === "fa" ? "افزودن پروژه" : "Add Project"}</span>
            </button>
          ) : (
            <Link
              href="/chat"
              className="fd-btn-white inline-flex items-center gap-1.5 px-5 py-2.5 text-[12px]"
            >
              <Plus size={14} />
              <span>{locale === "fa" ? "چت تیمی" : "Team Chat"}</span>
            </Link>
          )}

          <Link
            href={isAdmin ? "/members" : "/settings"}
            className="fd-btn-steel inline-flex items-center justify-center px-5 py-2.5 text-[12px]"
          >
            {isAdmin
              ? locale === "fa"
                ? "مدیریت اعضا"
                : "Customize"
              : locale === "fa"
                ? "تنظیمات"
                : "Settings"}
          </Link>
        </div>
      </section>

      {/* Success Toast */}
      {completeSuccessMsg && (
        <div className="fd-inner flex items-center gap-2 border-emerald-500/30 bg-emerald-500/10 px-4 py-2.5 text-[13px] text-emerald-400">
          <CheckCircle2 className="size-4 shrink-0 text-emerald-400" />
          <span className="font-medium">{completeSuccessMsg}</span>
        </div>
      )}

      {/* ======================================================
          2. DATE & DAILY/PORTFOLIO SUMMARY STRIP
          ====================================================== */}
      <div className="flex flex-wrap items-center justify-between gap-4 border-t border-[var(--border-hairline)] pt-5">
        <div className="flex items-center gap-3.5">
          <div className="fd-control flex size-12 flex-col items-center justify-center border border-[var(--border-hairline)] bg-[var(--bg-card)] leading-none">
            <span className="text-[15px] font-bold text-[var(--text-primary)] tabular-nums">
              {todayLabel.day}
            </span>
            <span className="mt-0.5 text-[10px] text-[var(--text-muted)]">
              {todayLabel.month}
            </span>
          </div>
          <div className="flex flex-wrap items-baseline gap-2.5">
            <span className="text-[15px] font-normal text-[var(--text-secondary)]">
              {locale === "fa" ? "وضعیت پروژه‌های شما" : "Your Projects"}
            </span>
            <span className="text-[14px] text-[var(--text-muted)] tabular-nums">
              <strong className="font-semibold text-[var(--text-primary)]">
                {fmtNum(completedProjects.length)}/{fmtNum(projectsList.length)}
              </strong>{" "}
              {locale === "fa" ? "تکمیل‌شده" : "completed"}
            </span>
          </div>
        </div>

        {/* Circular prev / next project cycle arrows */}
        <div className="flex items-center gap-2">
          <button
            type="button"
            aria-label="Previous project"
            onClick={() =>
              setSelectedIndex((prev) =>
                filteredProjects.length > 0
                  ? (prev - 1 + filteredProjects.length) % filteredProjects.length
                  : 0
              )
            }
            className="fd-control flex size-9 items-center justify-center border border-[var(--border-hairline)] bg-[var(--bg-card)] text-[var(--text-secondary)] hover:border-[var(--border-strong)] hover:text-[var(--text-primary)] transition-colors cursor-pointer"
          >
            {dir === "rtl" ? <ArrowRight size={15} /> : <ArrowLeft size={15} />}
          </button>
          <button
            type="button"
            aria-label="Next project"
            onClick={() =>
              setSelectedIndex((prev) =>
                filteredProjects.length > 0 ? (prev + 1) % filteredProjects.length : 0
              )
            }
            className="fd-control flex size-9 items-center justify-center border border-[var(--border-hairline)] bg-[var(--bg-card)] text-[var(--text-secondary)] hover:border-[var(--border-strong)] hover:text-[var(--text-primary)] transition-colors cursor-pointer"
          >
            {dir === "rtl" ? <ArrowLeft size={15} /> : <ArrowRight size={15} />}
          </button>
        </div>
      </div>

      {/* ======================================================
          3. THREE SIGNATURE GLOWING HERO CARDS
          ====================================================== */}
      <section className="grid grid-cols-1 gap-4 lg:grid-cols-12">
        {/* Card 1 (3 cols): Spotlight Beam Obsidian Card */}
        <div className="fd-card-spotlight lg:col-span-3 p-5 flex flex-col justify-between min-h-[220px]">
          <img
            src="/images/fd-spotlight.webp"
            alt=""
            aria-hidden="true"
            className="pointer-events-none absolute inset-0 size-full object-cover object-center opacity-90"
          />
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-0 bg-gradient-to-t from-black/80 via-black/25 to-black/35"
          />
          <div className="relative z-10 flex items-start justify-between">
            <span className="text-[13px] font-medium text-white/90 drop-shadow-xs">
              {locale === "fa" ? "پروژه‌های فعال" : "Active Projects"}
            </span>
            <button
              type="button"
              onClick={() => fetchProjects(true)}
              disabled={refreshing}
              title={locale === "fa" ? "بروزرسانی" : "Refresh"}
              aria-label="Refresh"
              className="flex size-8 items-center justify-center rounded-full bg-white text-[#0c0e13] shadow-[0_0_24px_rgba(255,240,196,0.75)] hover:scale-105 transition-transform cursor-pointer"
            >
              <RefreshCw size={13} className={refreshing ? "animate-spin" : ""} />
            </button>
          </div>

          <div className="relative z-10">
            <div className="text-[38px] font-light tracking-[-0.03em] text-white tabular-nums leading-none drop-shadow-xs">
              {loading ? "—" : `${fmtNum(activeProjects.length)}`}
              <span className="ms-1.5 text-[16px] font-normal text-white/75">
                {locale === "fa" ? "پروژه" : "active"}
              </span>
            </div>
            {focusedProject && (
              <p className="mt-2 truncate text-[11px] text-white/75">
                {focusedProject.key} · {focusedProject.name}
              </p>
            )}
          </div>
        </div>

        {/* Card 2 (4 cols): Rich Luminous Golden-Amber Atmosphere Card */}
        <div className="fd-card-gold lg:col-span-4 p-5 flex flex-col justify-between min-h-[220px]">
          <img
            src="/images/fd-gold.webp"
            alt=""
            aria-hidden="true"
            className="pointer-events-none absolute inset-0 size-full object-cover object-center scale-105"
          />
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-0 bg-gradient-to-t from-black/75 via-black/15 to-black/45"
          />

          <div className="relative z-10 flex items-center justify-between">
            <span className="text-[13px] font-medium text-white/95 drop-shadow-xs">
              {locale === "fa" ? "کیفیت و میانگین پیشرفت" : "Completion Quality"}
            </span>
          </div>

          <div className="relative z-10 flex items-end justify-between gap-2">
            <span className="text-[44px] font-light tracking-[-0.03em] text-white tabular-nums leading-none drop-shadow-sm">
              {loading ? "—" : `${fmtNum(avgProgress)}%`}
            </span>
            <span className="text-[12px] font-medium text-white/90 tabular-nums drop-shadow-xs">
              {locale === "fa"
                ? `${fmtNum(totalOpenTasks)} تسک باز`
                : `${totalOpenTasks} open tasks`}
            </span>
          </div>
        </div>

        {/* Card 3 (5 cols): Steel-Blue Mist & Dual-Tone Bar Chart */}
        <div className="fd-card-steel lg:col-span-5 p-5 flex flex-col justify-between min-h-[210px]">
          <div className="relative z-10 flex items-center justify-between gap-2">
            <span className="text-[13px] font-medium text-[var(--text-primary)]">
              {locale === "fa" ? "پایداری و مقایسه پروژه‌ها" : "Project Stability"}
            </span>
            <span className="rounded-full border border-[var(--border-hairline)] bg-[var(--bg-recessed)] px-3 py-1 text-[11px] font-medium text-[var(--text-secondary)] tabular-nums">
              {locale === "fa"
                ? `امتیاز میانگین: ${fmtNum(avgProgress)}`
                : `Current Score: ${avgProgress}`}
            </span>
          </div>

          {stabilityBars.length === 0 ? (
            <div className="flex flex-1 items-center justify-center text-[12px] text-[var(--text-muted)]">
              {loading
                ? locale === "fa"
                  ? "در حال بارگذاری..."
                  : "Loading..."
                : locale === "fa"
                  ? "داده‌ای برای نمودار ثبت نشده است."
                  : "No project metrics yet."}
            </div>
          ) : (
            <div className="relative mt-4 flex flex-1 items-end justify-between gap-2.5 pt-4">
              {/* Horizontal dashed baseline */}
              <div
                aria-hidden="true"
                className="pointer-events-none absolute inset-x-0 bottom-[44%] border-t border-dashed border-white/15"
              />

              {/* Peak floating white pill */}
              {peakProject && (
                <span className="absolute start-0 top-1/2 -translate-y-1/2 z-20 rounded-full bg-white px-2.5 py-0.5 text-[10px] font-bold text-[#0b0d12] shadow-lg">
                  {locale === "fa" ? `اوج: ${peakProject.key}` : `Peak: ${peakProject.key}`}
                </span>
              )}

              {stabilityBars.map((bar, idx) => (
                <button
                  key={bar.key}
                  type="button"
                  title={`${bar.name} (${bar.pct}%)`}
                  onClick={() => setSelectedIndex(idx)}
                  className="group relative z-10 flex flex-1 flex-col items-center justify-end gap-1.5 h-[132px] cursor-pointer focus:outline-none"
                >
                  <div className="flex w-full flex-1 items-end justify-center">
                    <div
                      style={{ height: `${bar.height}%` }}
                      className={`w-full max-w-[34px] rounded-t-lg border-t transition-all duration-300 ${
                        bar.isGold
                          ? "border-[#ffe190]/60 bg-gradient-to-b from-[#f5b841] via-[#b86f12]/65 to-transparent shadow-[0_-4px_18px_-4px_rgba(245,184,65,0.5)]"
                          : "border-[#b8cee6]/35 bg-gradient-to-b from-[#7f95b0]/55 via-[#3f4b5c]/30 to-transparent group-hover:from-[#9db4cf]/70"
                      }`}
                    />
                  </div>
                  <span className="text-[10px] font-semibold text-[var(--text-muted)] group-hover:text-[var(--text-primary)] transition-colors tabular-nums">
                    {bar.key}
                  </span>
                </button>
              ))}
            </div>
          )}
        </div>
      </section>

      {/* ======================================================
          4. BOTTOM FULL-WIDTH TIMELINE CARD (Exact match)
          ====================================================== */}
      <section className="fd-card-timeline p-5 sm:p-6">
        <div className="mb-5 flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap items-baseline gap-3">
            <h2 className="text-[16px] font-medium text-[var(--text-primary)]">
              {locale === "fa" ? "تایم‌لاین پروژه‌ها" : "Project Timeline"}
            </h2>
            <span className="text-[12px] text-[var(--text-muted)] tabular-nums">
              {locale === "fa"
                ? `${fmtNum(filteredProjects.length)} پروژه ثبت‌شده`
                : `${filteredProjects.length} projects total`}
            </span>
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            {/* Compact search */}
            <div className="relative">
              <Search className="pointer-events-none absolute start-3 top-1/2 size-3.5 -translate-y-1/2 text-[var(--text-muted)]" />
              <input
                type="text"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder={locale === "fa" ? "جستجوی پروژه..." : "Search..."}
                className="rounded-full border border-[var(--border-hairline)] bg-[var(--bg-recessed)] ps-8 pe-3 py-1.5 text-[12px] text-[var(--text-primary)] placeholder-[var(--text-muted)] focus:border-[var(--border-strong)] focus:outline-none w-44 sm:w-52"
              />
            </div>

            {/* Filter pills */}
            <div className="inline-flex items-center gap-0.5 rounded-full border border-[var(--border-hairline)] bg-[var(--bg-recessed)] p-1 text-[11px]">
              {[
                { key: "all", label: locale === "fa" ? "همه" : "All" },
                { key: "active", label: locale === "fa" ? "فعال" : "Active" },
                { key: "archived", label: locale === "fa" ? "تکمیل‌شده" : "Done" },
              ].map((tItem) => (
                <button
                  key={tItem.key}
                  type="button"
                  onClick={() => setStatusFilter(tItem.key)}
                  className={`rounded-full px-3 py-1 font-medium transition-colors cursor-pointer ${
                    statusFilter === tItem.key
                      ? "bg-white text-[#0b0d12] font-semibold"
                      : "text-[var(--text-muted)] hover:text-[var(--text-primary)]"
                  }`}
                >
                  {tItem.label}
                </button>
              ))}
            </div>

            {isAdmin && (
              <button
                type="button"
                onClick={() => setCreateOpen(true)}
                className="text-[12px] font-medium text-[var(--text-primary)] underline underline-offset-4 hover:text-[#f5b841] transition-colors cursor-pointer"
              >
                {locale === "fa" ? "افزودن پروژه" : "Add a Project"}
              </button>
            )}
          </div>
        </div>

        {/* Faint vertical column header */}
        <div className="hidden md:grid grid-cols-12 gap-2 pb-3 text-center text-[10px] font-medium text-[var(--text-muted)]/70">
          {timelineCols.map((c) => (
            <span key={c}>{c}</span>
          ))}
        </div>

        {/* Swimlane Body with vertical faint gridlines */}
        <div className="relative min-h-[190px]">
          <div
            aria-hidden="true"
            className="pointer-events-none hidden md:grid grid-cols-12 gap-2 absolute inset-0"
          >
            {timelineCols.map((c) => (
              <div key={c} className="border-s border-white/[0.04] first:border-s-0" />
            ))}
          </div>

          {loading ? (
            <div className="relative z-10 space-y-3 py-2">
              {[1, 2, 3].map((i) => (
                <div
                  key={i}
                  className="h-12 rounded-full bg-white/[0.05] animate-pulse w-3/4"
                />
              ))}
            </div>
          ) : filteredProjects.length === 0 ? (
            <div className="relative z-10 flex flex-col items-center justify-center py-12 text-center">
              <Layers className="size-8 text-[var(--text-muted)] mb-2" />
              <p className="text-[14px] font-semibold text-[var(--text-primary)]">
                {!isAdmin && projectsList.length === 0
                  ? locale === "fa"
                    ? "هنوز پروژه‌ای به حساب شما تخصیص داده نشده است"
                    : "No projects assigned to your account yet"
                  : locale === "fa"
                    ? "پروژه‌ای با این مشخصات یافت نشد"
                    : "No matching projects found"}
              </p>
              <p className="mt-1 text-[12px] text-[var(--text-muted)] max-w-sm">
                {!isAdmin && projectsList.length === 0
                  ? locale === "fa"
                    ? "پس از اضافه‌شدن به یک پروژه توسط مدیرعامل، اینجا نمایش داده می‌شود."
                    : "Once an admin adds you to a project, it will appear here."
                  : locale === "fa"
                    ? "فیلتر را پاک کنید یا پروژه جدیدی بسازید."
                    : "Clear your filters or create a new project."}
              </p>
            </div>
          ) : (
            <div className="relative z-10 space-y-3 py-2">
              {filteredProjects.map((project, idx) => {
                const isCompleted =
                  project.status === "completed" || project.status === "archived";
                const pct = Math.round((project.progress || 0) * 100);
                // Subtle horizontal swimlane stagger matching the reference timeline pills
                const offsetPct = [0, 18, 34, 8, 26][idx % 5];
                const dotColor = isCompleted
                  ? "bg-emerald-400"
                  : project.health === "at_risk"
                    ? "bg-rose-400"
                    : project.health === "off_track"
                      ? "bg-amber-400"
                      : "bg-[#60a5fa]";

                return (
                  <div
                    key={project.id}
                    className="flex items-center"
                    style={{
                      paddingInlineStart: `clamp(0px, ${offsetPct}%, 28%)`,
                    }}
                  >
                    <div className="flex w-full md:w-auto md:min-w-[380px] max-w-full items-center justify-between gap-4 rounded-full border border-white/[0.1] bg-[#161920]/90 px-3 py-2 backdrop-blur-md shadow-[0_8px_24px_-12px_rgba(0,0,0,0.8)] hover:border-white/25 transition-colors">
                      <Link
                        href={`/projects/${project.key}`}
                        className="flex items-center gap-3 min-w-0 flex-1"
                      >
                        <span className="flex size-8 shrink-0 items-center justify-center rounded-full border border-white/10 bg-white/[0.06] text-[var(--text-primary)]">
                          {project.githubRepo ? (
                            <FileCode2 size={14} />
                          ) : (
                            <FolderKanban size={14} />
                          )}
                        </span>
                        <span className="min-w-0">
                          <span className="block truncate text-[13px] font-medium text-[var(--text-primary)]">
                            {project.name}
                          </span>
                          <span className="block truncate text-[10px] text-[var(--text-muted)]">
                            <span className="font-mono uppercase">{project.key}</span>
                            {project.targetDate ? ` · ${formatLocaleDate(project.targetDate, locale)}` : ""}
                            {` · ${fmtNum(pct)}%`}
                          </span>
                        </span>
                      </Link>

                      <div className="flex items-center gap-1.5 shrink-0">
                        <span className="inline-flex items-center gap-1.5 rounded-full border border-white/[0.08] bg-white/[0.05] px-2.5 py-1 text-[11px] font-medium text-[var(--text-secondary)]">
                          <span className={`size-1.5 rounded-full ${dotColor}`} />
                          {isCompleted
                            ? getProjectStatusLabel("completed", locale)
                            : getProjectHealthLabel(project.health, locale)}
                        </span>

                        {isAdmin && (
                          <div className="flex items-center">
                            {isCompleted ? (
                              <button
                                type="button"
                                title="بازیابی پروژه"
                                aria-label="بازیابی پروژه"
                                onClick={() => handleRestoreProject(project)}
                                className="rounded-full p-1.5 text-[var(--text-muted)] hover:bg-emerald-500/10 hover:text-emerald-400 transition-colors cursor-pointer"
                              >
                                <RotateCcw size={13} />
                              </button>
                            ) : (
                              <button
                                type="button"
                                title="تکمیل پروژه"
                                aria-label="تکمیل پروژه"
                                onClick={() => handleCompleteProject(project)}
                                className="rounded-full p-1.5 text-[var(--text-muted)] hover:bg-emerald-500/10 hover:text-emerald-400 transition-colors cursor-pointer"
                              >
                                <CheckCircle2 size={13} />
                              </button>
                            )}
                            <button
                              type="button"
                              title="حذف پروژه"
                              aria-label="حذف پروژه"
                              onClick={() => {
                                setDeleteError("");
                                setDeleteConfirmText("");
                                setProjectToDelete(project);
                              }}
                              className="rounded-full p-1.5 text-[var(--text-muted)] hover:bg-rose-500/10 hover:text-rose-400 transition-colors cursor-pointer"
                            >
                              <Trash2 size={13} />
                            </button>
                          </div>
                        )}
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </section>

      {/* ======================================================
          PORTALED MODALS (Full-screen blur, never trapped)
          ====================================================== */}

      {/* Create Project Modal */}
      {mounted &&
        createOpen &&
        createPortal(
          <div
            className="fixed inset-0 z-[100] flex items-center justify-center bg-black/75 backdrop-blur-md p-4"
            onClick={() => setCreateOpen(false)}
          >
            <div
              className="fd-card w-full max-w-[500px] border border-white/12 p-6 shadow-2xl"
              onClick={(e) => e.stopPropagation()}
              dir="rtl"
            >
              <div className="flex items-center justify-between border-b border-[var(--border-hairline)] pb-3">
                <h2 className="text-[17px] font-bold text-[var(--text-primary)]">
                  ایجاد پروژه جدید
                </h2>
                <button
                  type="button"
                  onClick={() => setCreateOpen(false)}
                  aria-label="بستن"
                  className="fd-control p-1.5 text-[var(--text-muted)] hover:bg-white/[0.06] cursor-pointer"
                >
                  <X size={18} />
                </button>
              </div>

              {error && (
                <div className="mt-3 fd-control flex items-center gap-2 bg-rose-500/10 border border-rose-500/25 p-2.5 text-[13px] text-rose-400">
                  <AlertCircle size={15} />
                  {error}
                </div>
              )}

              <form onSubmit={handleCreateProject} className="mt-4 space-y-4">
                <div>
                  <label className="block text-[12px] font-medium text-[var(--text-secondary)] mb-1">
                    نام پروژه <span className="text-[#f5b841]">*</span>
                  </label>
                  <Input
                    value={name}
                    onChange={(e) => {
                      setName(e.target.value);
                      if (error) setError("");
                    }}
                    placeholder="مثال: بازطراحی سامانه پرداخت"
                    className="bg-[var(--bg-recessed)] border-[var(--border-hairline)]"
                    autoFocus
                  />
                </div>

                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="block text-[12px] font-medium text-[var(--text-secondary)] mb-1">
                      کلید پروژه (لاتین) <span className="text-[#f5b841]">*</span>
                    </label>
                    <Input
                      value={key}
                      onChange={(e) => {
                        setKey(e.target.value);
                        if (error) setError("");
                      }}
                      placeholder="مثال: PAY"
                      className="uppercase font-mono text-start bg-[var(--bg-recessed)] border-[var(--border-hairline)]"
                      maxLength={6}
                    />
                  </div>
                  <div>
                    <label className="block text-[12px] font-medium text-[var(--text-secondary)] mb-1">
                      نام تیم
                    </label>
                    <Input
                      value={teamName}
                      onChange={(e) => setTeamName(e.target.value)}
                      placeholder="تیم مهندسی"
                      className="bg-[var(--bg-recessed)] border-[var(--border-hairline)]"
                    />
                  </div>
                </div>

                <div>
                  <label className="block text-[12px] font-medium text-[var(--text-secondary)] mb-1">
                    توضیحات
                  </label>
                  <textarea
                    value={description}
                    onChange={(e) => setDescription(e.target.value)}
                    rows={2}
                    placeholder="شرح مختصری از اهداف و دستاوردهای پروژه..."
                    className="fd-control w-full border border-[var(--border-hairline)] bg-[var(--bg-recessed)] p-2.5 text-[13px] text-[var(--text-primary)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#9db0c7] resize-none"
                  />
                </div>

                <div>
                  <label className="block text-[12px] font-medium text-[var(--text-secondary)] mb-1">
                    مخزن GitHub (اختیاری)
                  </label>
                  <Input
                    value={githubRepo}
                    onChange={(e) => setGithubRepo(e.target.value)}
                    placeholder="مثال: Artin990/engineering-pm"
                    className="font-mono text-start bg-[var(--bg-recessed)] border-[var(--border-hairline)]"
                    dir="ltr"
                  />
                </div>

                <div>
                  <JalaliDatePicker
                    label="تاریخ هدف و سررسید پروژه (شمسی)"
                    value={targetDate}
                    onChange={setTargetDate}
                    placeholder="انتخاب تاریخ"
                  />
                </div>

                <div className="mt-6 flex justify-end gap-2 border-t border-[var(--border-hairline)] pt-4">
                  <button
                    type="button"
                    onClick={() => setCreateOpen(false)}
                    className="fd-btn-glass px-4 py-2 text-[12px] cursor-pointer"
                  >
                    انصراف
                  </button>
                  <button
                    type="submit"
                    disabled={saving}
                    className="fd-btn-white inline-flex items-center gap-1.5 px-5 py-2 text-[12px] disabled:opacity-50 cursor-pointer"
                  >
                    <Plus size={15} />
                    {saving ? "در حال ایجاد…" : "ایجاد پروژه"}
                  </button>
                </div>
              </form>
            </div>
          </div>,
          document.body
        )}

      {/* Delete Project Modal */}
      {mounted &&
        projectToDelete &&
        createPortal(
          <div
            className="fixed inset-0 z-[100] flex items-center justify-center bg-black/75 backdrop-blur-md p-4"
            onClick={() => !isDeleting && setProjectToDelete(null)}
          >
            <div
              className="fd-card w-full max-w-[480px] border border-rose-500/35 p-6 shadow-2xl space-y-4"
              onClick={(e) => e.stopPropagation()}
              dir="rtl"
            >
              <div className="flex items-center justify-between border-b border-[var(--border-hairline)] pb-3">
                <div className="flex items-center gap-2 text-rose-400">
                  <AlertCircle className="size-5" />
                  <h2 className="text-[16px] font-bold">
                    حذف دائمی پروژه {projectToDelete.name}
                  </h2>
                </div>
                <button
                  type="button"
                  disabled={isDeleting}
                  onClick={() => setProjectToDelete(null)}
                  className="fd-control p-1.5 text-[var(--text-muted)] hover:bg-white/[0.06] cursor-pointer"
                >
                  <X size={18} />
                </button>
              </div>

              <div className="fd-inner bg-rose-500/10 border-rose-500/25 p-3.5 text-[12px] text-rose-300 space-y-1">
                <p className="font-bold">⚠️ این عملیات غیرقابل بازگشت است!</p>
                <p>
                  تمام تسک‌ها، چرخه‌ها و آمار مربوط به <strong>{projectToDelete.key}</strong> برای همیشه حذف خواهند شد.
                </p>
              </div>

              <div className="space-y-2">
                <label className="block text-[12px] font-medium text-[var(--text-secondary)]">
                  جهت تأیید، کلید <code className="text-rose-400 font-bold">{projectToDelete.key}</code> یا عبارت <code className="text-rose-400 font-bold">حذف</code> را وارد کنید:
                </label>
                <Input
                  value={deleteConfirmText}
                  onChange={(e) => setDeleteConfirmText(e.target.value)}
                  placeholder={projectToDelete.key}
                  disabled={isDeleting}
                  className="font-mono text-start bg-[var(--bg-recessed)] border-[var(--border-hairline)]"
                  dir="ltr"
                  autoFocus
                />
              </div>

              {deleteError && (
                <p className="text-[12px] text-rose-400 bg-rose-500/10 p-2 rounded-lg border border-rose-500/25">
                  {deleteError}
                </p>
              )}

              <div className="flex justify-end gap-2 border-t border-[var(--border-hairline)] pt-4">
                <button
                  type="button"
                  disabled={isDeleting}
                  onClick={() => setProjectToDelete(null)}
                  className="fd-btn-glass px-4 py-2 text-[12px] cursor-pointer"
                >
                  انصراف
                </button>
                <Button
                  type="button"
                  variant="destructive"
                  disabled={
                    isDeleting ||
                    (deleteConfirmText.trim().toUpperCase() !== projectToDelete.key.toUpperCase() &&
                      deleteConfirmText.trim() !== "حذف" &&
                      deleteConfirmText.trim().toUpperCase() !== "DELETE")
                  }
                  onClick={async () => {
                    setIsDeleting(true);
                    setDeleteError("");
                    try {
                      const res = await deleteProjectAction(projectToDelete.key);
                      if (res.ok) {
                        removeProjectFromLocalStorage(projectToDelete.key);
                        setProjectsList((prev) =>
                          prev.filter(
                            (p) => p.key !== projectToDelete.key && p.id !== projectToDelete.id
                          )
                        );
                        setProjectToDelete(null);
                      } else {
                        setDeleteError(res.error || "خطا در حذف پروژه");
                      }
                    } catch (err: unknown) {
                      setDeleteError(
                        err instanceof Error ? err.message : "خطای سیستمی در حذف پروژه"
                      );
                    } finally {
                      setIsDeleting(false);
                    }
                  }}
                >
                  {isDeleting ? "در حال حذف..." : "تأیید و حذف دائمی"}
                </Button>
              </div>
            </div>
          </div>,
          document.body
        )}

      {/* Complete Project Modal */}
      {mounted &&
        projectToComplete &&
        createPortal(
          <div
            className="fixed inset-0 z-[100] flex items-center justify-center bg-black/75 backdrop-blur-md p-4"
            onClick={() => !isCompleting && setProjectToComplete(null)}
          >
            <div
              className="fd-card w-full max-w-[480px] border border-emerald-500/35 p-6 shadow-2xl space-y-4"
              onClick={(e) => e.stopPropagation()}
              dir="rtl"
            >
              <div className="flex items-center justify-between border-b border-[var(--border-hairline)] pb-3">
                <div className="flex items-center gap-2 text-emerald-400">
                  <Award className="size-5 shrink-0" />
                  <h2 className="text-[16px] font-bold text-[var(--text-primary)]">
                    تایید اتمام و تکمیل پروژه
                  </h2>
                </div>
                <button
                  type="button"
                  className="fd-control p-1.5 text-[var(--text-muted)] hover:bg-white/[0.06] cursor-pointer"
                  onClick={() => !isCompleting && setProjectToComplete(null)}
                >
                  <X size={18} />
                </button>
              </div>

              <p className="text-[13px] text-[var(--text-secondary)] leading-relaxed">
                با تایید شما، پروژه{" "}
                <span className="font-bold text-[var(--text-primary)]">
                  «{projectToComplete.name}» ({projectToComplete.key})
                </span>{" "}
                به بخش <span className="text-emerald-400 font-semibold">تکمیل‌شده‌ها</span> منتقل می‌شود.
              </p>

              <div className="space-y-1.5">
                <label className="text-[12px] font-semibold text-[var(--text-secondary)]">
                  درصد موفقیت و رضایت کارفرما:
                </label>
                <Input
                  type="number"
                  min={1}
                  max={100}
                  value={completionSuccessRate}
                  onChange={(e) => {
                    const num = Number(e.target.value);
                    if (e.target.value === "") setCompletionSuccessRate(0);
                    else if (Number.isFinite(num))
                      setCompletionSuccessRate(Math.max(0, Math.min(100, Math.round(num))));
                  }}
                  className="bg-[var(--bg-recessed)] border-[var(--border-hairline)] text-left"
                  dir="ltr"
                />
              </div>

              {completeError && (
                <div className="fd-control bg-rose-500/10 border border-rose-500/25 p-2.5 text-xs text-rose-400">
                  {completeError}
                </div>
              )}

              <div className="flex items-center justify-end gap-2 pt-2 border-t border-[var(--border-hairline)]">
                <button
                  type="button"
                  disabled={isCompleting}
                  onClick={() => setProjectToComplete(null)}
                  className="fd-btn-glass px-4 py-2 text-[12px] cursor-pointer"
                >
                  انصراف
                </button>
                <button
                  type="button"
                  disabled={isCompleting}
                  onClick={confirmCompleteProject}
                  className="fd-btn-white inline-flex items-center gap-1.5 px-5 py-2 text-[12px] cursor-pointer"
                >
                  <CheckCircle2 className="size-4" />
                  {isCompleting ? "در حال ثبت..." : "تایید نهایی"}
                </button>
              </div>
            </div>
          </div>,
          document.body
        )}
    </div>
  );
}
