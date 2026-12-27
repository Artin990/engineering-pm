/* eslint-disable @next/next/no-img-element */
"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { createPortal } from "react-dom";
import Link from "next/link";
import {
  Search,
  RefreshCw,
  Bell,
  Moon,
  Sun,
  ChevronDown,
  Plus,
  X,
  AlertCircle,
  CheckCircle2,
  RotateCcw,
  Trash2,
  Award,
  ArrowUpLeft,
  ArrowDownRight,
  Layers,
  Calendar,
  Cpu,
  FolderKanban,
  ArrowUpDown,
} from "lucide-react";
import {
  AreaChart,
  Area,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import { useTheme } from "next-themes";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { JalaliDatePicker } from "@/components/ui/jalali-date-picker";
import {
  PROJECT_HEALTH_LABEL,
  PROJECT_STATUS_LABEL,
  type Project,
} from "@/components/features/types";
import { faNumber, faDate } from "@/lib/format";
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

interface AreaTooltipProps {
  active?: boolean;
  payload?: Array<{ value?: number; payload?: { label: string; key: string; status: string } }>;
}

function CustomAreaTooltip({ active, payload }: AreaTooltipProps) {
  if (!active || !payload || payload.length === 0) return null;
  const item = payload[0];
  const val = typeof item?.value === "number" ? item.value : 0;
  const meta = item?.payload;
  return (
    <div className="rounded-xl bg-white px-3 py-2 text-[#120e0b] shadow-[0_14px_30px_-8px_rgba(0,0,0,0.65)] border border-black/5">
      <div className="flex items-center justify-between gap-3 text-[10px] font-medium text-[#78716c]">
        <span>{meta?.key || meta?.label}</span>
        <span>↗</span>
      </div>
      <div className="mt-0.5 text-[13px] font-extrabold tabular-nums">
        {faNumber(Math.round(val))}٪ پیشرفت
      </div>
    </div>
  );
}

export default function ProjectsPage() {
  const { isAdmin, profile } = useUserRole();
  const { locale, dir } = useI18n();
  const { resolvedTheme, setTheme } = useTheme();

  const [mounted, setMounted] = useState(false);
  const [projectsList, setProjectsList] = useState<Project[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState<string>("all");
  const [sortBy, setSortBy] = useState<"progress" | "name">("progress");
  const [selectedKey, setSelectedKey] = useState<string | null>(null);
  const [showAllRows, setShowAllRows] = useState(false);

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

  // New project form state
  const [name, setName] = useState("");
  const [key, setKey] = useState("");
  const [description, setDescription] = useState("");
  const [teamName, setTeamName] = useState("تیم مهندسی");
  const [githubRepo, setGithubRepo] = useState("");
  const [targetDate, setTargetDate] = useState("");
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");

  const searchInputRef = useRef<HTMLInputElement>(null);
  const hasHydratedCacheRef = useRef(false);
  const globalChannelRef = useRef<ReturnType<ReturnType<typeof createClient>["channel"]> | null>(null);

  useEffect(() => {
    setMounted(true);
  }, []);

  // Keyboard shortcut (Cmd/Ctrl + Space or K) focuses search
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && (e.key.toLowerCase() === "k" || e.code === "Space")) {
        e.preventDefault();
        searchInputRef.current?.focus();
      }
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
      // Fallback to local cache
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
          `پروژه «${projectToComplete.name}» با موفقیت تایید و به تکمیل‌شده‌ها منتقل شد.`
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
        setCompleteSuccessMsg(`پروژه «${project.name}» به پروژه‌های فعال بازگردانده شد.`);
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
      // Offline fallback already saved locally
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

  // Real derived metrics (zero fabricated values)
  const filteredProjects = useMemo(() => {
    const q = search.trim().toLowerCase();
    const list = projectsList.filter((p) => {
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
    return [...list].sort((a, b) =>
      sortBy === "progress" ? b.progress - a.progress : a.name.localeCompare(b.name, "fa")
    );
  }, [projectsList, search, statusFilter, sortBy]);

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
        (acc, p) => acc + (p.counts?.todo || 0) + (p.counts?.inProgress || 0) + (p.counts?.inReview || 0),
        0
      ),
    [projectsList]
  );
  const totalDoneTasks = useMemo(
    () => projectsList.reduce((acc, p) => acc + (p.counts?.done || 0), 0),
    [projectsList]
  );
  const blockedCount = useMemo(
    () => projectsList.reduce((acc, p) => acc + (p.counts?.blocked || 0), 0),
    [projectsList]
  );

  // Stacked deck (up to 3 real projects)
  const deckProjects = useMemo(() => {
    if (filteredProjects.length === 0) return [];
    const activeIdx = selectedKey
      ? filteredProjects.findIndex((p) => p.key === selectedKey)
      : 0;
    const frontIdx = activeIdx >= 0 ? activeIdx : 0;
    const front = filteredProjects[frontIdx];
    const others = filteredProjects.filter((_, i) => i !== frontIdx).slice(0, 2);
    return [front, ...others];
  }, [filteredProjects, selectedKey]);

  const activeProject = deckProjects[0] || null;

  // Real Recharts data for Hero Area Chart
  const areaChartData = useMemo(() => {
    if (filteredProjects.length === 0) {
      return [];
    }
    return filteredProjects.map((p) => ({
      label: p.name.length > 12 ? `${p.name.slice(0, 12)}…` : p.name,
      key: p.key,
      progress: Math.round((p.progress || 0) * 100),
      status: PROJECT_STATUS_LABEL[p.status],
    }));
  }, [filteredProjects]);

  // Real bar comparison data (up to 6 projects)
  const barProjects = useMemo(() => filteredProjects.slice(0, 6), [filteredProjects]);
  const visibleRows = showAllRows ? filteredProjects : filteredProjects.slice(0, 4);

  const activeRatio =
    projectsList.length > 0
      ? Math.round((activeProjects.length / projectsList.length) * 100)
      : 0;

  const isDark = mounted && resolvedTheme === "dark";
  const handleLabel = profile.email ? `@${profile.email.split("@")[0]}` : "@workspace";

  return (
    <div className="space-y-4 w-full" dir={dir}>
      {/* ======================================================
          TOP UTILITY BAR (Exact reference header)
          ====================================================== */}
      <header className="flex flex-wrap items-center justify-between gap-3">
        {/* Search bar with keyboard shortcut pill */}
        <div className="relative flex-1 min-w-[220px] max-w-[440px]">
          <Search className="pointer-events-none absolute start-3.5 top-1/2 size-4 -translate-y-1/2 text-[var(--text-muted)]" />
          <input
            ref={searchInputRef}
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder={locale === "fa" ? "جستجوی پروژه یا کلید..." : "Search projects..."}
            aria-label={locale === "fa" ? "جستجوی پروژه" : "Search projects"}
            className="fd-control w-full border border-[var(--border-hairline)] bg-[var(--bg-card)] ps-10 pe-24 py-2.5 text-[13px] text-[var(--text-primary)] placeholder-[var(--text-muted)] focus:border-[#ff6a1a]/50 focus:outline-none transition-colors"
          />
          {search ? (
            <button
              type="button"
              onClick={() => setSearch("")}
              aria-label="Clear search"
              className="absolute end-3 top-1/2 -translate-y-1/2 text-[var(--text-muted)] hover:text-[var(--text-primary)] cursor-pointer"
            >
              <X size={14} />
            </button>
          ) : (
            <span
              dir="ltr"
              className="hidden sm:inline-flex items-center rounded-full border border-[var(--border-hairline)] bg-[var(--bg-recessed)] px-2.5 py-0.5 text-[10px] font-semibold text-[var(--text-muted)] absolute end-2.5 top-1/2 -translate-y-1/2 pointer-events-none"
            >
              ⌘ + Space
            </span>
          )}
        </div>

        {/* Right utility cluster */}
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => fetchProjects(true)}
            disabled={refreshing}
            title={locale === "fa" ? "بروزرسانی پروژه‌ها" : "Refresh"}
            aria-label="Refresh projects"
            className="flex size-10 items-center justify-center rounded-full border border-[var(--border-hairline)] bg-[var(--bg-card)] text-[var(--text-secondary)] hover:border-[var(--border-strong)] hover:text-[var(--text-primary)] transition-colors cursor-pointer"
          >
            <RefreshCw size={15} className={refreshing ? "animate-spin text-[#ff7b2e]" : ""} />
          </button>

          <Link
            href="/chat"
            title={locale === "fa" ? "اعلان‌ها و چت تیم" : "Notifications & Chat"}
            aria-label="Notifications"
            className="relative flex size-10 items-center justify-center rounded-full border border-[var(--border-hairline)] bg-[var(--bg-card)] text-[var(--text-secondary)] hover:border-[var(--border-strong)] hover:text-[var(--text-primary)] transition-colors"
          >
            <Bell size={15} />
            {blockedCount > 0 && (
              <span className="absolute end-2.5 top-2.5 size-2 rounded-full bg-[#ff6a1a] ring-2 ring-[var(--bg-card)]" />
            )}
          </Link>

          <button
            type="button"
            onClick={() => setTheme(isDark ? "light" : "dark")}
            title={isDark ? "حالت روشن" : "حالت تیره"}
            aria-label="Toggle theme"
            className="flex size-10 items-center justify-center rounded-full border border-[var(--border-hairline)] bg-[var(--bg-card)] text-[var(--text-secondary)] hover:border-[var(--border-strong)] hover:text-[var(--text-primary)] transition-colors cursor-pointer"
          >
            {isDark ? <Sun size={15} /> : <Moon size={15} />}
          </button>

          <Link
            href="/settings"
            className="flex items-center gap-2.5 rounded-full border border-[var(--border-hairline)] bg-[var(--bg-card)] py-1 ps-1.5 pe-3 hover:border-[var(--border-strong)] transition-colors"
          >
            <span className="flex size-8 shrink-0 items-center justify-center rounded-full bg-gradient-to-br from-[#ff8842] to-[#e0520d] text-white text-[12px] font-bold overflow-hidden">
              {profile.avatar && profile.avatar.startsWith("http") ? (
                <img src={profile.avatar} alt={profile.name} className="size-full object-cover" />
              ) : (
                profile.name?.charAt(0) || "ک"
              )}
            </span>
            <span className="hidden sm:flex flex-col leading-tight min-w-0">
              <span className="truncate max-w-[120px] text-[12px] font-bold text-[var(--text-primary)]">
                {profile.name}
              </span>
              <span className="truncate max-w-[120px] text-[10px] text-[var(--text-muted)]" dir="ltr">
                {handleLabel}
              </span>
            </span>
            <ChevronDown size={13} className="hidden sm:block text-[var(--text-muted)]" />
          </Link>
        </div>
      </header>

      {/* Success Toast */}
      {completeSuccessMsg && (
        <div className="fd-inner flex items-center gap-2 border-emerald-500/30 bg-emerald-500/10 px-4 py-2.5 text-[13px] text-emerald-400">
          <CheckCircle2 className="size-4 shrink-0 text-emerald-400" />
          <span className="font-medium">{completeSuccessMsg}</span>
        </div>
      )}

      {/* ======================================================
          MAIN BENTO GRID (Exact 8 + 4 column architecture)
          ====================================================== */}
      <div className="grid grid-cols-1 gap-4 xl:grid-cols-12 items-stretch">
        {/* LEFT/START 8-COL MAIN AREA */}
        <div className="xl:col-span-8 flex flex-col gap-4 min-w-0">
          {/* 1. HERO ORANGE AREA CHART CARD */}
          <section className="fd-card p-5 flex flex-col justify-between min-h-[300px]">
            <div className="flex flex-wrap items-start justify-between gap-3 mb-3">
              <div>
                <p className="text-[13px] font-medium text-[var(--text-secondary)]">
                  {locale === "fa" ? "شاخص پیشرفت کل پروژه‌ها" : "Total Progress Overview"}
                </p>
                <div className="mt-1 flex flex-wrap items-baseline gap-2.5">
                  <span className="text-[30px] sm:text-[34px] font-bold tracking-tight text-[var(--text-primary)] tabular-nums leading-none">
                    {loading ? "—" : `${faNumber(avgProgress)}٪`}
                  </span>
                  <span className="inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-[11px] font-bold fd-emerald-pill tabular-nums">
                    ↑ {faNumber(activeProjects.length)} {locale === "fa" ? "فعال" : "active"}
                  </span>
                </div>
              </div>

              {/* Filter Pill Track (matches 1 year / 6 month / 3 month / 1 month) */}
              <div className="inline-flex items-center gap-1 rounded-full border border-[var(--border-hairline)] bg-[var(--bg-recessed)] p-1">
                {[
                  { key: "all", label: locale === "fa" ? "همه" : "All" },
                  { key: "active", label: locale === "fa" ? "فعال" : "Active" },
                  { key: "archived", label: locale === "fa" ? "تکمیل‌شده" : "Done" },
                ].map((tab) => {
                  const isAct = statusFilter === tab.key;
                  return (
                    <button
                      key={tab.key}
                      type="button"
                      onClick={() => setStatusFilter(tab.key)}
                      className={`rounded-full px-3 py-1 text-[11px] font-semibold transition-all cursor-pointer ${
                        isAct
                          ? "bg-white/[0.12] text-[var(--text-primary)] shadow-xs"
                          : "text-[var(--text-muted)] hover:text-[var(--text-primary)]"
                      }`}
                    >
                      {tab.label}
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Area Chart */}
            <div className="h-[175px] w-full" dir="ltr">
              {loading ? (
                <div className="h-full w-full rounded-2xl bg-white/[0.04] animate-pulse" />
              ) : areaChartData.length === 0 ? (
                <div className="flex h-full flex-col items-center justify-center rounded-2xl border border-dashed border-[var(--border-hairline)] text-center px-4">
                  <Layers className="size-7 text-[var(--text-muted)] mb-2" />
                  <p className="text-[13px] font-semibold text-[var(--text-primary)]">
                    {!isAdmin && projectsList.length === 0
                      ? "هنوز پروژه‌ای به حساب شما تخصیص داده نشده است"
                      : "داده‌ای برای رسم نمودار موجود نیست"}
                  </p>
                  <p className="text-[11px] text-[var(--text-muted)] mt-0.5">
                    {!isAdmin && projectsList.length === 0
                      ? "پس از افزوده‌شدن به یک پروژه توسط مدیرعامل، آمار پیشرفت اینجا نمایش داده می‌شود."
                      : "فیلتر را تغییر دهید یا پروژه جدیدی اضافه کنید."}
                  </p>
                </div>
              ) : (
                <ResponsiveContainer width="100%" height="100%">
                  <AreaChart data={areaChartData} margin={{ top: 12, right: 12, left: -24, bottom: 0 }}>
                    <defs>
                      <linearGradient id="fdOrangeArea" x1="0" y1="0" x2="0" y2="1">
                        <stop offset="0%" stopColor="#ff7b2e" stopOpacity={0.55} />
                        <stop offset="55%" stopColor="#d9520e" stopOpacity={0.22} />
                        <stop offset="100%" stopColor="#15120f" stopOpacity={0} />
                      </linearGradient>
                    </defs>
                    <XAxis
                      dataKey="key"
                      axisLine={false}
                      tickLine={false}
                      tick={{ fill: "#8b8279", fontSize: 11 }}
                    />
                    <YAxis
                      domain={[0, 100]}
                      axisLine={false}
                      tickLine={false}
                      tick={{ fill: "#8b8279", fontSize: 10 }}
                      tickFormatter={(v) => `${v}%`}
                    />
                    <Tooltip
                      content={<CustomAreaTooltip />}
                      cursor={{ stroke: "rgba(255,255,255,0.18)", strokeDasharray: "4 4" }}
                    />
                    <Area
                      type="monotone"
                      dataKey="progress"
                      stroke="#ff7b2e"
                      strokeWidth={2.5}
                      fill="url(#fdOrangeArea)"
                      activeDot={{
                        r: 6,
                        fill: "#ffffff",
                        stroke: "#ff7b2e",
                        strokeWidth: 3,
                      }}
                    />
                  </AreaChart>
                </ResponsiveContainer>
              )}
            </div>

            {/* Bottom Emerald Timeline Bar + Legend (exact match to reference) */}
            <div className="mt-4 space-y-2.5">
              <div className="h-1.5 w-full overflow-hidden rounded-full bg-white/[0.08]">
                <div
                  className="h-full rounded-full bg-gradient-to-l from-[#34d399] to-[#059669] shadow-[0_0_12px_rgba(34,197,139,0.65)] transition-all duration-500"
                  style={{ width: `${activeRatio}%` }}
                />
              </div>
              <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] text-[var(--text-muted)]">
                <span className="tabular-nums">
                  {locale === "fa"
                    ? `مجموع پروژه‌ها: ${faNumber(projectsList.length)} (${faNumber(completedProjects.length)} تکمیل‌شده)`
                    : `Total projects: ${projectsList.length} (${completedProjects.length} done)`}
                </span>
                <div className="flex items-center gap-4">
                  <span className="inline-flex items-center gap-1.5 text-[var(--text-secondary)]">
                    <span className="size-2.5 rounded-[3px] bg-white" />
                    {locale === "fa" ? "پیشرفت واقعی" : "Actual progress"}
                  </span>
                  <span className="inline-flex items-center gap-1.5 text-[var(--text-secondary)]">
                    <span className="size-2.5 rounded-[3px] bg-[#22c58b]" />
                    {locale === "fa" ? "نسبت فعال" : "Active ratio"}
                  </span>
                </div>
              </div>
            </div>
          </section>

          {/* 2. BOTTOM SPLIT ROW: Sunset Orange Card + Emerald Bar Comparison Card */}
          <div className="grid grid-cols-1 gap-4 md:grid-cols-12 flex-1">
            {/* Sunset Orange Ambient Card (matches "Trusted by Thousands") */}
            <section className="fd-card-orange p-5 md:col-span-5 flex flex-col justify-between min-h-[268px]">
              {/* Decorative subtle dark concentric rings */}
              <div
                aria-hidden="true"
                className="pointer-events-none absolute -bottom-16 -end-12 size-44 rounded-full border-[18px] border-black/35 bg-black/20"
              />
              <div
                aria-hidden="true"
                className="pointer-events-none absolute -bottom-8 -end-4 size-24 rounded-full border-[10px] border-white/10"
              />

              <div className="relative z-10 space-y-2">
                <h2 className="text-[20px] font-bold leading-snug text-white">
                  {isAdmin
                    ? locale === "fa"
                      ? "هدایت هوشمند تیم مهندسی"
                      : "Lead Your Engineering Team"
                    : locale === "fa"
                      ? "همراه تیم در FlowDeck"
                      : "Collaborate in FlowDeck"}
                </h2>
                <p className="text-[12px] leading-relaxed text-white/80">
                  {isAdmin
                    ? locale === "fa"
                      ? "پروژه جدید بسازید، مخزن گیت‌هاب متصل کنید و سرعت اسپرینت‌ها را زنده رصد کنید."
                      : "Create new projects, link GitHub repos, and monitor sprint velocity in real time."
                    : locale === "fa"
                      ? "در چت تیمی پیام بفرستید و وضعیت تسک‌های تخصیص‌یافته خود را پیگیری کنید."
                      : "Connect with your team in chat and track your assigned tasks."}
                </p>

                {/* Member/Project avatar stack + orange '+' badge */}
                <div className="pt-2 flex items-center">
                  <div className="flex -space-x-2 rtl:space-x-reverse">
                    {projectsList.slice(0, 3).map((p) => (
                      <span
                        key={p.id}
                        title={p.name}
                        className="flex size-8 items-center justify-center rounded-full border-2 border-[#2a170c] bg-[#1a1410] text-[10px] font-bold text-white uppercase"
                      >
                        {p.key.slice(0, 2)}
                      </span>
                    ))}
                    <span className="flex size-8 items-center justify-center rounded-full border-2 border-[#2a170c] bg-[#ff7b2e] text-white">
                      <Plus size={14} />
                    </span>
                  </div>
                </div>
              </div>

              <div className="relative z-10 pt-5">
                {isAdmin ? (
                  <button
                    type="button"
                    onClick={() => setCreateOpen(true)}
                    className="fd-btn-white w-full py-2.5 text-[13px] cursor-pointer"
                  >
                    {locale === "fa" ? "ایجاد پروژه جدید" : "New Project"}
                  </button>
                ) : (
                  <Link
                    href="/chat"
                    className="fd-btn-white flex w-full items-center justify-center py-2.5 text-[13px]"
                  >
                    {locale === "fa" ? "ورود به چت تیم" : "Open Team Chat"}
                  </Link>
                )}
              </div>
            </section>

            {/* Vertical Bar Comparison Card (matches "Investments" card with glowing emerald bar) */}
            <section className="fd-card p-5 md:col-span-7 flex flex-col justify-between min-h-[268px]">
              <div className="flex flex-wrap items-start justify-between gap-2">
                <div>
                  <h2 className="text-[15px] font-semibold text-[var(--text-primary)]">
                    {locale === "fa" ? "مقایسه پروژه‌ها" : "Project Progress"}
                  </h2>
                  <div className="mt-1 flex items-baseline gap-2">
                    <span className="text-[22px] font-bold text-[var(--text-primary)] tabular-nums">
                      {faNumber(totalOpenTasks)}
                    </span>
                    <span className="text-[11px] text-[var(--text-muted)]">
                      {locale === "fa" ? "تسک باز" : "open tasks"}
                    </span>
                    <span className="inline-flex items-center rounded-full px-2 py-0.5 text-[10px] font-bold fd-emerald-pill tabular-nums">
                      +{faNumber(totalDoneTasks)} {locale === "fa" ? "انجام‌شده" : "done"}
                    </span>
                  </div>
                </div>

                <div className="flex items-center gap-1.5">
                  <button
                    type="button"
                    onClick={() => setSortBy((s) => (s === "progress" ? "name" : "progress"))}
                    className="inline-flex items-center gap-1 rounded-full border border-[var(--border-hairline)] bg-[var(--bg-recessed)] px-3 py-1 text-[11px] font-medium text-[var(--text-secondary)] hover:border-[var(--border-strong)] cursor-pointer"
                  >
                    <ArrowUpDown size={11} />
                    <span>{sortBy === "progress" ? (locale === "fa" ? "پیشرفت" : "Progress") : (locale === "fa" ? "نام" : "Name")}</span>
                  </button>
                </div>
              </div>

              {/* Custom Vertical Bars (Emerald active bar with glowing pill cap) */}
              {barProjects.length === 0 ? (
                <div className="flex flex-1 items-center justify-center text-[12px] text-[var(--text-muted)] py-8">
                  {locale === "fa" ? "پروژه‌ای برای مقایسه ثبت نشده است." : "No projects to compare yet."}
                </div>
              ) : (
                <div className="mt-4 flex items-end justify-between gap-2.5 h-[160px] pt-8">
                  {barProjects.map((p, idx) => {
                    const pct = Math.round((p.progress || 0) * 100);
                    const isActive = activeProject?.key === p.key || (!activeProject && idx === 0);
                    const barHeight = Math.max(18, Math.round((pct / 100) * 108));
                    return (
                      <button
                        key={p.id}
                        type="button"
                        onClick={() => setSelectedKey(p.key)}
                        className="group flex flex-1 flex-col items-center justify-end gap-2 h-full cursor-pointer focus:outline-none"
                      >
                        <span
                          className={`tabular-nums transition-all ${
                            isActive
                              ? "rounded-full bg-gradient-to-r from-[#34d399] to-[#10b981] px-2 py-0.5 text-[10px] font-extrabold text-[#061811] shadow-[0_6px_18px_rgba(34,197,139,0.5)]"
                              : "text-[10px] font-semibold text-[var(--text-muted)] group-hover:text-[var(--text-primary)]"
                          }`}
                        >
                          {faNumber(pct)}٪
                        </span>
                        <div
                          style={{ height: `${barHeight}px` }}
                          className={`w-full max-w-[44px] rounded-t-xl border-t transition-all duration-300 ${
                            isActive
                              ? "border-[#6ee7b7]/60 bg-gradient-to-b from-[#22c58b] via-[#0e6b4c]/70 to-[#15120f]/10 shadow-[0_-4px_24px_-4px_rgba(34,197,139,0.45)]"
                              : "border-[#ff823a]/30 bg-gradient-to-b from-[#784323]/65 via-[#3d2517]/40 to-transparent group-hover:from-[#a85a2a]/70"
                          }`}
                        />
                        <span
                          className={`text-[10px] font-semibold uppercase tracking-wide ${
                            isActive ? "text-[var(--text-primary)]" : "text-[var(--text-muted)]"
                          }`}
                        >
                          {p.key.slice(0, 4)}
                        </span>
                      </button>
                    );
                  })}
                </div>
              )}
            </section>
          </div>
        </div>

        {/* ======================================================
            RIGHT/END 4-COL TALL SPOTLIGHT CARD
            (Stacked Amber Project Cards + Action Buttons + Recent List)
            ====================================================== */}
        <aside className="xl:col-span-4 fd-card p-3.5 flex flex-col gap-4 min-w-0">
          {/* Amber/Orange Ambient Stacked Project Cards */}
          <div className="fd-card-amber p-4 flex flex-col justify-between">
            <div className="flex items-center justify-between mb-4">
              <h2 className="text-[14px] font-bold text-white">
                {locale === "fa" ? "پروژه‌های من" : "My projects"}
              </h2>
              {isAdmin && (
                <button
                  type="button"
                  onClick={() => setCreateOpen(true)}
                  className="inline-flex items-center gap-1 rounded-full bg-white/15 hover:bg-white/25 px-3 py-1 text-[11px] font-semibold text-white backdrop-blur-md transition-colors cursor-pointer"
                >
                  <Plus size={12} />
                  <span>{locale === "fa" ? "افزودن" : "Add new"}</span>
                </button>
              )}
            </div>

            {loading ? (
              <div className="h-[180px] rounded-2xl bg-black/30 animate-pulse" />
            ) : deckProjects.length === 0 ? (
              <div className="flex flex-col items-center justify-center rounded-2xl border border-white/15 bg-black/35 py-10 px-4 text-center">
                <FolderKanban className="size-8 text-white/70 mb-2" />
                <p className="text-[13px] font-semibold text-white">
                  {locale === "fa" ? "پروژه‌ای فعال نیست" : "No projects yet"}
                </p>
              </div>
            ) : (
              <div className="relative pt-1">
                {/* Back Stacked Cards (exact fanning deck visual) */}
                {deckProjects[2] && (
                  <button
                    type="button"
                    onClick={() => setSelectedKey(deckProjects[2].key)}
                    className="mx-6 -mb-8 flex w-[calc(100%-3rem)] items-center justify-between rounded-t-2xl border border-white/15 bg-[#332219]/75 px-4 py-2.5 text-[11px] text-white/75 backdrop-blur-sm hover:bg-[#3f2a1f]/90 transition-colors cursor-pointer"
                  >
                    <span className="font-bold uppercase tracking-wider">{deckProjects[2].key}</span>
                    <span className="tabular-nums">{faNumber(Math.round(deckProjects[2].progress * 100))}٪</span>
                  </button>
                )}
                {deckProjects[1] && (
                  <button
                    type="button"
                    onClick={() => setSelectedKey(deckProjects[1].key)}
                    className="mx-3 -mb-7 flex w-[calc(100%-1.5rem)] items-center justify-between rounded-t-2xl border border-white/15 bg-[#241b16]/85 px-4 py-2.5 text-[11px] text-white/85 backdrop-blur-md hover:bg-[#2c211b] transition-colors cursor-pointer"
                  >
                    <span className="font-bold uppercase tracking-wider">{deckProjects[1].key}</span>
                    <span className="tabular-nums">{faNumber(Math.round(deckProjects[1].progress * 100))}٪</span>
                  </button>
                )}

                {/* Front Active Hero Card */}
                {activeProject && (
                  <Link
                    href={`/projects/${activeProject.key}`}
                    className="relative z-10 block rounded-2xl border border-white/18 bg-gradient-to-br from-[#2a2521]/95 via-[#181512]/98 to-[#0e0c0a] p-5 shadow-[0_18px_36px_-12px_rgba(0,0,0,0.75)] hover:border-white/30 transition-all"
                  >
                    <div className="flex items-center justify-between">
                      <span className="inline-flex items-center gap-1.5 text-[12px] font-extrabold uppercase tracking-wider text-white">
                        <span className="size-2 rounded-full bg-[#ff7b2e]" />
                        {activeProject.key}
                      </span>
                      <Cpu size={18} className="text-white/55" />
                    </div>

                    <p className="mt-5 text-[11px] text-white/60 truncate">
                      {activeProject.name}
                    </p>
                    <div className="mt-1 flex items-center justify-between gap-2">
                      <span className="text-[28px] font-bold tracking-tight text-white tabular-nums leading-none">
                        {faNumber(Math.round((activeProject.progress || 0) * 100))}٪
                      </span>
                      <span className="inline-flex items-center gap-1 rounded-full bg-emerald-500/20 border border-emerald-400/30 px-2.5 py-0.5 text-[11px] font-bold text-emerald-300">
                        {activeProject.status === "completed"
                          ? "تکمیل‌شده"
                          : PROJECT_HEALTH_LABEL[activeProject.health]}
                      </span>
                    </div>
                  </Link>
                )}
              </div>
            )}

            {/* Two side-by-side Action Pill Buttons (matches Request / Transfer) */}
            <div className="mt-4 grid grid-cols-2 gap-2.5">
              {activeProject ? (
                <>
                  <Link
                    href={`/projects/${activeProject.key}`}
                    className="fd-btn-glass flex items-center justify-center gap-1.5 py-2.5 text-[12px]"
                  >
                    <ArrowDownRight size={14} />
                    <span>{locale === "fa" ? "مشاهده" : "Overview"}</span>
                  </Link>
                  <Link
                    href={`/projects/${activeProject.key}/issues`}
                    className="fd-btn-orange flex items-center justify-center gap-1.5 py-2.5 text-[12px]"
                  >
                    <ArrowUpLeft size={14} />
                    <span>{locale === "fa" ? "بورد تسک‌ها" : "Issues Board"}</span>
                  </Link>
                </>
              ) : isAdmin ? (
                <button
                  type="button"
                  onClick={() => setCreateOpen(true)}
                  className="fd-btn-orange col-span-2 flex items-center justify-center gap-1.5 py-2.5 text-[12px] cursor-pointer"
                >
                  <Plus size={14} />
                  <span>{locale === "fa" ? "ایجاد اولین پروژه" : "Create First Project"}</span>
                </button>
              ) : null}
            </div>
          </div>

          {/* Recent Projects List (matches "Recent Transactions" below the deck) */}
          <div className="flex flex-1 flex-col px-1.5 pb-1">
            <div className="mb-3 flex items-center justify-between">
              <h3 className="text-[14px] font-semibold text-[var(--text-primary)]">
                {locale === "fa" ? "لیست پروژه‌ها" : "Recent Projects"}
              </h3>
              {filteredProjects.length > 4 && (
                <button
                  type="button"
                  onClick={() => setShowAllRows((v) => !v)}
                  className="text-[11px] font-semibold text-[var(--text-muted)] hover:text-[#ff7b2e] transition-colors cursor-pointer"
                >
                  {showAllRows
                    ? locale === "fa"
                      ? "نمایش کمتر"
                      : "Show Less"
                    : locale === "fa"
                      ? "مشاهده همه"
                      : "View All"}
                </button>
              )}
            </div>

            {loading ? (
              <div className="space-y-2">
                {[1, 2, 3].map((i) => (
                  <div key={i} className="fd-inner h-16 animate-pulse" />
                ))}
              </div>
            ) : visibleRows.length === 0 ? (
              <div className="fd-inner flex flex-1 flex-col items-center justify-center py-8 text-center text-[12px] text-[var(--text-muted)]">
                <p>
                  {search
                    ? "پروژه‌ای با این جستجو یافت نشد."
                    : "هنوز پروژه‌ای ثبت نشده است."}
                </p>
              </div>
            ) : (
              <div className="space-y-2">
                {visibleRows.map((project) => {
                  const isCompleted =
                    project.status === "completed" || project.status === "archived";
                  const isSel = activeProject?.key === project.key;
                  const pct = Math.round((project.progress || 0) * 100);
                  return (
                    <div
                      key={project.id}
                      onClick={() => setSelectedKey(project.key)}
                      className={`fd-inner flex items-center justify-between gap-2.5 p-2.5 transition-all cursor-pointer ${
                        isSel
                          ? "border-[#ff7b2e]/40 bg-white/[0.06]"
                          : "hover:bg-white/[0.045]"
                      }`}
                    >
                      <div className="flex items-center gap-2.5 min-w-0">
                        <span
                          className={`fd-control flex size-10 shrink-0 items-center justify-center text-[11px] font-bold uppercase ${
                            isCompleted
                              ? "bg-emerald-500/15 text-emerald-400 border border-emerald-500/25"
                              : "bg-white/[0.06] text-white border border-white/10"
                          }`}
                        >
                          {project.key.slice(0, 3)}
                        </span>
                        <div className="min-w-0">
                          <Link
                            href={`/projects/${project.key}`}
                            onClick={(e) => e.stopPropagation()}
                            className="block truncate text-[13px] font-semibold text-[var(--text-primary)] hover:text-[#ff823a] transition-colors"
                          >
                            {project.name}
                          </Link>
                          <p className="truncate text-[10px] text-[var(--text-muted)] flex items-center gap-1">
                            <Calendar size={10} />
                            {project.targetDate
                              ? faDate(project.targetDate)
                              : PROJECT_STATUS_LABEL[project.status]}
                          </p>
                        </div>
                      </div>

                      <div className="flex items-center gap-1 shrink-0">
                        <span
                          className={`text-[12px] font-bold tabular-nums px-1.5 ${
                            isCompleted || project.health === "on_track"
                              ? "text-[#34d399]"
                              : "text-[#ff823a]"
                          }`}
                        >
                          {isCompleted ? "۱۰۰٪" : `${faNumber(pct)}٪`}
                        </span>

                        {isAdmin && (
                          <div
                            className="flex items-center"
                            onClick={(e) => e.stopPropagation()}
                          >
                            {isCompleted ? (
                              <button
                                type="button"
                                title="بازیابی به فعال"
                                aria-label="بازیابی پروژه"
                                onClick={() => handleRestoreProject(project)}
                                className="p-1.5 rounded-lg text-[var(--text-muted)] hover:text-[#34d399] hover:bg-emerald-500/10 transition-colors cursor-pointer"
                              >
                                <RotateCcw size={13} />
                              </button>
                            ) : (
                              <button
                                type="button"
                                title="تکمیل پروژه"
                                aria-label="تکمیل پروژه"
                                onClick={() => handleCompleteProject(project)}
                                className="p-1.5 rounded-lg text-[var(--text-muted)] hover:text-[#34d399] hover:bg-emerald-500/10 transition-colors cursor-pointer"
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
                              className="p-1.5 rounded-lg text-[var(--text-muted)] hover:text-rose-400 hover:bg-rose-500/10 transition-colors cursor-pointer"
                            >
                              <Trash2 size={13} />
                            </button>
                          </div>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        </aside>
      </div>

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
              className="fd-card w-full max-w-[500px] p-6 shadow-2xl border border-white/10"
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
                  className="fd-control p-1.5 text-[var(--text-muted)] hover:bg-white/[0.06] hover:text-[var(--text-primary)] cursor-pointer"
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
                    نام پروژه <span className="text-[#ff6a1a]">*</span>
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
                      کلید پروژه (لاتین) <span className="text-[#ff6a1a]">*</span>
                    </label>
                    <Input
                      value={key}
                      onChange={(e) => {
                        setKey(e.target.value);
                        if (error) setError("");
                      }}
                      placeholder="مثال: PAY"
                      className="uppercase text-start bg-[var(--bg-recessed)] border-[var(--border-hairline)]"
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
                    className="fd-control w-full border border-[var(--border-hairline)] bg-[var(--bg-recessed)] p-2.5 text-[13px] text-[var(--text-primary)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#ff6a1a] resize-none"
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
                    className="text-start bg-[var(--bg-recessed)] border-[var(--border-hairline)]"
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
                    className="fd-btn-orange inline-flex items-center gap-1.5 px-5 py-2 text-[12px] disabled:opacity-50 cursor-pointer"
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
                  className="text-start bg-[var(--bg-recessed)] border-[var(--border-hairline)]"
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
                  className="fd-btn-orange inline-flex items-center gap-1.5 px-5 py-2 text-[12px] cursor-pointer"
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
