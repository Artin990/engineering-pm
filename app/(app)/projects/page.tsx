"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { createPortal } from "react-dom";
import Link from "next/link";
import {
  Plus,
  RefreshCw,
  Search,
  X,
  AlertCircle,
  CheckCircle2,
  RotateCcw,
  Trash2,
  Award,
  Layers,
  Calendar,
  Settings,
  MessageCircle,
  MoreVertical,
  MoreHorizontal,
  Check,
  Clock,
  FolderKanban,
  ArrowUpRight,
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

/** Build a smooth quadratic SVG path from normalized [x, y] points. */
function buildSmoothPath(points: Array<{ x: number; y: number }>): string {
  if (points.length === 0) return "";
  if (points.length === 1) return `M ${points[0].x} ${points[0].y}`;
  let d = `M ${points[0].x.toFixed(1)} ${points[0].y.toFixed(1)}`;
  for (let i = 0; i < points.length - 1; i++) {
    const p0 = points[i];
    const p1 = points[i + 1];
    const cx = (p0.x + p1.x) / 2;
    d += ` Q ${p0.x.toFixed(1)} ${p0.y.toFixed(1)}, ${cx.toFixed(1)} ${((p0.y + p1.y) / 2).toFixed(1)}`;
  }
  const last = points[points.length - 1];
  d += ` T ${last.x.toFixed(1)} ${last.y.toFixed(1)}`;
  return d;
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

  // Real derived data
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

  const totalDoneTasks = useMemo(
    () => projectsList.reduce((acc, p) => acc + (p.counts?.done || 0), 0),
    [projectsList]
  );

  const safeIndex =
    filteredProjects.length > 0 ? selectedIndex % filteredProjects.length : 0;
  const focusedProject = filteredProjects[safeIndex] || null;
  const focusedPct = focusedProject ? Math.round((focusedProject.progress || 0) * 100) : 0;

  const fmtNum = (n: number) => (locale === "fa" ? faNumber(n) : String(n));

  // Sparkline points derived from real projects
  const sparkPoints = useMemo(() => {
    const source = projectsList.slice(0, 6);
    if (source.length < 2) {
      const base = source.length === 1 ? Math.round((source[0].progress || 0) * 100) : 0;
      return [0, 1, 2, 3, 4, 5].map((i) => ({
        x: 6 + i * 36,
        y: 52 - (base / 100) * 34,
        label: source[0]?.key ?? `P${i + 1}`,
      }));
    }
    return source.map((p, i) => {
      const pct = Math.round((p.progress || 0) * 100);
      const x = 6 + (i / (source.length - 1)) * 180;
      const y = 52 - (Math.max(8, pct) / 100) * 38;
      return { x, y, label: p.key };
    });
  }, [projectsList]);

  const sparkLinePath = useMemo(() => buildSmoothPath(sparkPoints), [sparkPoints]);
  const sparkAreaPath = useMemo(() => {
    if (sparkPoints.length === 0) return "";
    const first = sparkPoints[0];
    const last = sparkPoints[sparkPoints.length - 1];
    return `${sparkLinePath} L ${last.x.toFixed(1)} 58 L ${first.x.toFixed(1)} 58 Z`;
  }, [sparkLinePath, sparkPoints]);

  // Bar chart values derived from real projects
  const barItems = useMemo(() => {
    const slice = projectsList.slice(0, 6);
    return slice.map((p) => {
      const taskVol =
        (p.counts?.todo || 0) +
        (p.counts?.inProgress || 0) +
        (p.counts?.inReview || 0) +
        (p.counts?.done || 0);
      const pct = Math.round((p.progress || 0) * 100);
      return {
        key: p.key,
        name: p.name,
        height: Math.max(18, Math.min(100, pct > 0 ? pct : Math.min(100, taskVol * 12 || 22))),
        value: taskVol,
      };
    });
  }, [projectsList]);

  // Velocity / Milestone area chart points derived from real projects
  const velocityPoints = useMemo(() => {
    const source = projectsList.slice(0, 6);
    if (source.length < 2) {
      return [0, 1, 2, 3, 4, 5].map((i) => ({
        x: 24 + i * 68,
        y: 112,
        label: locale === "fa" ? `فاز ${faNumber(i + 1)}` : `P${i + 1}`,
      }));
    }
    return source.map((p, i) => {
      const pct = Math.round((p.progress || 0) * 100);
      const x = 24 + (i / (source.length - 1)) * 340;
      const y = 114 - (pct / 100) * 94;
      return { x, y, label: p.key };
    });
  }, [projectsList, locale]);

  const velocityLinePath = useMemo(() => buildSmoothPath(velocityPoints), [velocityPoints]);
  const velocityAreaPath = useMemo(() => {
    if (velocityPoints.length === 0) return "";
    const first = velocityPoints[0];
    const last = velocityPoints[velocityPoints.length - 1];
    return `${velocityLinePath} L ${last.x.toFixed(1)} 118 L ${first.x.toFixed(1)} 118 Z`;
  }, [velocityLinePath, velocityPoints]);

  // Donut ring geometry
  const ringRadius = 32;
  const ringCircumference = 2 * Math.PI * ringRadius;
  const ringOffset = ringCircumference * (1 - Math.max(0, Math.min(100, avgProgress)) / 100);

  const milestonePhases =
    locale === "fa"
      ? ["شروع", "برنامه‌ریزی", "در حال اجرا", "بازبینی", "پایان"]
      : ["First", "Phase 2", "Processing", "Phase 4", "Finish"];

  return (
    <div className="flex flex-col gap-3 w-full lg:h-full lg:min-h-0" dir={dir}>
      {/* Success Toast */}
      {completeSuccessMsg && (
        <div className="fd-inner shrink-0 flex items-center gap-2 border-[var(--accent-pop-border)] bg-[var(--accent-pop-soft)] px-4 py-2.5 text-[13px] text-[var(--accent-pop)]">
          <CheckCircle2 className="size-4 shrink-0" />
          <span className="font-medium">{completeSuccessMsg}</span>
        </div>
      )}

      {/* ======================================================
          FULL-HEIGHT, EDGE-TO-EDGE 2-COLUMN DASHBOARD
          Outer viewport stays locked on desktop; only inner lists/content scroll.
          ====================================================== */}
      <div className="grid flex-1 min-h-0 grid-cols-1 gap-4 lg:grid-cols-12">
        {/* ====================================================
            LEFT SIDEBAR PANEL: Full Height + Quick Access Pinned to Bottom
            ==================================================== */}
        <aside className="fd-panel lg:col-span-3 p-4 flex flex-col gap-4 lg:h-full lg:min-h-0">
          {/* 1. Projects List (Flex-1 Scrollable Middle Area) */}
          <section className="flex flex-1 min-h-0 flex-col">
            <div className="mb-3 flex shrink-0 items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <h2 className="text-[14px] font-semibold text-[var(--text-primary)]">
                  {locale === "fa" ? "پروژه‌ها" : "Tasks"}
                </h2>
                <span className="fd-chip inline-flex items-center justify-center border border-[var(--accent-pop-border)] bg-[var(--accent-pop-soft)] px-2 py-0.5 text-[11px] font-bold text-[var(--accent-pop)] tabular-nums">
                  {loading ? "—" : fmtNum(filteredProjects.length)}
                </span>
              </div>

              <div className="flex items-center gap-1">
                {isAdmin && (
                  <button
                    type="button"
                    onClick={() => setCreateOpen(true)}
                    title={locale === "fa" ? "پروژه جدید" : "New project"}
                    aria-label={locale === "fa" ? "پروژه جدید" : "New project"}
                    className="fd-chip flex size-7 items-center justify-center text-[var(--accent-pop)] hover:bg-[var(--accent-pop-soft)] transition-colors cursor-pointer"
                  >
                    <Plus size={15} />
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => fetchProjects(true)}
                  disabled={refreshing}
                  title={locale === "fa" ? "بروزرسانی" : "Refresh"}
                  aria-label="Refresh"
                  className="fd-chip flex size-7 items-center justify-center text-[var(--text-muted)] hover:bg-white/[0.07] hover:text-[var(--text-primary)] transition-colors cursor-pointer"
                >
                  <MoreHorizontal size={15} className={refreshing ? "animate-pulse" : ""} />
                </button>
              </div>
            </div>

            {/* Compact Search & Filter */}
            <div className="mb-3 shrink-0 space-y-2">
              <div className="relative">
                <Search className="pointer-events-none absolute start-2.5 top-1/2 size-3.5 -translate-y-1/2 text-[var(--text-muted)]" />
                <input
                  type="text"
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  placeholder={locale === "fa" ? "جستجو..." : "Search projects..."}
                  className="fd-control h-8.5 w-full border border-[var(--border-hairline)] bg-[#161616] ps-8 pe-3 text-[12px] text-[var(--text-primary)] placeholder-[var(--text-muted)] focus:border-[var(--accent-pop-border)] focus:outline-none"
                />
              </div>

              <div className="fd-control grid grid-cols-3 gap-0.5 border border-[var(--border-hairline)] bg-[#0b0b0b] p-0.5 text-[11px]">
                {[
                  { key: "all", label: locale === "fa" ? "همه" : "All" },
                  { key: "active", label: locale === "fa" ? "فعال" : "Active" },
                  { key: "archived", label: locale === "fa" ? "تکمیل" : "Done" },
                ].map((tab) => (
                  <button
                    key={tab.key}
                    type="button"
                    onClick={() => setStatusFilter(tab.key)}
                    className={`fd-chip py-1 font-medium transition-colors cursor-pointer ${
                      statusFilter === tab.key
                        ? "bg-white/[0.1] text-[var(--text-primary)] font-semibold"
                        : "text-[var(--text-muted)] hover:text-[var(--text-secondary)]"
                    }`}
                  >
                    {tab.label}
                  </button>
                ))}
              </div>
            </div>

            {/* Scrollable Project Rows (No checkboxes — numbered index pills; click directly to activate) */}
            <div className="flex-1 min-h-0 overflow-y-auto pe-1">
              {loading ? (
                <div className="space-y-2">
                  {[1, 2, 3, 4].map((i) => (
                    <div
                      key={i}
                      className="fd-control h-11 bg-white/[0.04] animate-pulse"
                    />
                  ))}
                </div>
              ) : filteredProjects.length === 0 ? (
                <div className="fd-inner flex h-full min-h-[110px] flex-col items-center justify-center py-6 px-3 text-center">
                  <Layers className="mx-auto size-6 text-[var(--text-muted)] mb-1.5" />
                  <p className="text-[12px] font-medium text-[var(--text-secondary)]">
                    {!isAdmin && projectsList.length === 0
                      ? locale === "fa"
                        ? "پروژه‌ای تخصیص داده نشده"
                        : "No assigned projects"
                      : locale === "fa"
                        ? "موردی یافت نشد"
                        : "No matching projects"}
                  </p>
                </div>
              ) : (
                <ul className="space-y-1.5">
                  {filteredProjects.map((project, idx) => {
                    const isSelected = idx === safeIndex;
                    const blocked = project.counts?.blocked || 0;
                    const pct = Math.round((project.progress || 0) * 100);
                    const rowNum = locale === "fa" ? faNumber(idx + 1) : String(idx + 1).padStart(2, "0");

                    return (
                      <li key={project.id}>
                        <button
                          type="button"
                          onClick={() => setSelectedIndex(idx)}
                          className={`fd-control group flex w-full items-center justify-between gap-2.5 px-2.5 py-2 text-start transition-all cursor-pointer ${
                            isSelected
                              ? "bg-[var(--accent-pop-soft)] border border-[var(--accent-pop-border)] shadow-[inset_0_1px_0_rgba(45,212,191,0.18)]"
                              : "border border-transparent hover:bg-white/[0.04]"
                          }`}
                        >
                          <div className="flex items-center gap-2.5 min-w-0">
                            <span
                              className={`fd-chip flex size-6 shrink-0 items-center justify-center text-[10.5px] font-mono font-bold tabular-nums transition-colors ${
                                isSelected
                                  ? "bg-[#e85002] text-white"
                                  : "bg-white/[0.06] text-[var(--text-muted)] group-hover:text-[var(--text-primary)]"
                              }`}
                            >
                              {rowNum}
                            </span>
                            <div className="min-w-0">
                              <p
                                className={`truncate text-[12.5px] leading-snug ${
                                  isSelected
                                    ? "font-semibold text-white"
                                    : "font-medium text-[var(--text-secondary)] group-hover:text-[var(--text-primary)]"
                                }`}
                              >
                                {project.name}
                              </p>
                              <p className="truncate text-[10.5px] text-[var(--text-muted)] tabular-nums">
                                <span className="font-mono uppercase">{project.key}</span> · {fmtNum(pct)}%
                              </p>
                            </div>
                          </div>

                          {blocked > 0 && (
                            <span className="flex size-4.5 shrink-0 items-center justify-center rounded-full bg-[#ef5d5d] text-[10px] font-bold text-white tabular-nums">
                              {fmtNum(blocked)}
                            </span>
                          )}
                        </button>
                      </li>
                    );
                  })}
                </ul>
              )}
            </div>
          </section>

          <div className="h-px shrink-0 bg-[var(--border-hairline)]" />

          {/* 2. Recent Activity (Compact, Shrink-0) */}
          <section className="shrink-0">
            <h2 className="mb-2.5 text-[13px] font-semibold text-[var(--text-primary)]">
              {locale === "fa" ? "فعالیت‌های اخیر" : "Recent Activity"}
            </h2>
            <div className="space-y-2">
              {projectsList.slice(0, 2).length === 0 ? (
                <p className="text-[12px] text-[var(--text-muted)]">
                  {locale === "fa" ? "هنوز فعالیتی ثبت نشده است." : "No recent activity yet."}
                </p>
              ) : (
                projectsList.slice(0, 2).map((p) => (
                  <Link
                    key={p.id}
                    href={`/projects/${p.key}/activity`}
                    className="fd-control flex items-center gap-2.5 p-1.5 -mx-1.5 hover:bg-white/[0.04] transition-colors"
                  >
                    <span className="fd-control flex size-8 shrink-0 items-center justify-center border border-[var(--border-hairline)] bg-[#1a1a1a] text-[var(--text-secondary)]">
                      <FolderKanban size={14} />
                    </span>
                    <div className="min-w-0 flex-1">
                      <p className="truncate text-[12px] font-medium text-[var(--text-primary)]">
                        {p.name}
                      </p>
                      <p className="truncate text-[10.5px] text-[var(--text-muted)]">
                        {p.targetDate
                          ? formatLocaleDate(p.targetDate, locale)
                          : getProjectHealthLabel(p.health, locale)}
                      </p>
                    </div>
                  </Link>
                ))
              )}
            </div>
          </section>

          {/* 3. Quick Access — Pinned to Bottom of Full-Height Sidebar */}
          <section className="mt-auto shrink-0 border-t border-[var(--border-hairline)] pt-3.5">
            <h2 className="mb-2.5 text-[13px] font-semibold text-[var(--text-primary)]">
              {locale === "fa" ? "دسترسی سریع" : "Quick Access"}
            </h2>
            <div className="grid grid-cols-3 gap-2">
              <Link
                href={focusedProject ? `/projects/${focusedProject.key}/roadmap` : "/projects"}
                className="fd-tile flex flex-col items-center justify-center gap-1.5 py-3 px-2 text-center"
              >
                <Calendar size={17} className="text-[var(--accent-pop)]" />
                <span className="text-[11px] font-medium text-[var(--text-secondary)]">
                  {locale === "fa" ? "رودمپ" : "Calendar"}
                </span>
              </Link>
              <Link
                href="/settings"
                className="fd-tile flex flex-col items-center justify-center gap-1.5 py-3 px-2 text-center"
              >
                <Settings size={17} className="text-[#d9c3ab]" />
                <span className="text-[11px] font-medium text-[var(--text-secondary)]">
                  {locale === "fa" ? "تنظیمات" : "Settings"}
                </span>
              </Link>
              <Link
                href="/chat"
                className="fd-tile flex flex-col items-center justify-center gap-1.5 py-3 px-2 text-center"
              >
                <MessageCircle size={17} className="text-[#d9c3ab]" />
                <span className="text-[11px] font-medium text-[var(--text-secondary)]">
                  {locale === "fa" ? "چت" : "Chat"}
                </span>
              </Link>
            </div>
          </section>
        </aside>

        {/* ====================================================
            RIGHT MAIN WORKSPACE: Independently Scrollable Middle Content
            ==================================================== */}
        <div className="lg:col-span-9 flex flex-col gap-4 min-w-0 lg:h-full lg:min-h-0">
          {/* Header Row (Pinned at top of main area) */}
          <div className="flex shrink-0 flex-wrap items-center justify-between gap-3 px-0.5">
            <div className="flex items-center gap-2.5">
              <h1 className="text-[20px] sm:text-[22px] font-semibold tracking-[-0.02em] text-[var(--text-primary)]">
                {locale === "fa" ? "نمای کلی پروژه‌ها" : "Project Overview"}
              </h1>
              {focusedProject && (
                <span className="fd-chip hidden sm:inline-flex items-center gap-1.5 border border-[var(--accent-pop-border)] bg-[var(--accent-pop-soft)] px-2.5 py-0.5 text-[11px] font-mono font-bold text-[var(--accent-pop)]">
                  <span className="size-1.5 rounded-full bg-[var(--accent-pop)]" />
                  {focusedProject.key}
                </span>
              )}
            </div>

            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => fetchProjects(true)}
                disabled={refreshing}
                aria-label="Refresh"
                className="fd-btn-glass flex size-9 items-center justify-center text-[var(--text-secondary)] cursor-pointer"
              >
                <RefreshCw size={14} className={refreshing ? "animate-spin" : ""} />
              </button>

              {isAdmin && (
                <button
                  type="button"
                  onClick={() => setCreateOpen(true)}
                  className="fd-btn-pop inline-flex h-9 items-center gap-1.5 px-4 text-[12.5px] cursor-pointer"
                >
                  <Plus size={15} strokeWidth={2.5} />
                  <span>{locale === "fa" ? "پروژه جدید" : "New Projects"}</span>
                </button>
              )}
            </div>
          </div>

          {/* Scrollable Center Body (Only this area scrolls if content overflows) */}
          <div className="flex-1 min-h-0 lg:overflow-y-auto flex flex-col gap-4 pe-0.5">
            {/* 3 Top KPI Cards */}
            <section className="grid shrink-0 grid-cols-1 gap-4 md:grid-cols-3">
              {/* KPI 1: Signature Branding Orange Hero Card (Active Projects + Sparkline) */}
              <div className="fd-card-brand p-4 sm:p-5 flex flex-col justify-between min-h-[164px]">
                <div className="flex items-start justify-between">
                  <div>
                    <p className="text-[12px] font-medium text-white/85">
                      {locale === "fa" ? "پروژه‌های فعال" : "Active Projects"}
                    </p>
                    <p className="mt-1 text-[28px] font-bold tracking-[-0.03em] text-white tabular-nums leading-none">
                      {loading ? "—" : fmtNum(activeProjects.length)}
                    </p>
                  </div>
                  <MoreVertical size={15} className="text-white/75" />
                </div>

                <div className="mt-3">
                  <svg
                    viewBox="0 0 192 60"
                    className="h-[52px] w-full overflow-visible"
                    aria-hidden="true"
                  >
                    <defs>
                      <linearGradient id="fdSparkFill" x1="0" y1="0" x2="0" y2="1">
                        <stop offset="0%" stopColor="#ffffff" stopOpacity="0.4" />
                        <stop offset="100%" stopColor="#ffffff" stopOpacity="0.0" />
                      </linearGradient>
                    </defs>
                    {sparkAreaPath && <path d={sparkAreaPath} fill="url(#fdSparkFill)" />}
                    {sparkLinePath && (
                      <path
                        d={sparkLinePath}
                        fill="none"
                        stroke="#ffffff"
                        strokeWidth="2.2"
                        strokeLinecap="round"
                      />
                    )}
                  </svg>
                  <div className="mt-1 flex items-center justify-between text-[10px] text-white/80 font-mono">
                    {sparkPoints.slice(0, 6).map((pt, i) => (
                      <span key={`${pt.label}-${i}`} className="truncate max-w-[34px]">
                        {pt.label}
                      </span>
                    ))}
                  </div>
                </div>
              </div>

              {/* KPI 2: Open / Completed Tasks + Vertical Branding Orange Bar Chart */}
              <div className="fd-card-kpi p-4 sm:p-5 flex flex-col justify-between min-h-[164px]">
                <div className="flex items-start justify-between">
                  <div>
                    <p className="text-[12px] font-medium text-[var(--text-secondary)]">
                      {locale === "fa" ? "تسک‌های در جریان" : "Task Throughput"}
                    </p>
                    <p className="mt-1 text-[28px] font-semibold tracking-[-0.03em] text-[var(--text-primary)] tabular-nums leading-none">
                      {loading ? "—" : fmtNum(totalOpenTasks + totalDoneTasks)}
                    </p>
                  </div>
                  <MoreVertical size={15} className="text-[var(--text-muted)]" />
                </div>

                <div className="mt-3">
                  {barItems.length === 0 ? (
                    <div className="flex h-[64px] items-end justify-between gap-2.5 px-1">
                      {[28, 48, 34, 62, 42, 24].map((h, i) => (
                        <div key={i} className="flex flex-1 flex-col items-center gap-1.5 h-full justify-end">
                          <div
                            style={{ height: `${h}%` }}
                            className="w-full max-w-[14px] rounded-t-md bg-gradient-to-b from-white/20 to-white/5"
                          />
                        </div>
                      ))}
                    </div>
                  ) : (
                    <div className="flex h-[64px] items-end justify-between gap-2 px-1">
                      {barItems.map((bar, idx) => (
                        <button
                          key={bar.key}
                          type="button"
                          title={`${bar.name}`}
                          onClick={() => setSelectedIndex(idx)}
                          className="group flex flex-1 flex-col items-center justify-end gap-1.5 h-full cursor-pointer"
                        >
                          <div className="flex w-full flex-1 items-end justify-center">
                            <div
                              style={{ height: `${bar.height}%` }}
                              className={`w-full max-w-[14px] rounded-t-md transition-all duration-300 ${
                                idx === safeIndex
                                  ? "bg-gradient-to-b from-[#d9c3ab] via-[#f16001] to-[#c10801] shadow-[0_0_16px_rgba(232,80,2,0.55)]"
                                  : "bg-gradient-to-b from-[#646464]/80 to-[#262626]/60 group-hover:from-[#a7a7a7]"
                              }`}
                            />
                          </div>
                          <span className="text-[9.5px] font-mono text-[var(--text-muted)] truncate max-w-[30px]">
                            {bar.key}
                          </span>
                        </button>
                      ))}
                    </div>
                  )}
                </div>
              </div>

              {/* KPI 3: Team Productivity / Avg Progress + Donut Ring */}
              <div className="fd-card-kpi p-4 sm:p-5 flex flex-col justify-between min-h-[164px]">
                <div className="flex items-start justify-between">
                  <div>
                    <p className="text-[12px] font-medium text-[var(--text-secondary)]">
                      {locale === "fa" ? "بهره‌وری و پیشرفت تیم" : "Team Productivity"}
                    </p>
                    <p className="mt-1 text-[28px] font-semibold tracking-[-0.03em] text-[var(--text-primary)] tabular-nums leading-none">
                      {loading ? "—" : `${fmtNum(avgProgress)}%`}
                    </p>
                  </div>
                  <MoreVertical size={15} className="text-[var(--text-muted)]" />
                </div>

                <div className="mt-1 flex items-center justify-center">
                  <div className="relative flex size-[80px] items-center justify-center">
                    <svg viewBox="0 0 80 80" className="size-full -rotate-90">
                      <circle
                        cx="40"
                        cy="40"
                        r={ringRadius}
                        fill="none"
                        stroke="rgba(255, 255, 255, 0.1)"
                        strokeWidth="7"
                      />
                      <circle
                        cx="40"
                        cy="40"
                        r={ringRadius}
                        fill="none"
                        stroke="#e85002"
                        strokeWidth="7"
                        strokeLinecap="round"
                        strokeDasharray={ringCircumference}
                        strokeDashoffset={ringOffset}
                        className="transition-all duration-500"
                        style={{ filter: "drop-shadow(0 0 8px rgba(232, 80, 2, 0.5))" }}
                      />
                    </svg>
                    <span className="absolute text-[15px] font-semibold text-[var(--text-primary)] tabular-nums">
                      {loading ? "—" : `${fmtNum(avgProgress)}%`}
                    </span>
                  </div>
                </div>
              </div>
            </section>

            {/* ====================================================
                MIDDLE + BOTTOM: Project Milestones + Area Chart + Floating Pending Card
                ==================================================== */}
            <section className="fd-card flex flex-1 min-h-0 flex-col p-5">
              {/* Milestones Header (No <select> — direct Open Project CTA + active badge) */}
              <div className="flex shrink-0 flex-wrap items-center justify-between gap-3">
                <h2 className="text-[15px] font-semibold text-[var(--text-primary)]">
                  {locale === "fa" ? "مایلستون‌های پروژه" : "Project Milestones"}
                </h2>

                {focusedProject && (
                  <Link
                    href={`/projects/${focusedProject.key}`}
                    className="fd-chip inline-flex items-center gap-1.5 border border-[var(--accent-pop-border)] bg-[var(--accent-pop-soft)] px-3 py-1 text-[12px] font-semibold text-[var(--accent-pop)] hover:bg-[var(--accent-pop)] hover:text-[#041311] transition-colors"
                  >
                    <span>{locale === "fa" ? "ورود به پروژه" : "Open Project"}</span>
                    <ArrowUpRight size={13} />
                  </Link>
                )}
              </div>

              {/* Active Milestone Progress Bar */}
              <div className="mt-4 shrink-0">
                <div className="flex items-baseline justify-between gap-2">
                  <div className="min-w-0">
                    <p className="truncate text-[13.5px] font-medium text-[var(--text-primary)]">
                      {focusedProject
                        ? `${focusedProject.name} — ${focusedProject.key}`
                        : locale === "fa"
                          ? "پروژه‌ای انتخاب نشده است"
                          : "No project selected"}
                    </p>
                    <p className="mt-0.5 truncate text-[11.5px] text-[var(--text-muted)]">
                      {focusedProject
                        ? `${getProjectHealthLabel(focusedProject.health, locale)}${
                            focusedProject.targetDate
                              ? ` · ${formatLocaleDate(focusedProject.targetDate, locale)}`
                              : ""
                          }`
                        : locale === "fa"
                          ? "یک پروژه ایجاد کنید تا روند پیشرفت نمایش داده شود."
                          : "Create a project to track milestone progress."}
                    </p>
                  </div>

                  <span className="text-[13px] font-bold text-[var(--accent-pop)] tabular-nums shrink-0">
                    {fmtNum(focusedPct)}%
                  </span>
                </div>

                {/* Segmented Glowing Progress Track */}
                <div className="relative mt-3 h-2 w-full rounded-full bg-[#222222]">
                  <div
                    style={{ width: `${Math.max(4, focusedPct)}%` }}
                    className="relative h-full rounded-full bg-gradient-to-r from-[#c10801] via-[#e85002] to-[#f16001] transition-all duration-500 shadow-[0_0_16px_rgba(232,80,2,0.55)]"
                  >
                    <span
                      aria-hidden="true"
                      className="absolute end-0 top-1/2 -translate-y-1/2 size-3 rounded-full bg-[#d9c3ab] ring-4 ring-[#e85002]/35"
                    />
                  </div>
                </div>

                {/* Phase Labels */}
                <div className="mt-2.5 flex items-center justify-between text-[11px] text-[var(--text-muted)]">
                  {milestonePhases.map((phase) => (
                    <span key={phase}>{phase}</span>
                  ))}
                </div>
              </div>

              {/* Bottom Split: Smooth Area Chart + Floating Pending Projects Card */}
              <div className="mt-5 grid flex-1 min-h-0 grid-cols-1 gap-4 xl:grid-cols-12 items-stretch">
                {/* Left: Velocity / Progress Area Chart */}
                <div className="xl:col-span-7 fd-inner p-4 flex flex-col justify-between min-h-[210px]">
                  <div className="flex items-center justify-between text-[11px] text-[var(--text-muted)] mb-2">
                    <span>{locale === "fa" ? "روند پیشرفت پروژه‌ها" : "Progress Trend"}</span>
                    <span className="font-mono text-[10.5px] text-[var(--text-secondary)] tabular-nums">
                      {fmtNum(projectsList.length)} {locale === "fa" ? "پروژه" : "projects"}
                    </span>
                  </div>

                  <div className="flex items-stretch gap-2 flex-1">
                    <div className="flex flex-col justify-between py-1 text-[10px] text-[var(--text-muted)] tabular-nums">
                      <span>100</span>
                      <span>75</span>
                      <span>50</span>
                      <span>25</span>
                      <span>0</span>
                    </div>
                    <div className="flex-1 flex flex-col justify-between">
                      <svg
                        viewBox="0 0 380 124"
                        className="h-[136px] w-full overflow-visible"
                        aria-hidden="true"
                      >
                        <defs>
                          <linearGradient id="fdMainAreaGrad" x1="0" y1="0" x2="0" y2="1">
                            <stop offset="0%" stopColor="#f16001" stopOpacity="0.34" />
                            <stop offset="100%" stopColor="#c10801" stopOpacity="0.0" />
                          </linearGradient>
                        </defs>
                        {[20, 48, 76, 104].map((y) => (
                          <line
                            key={y}
                            x1="0"
                            y1={y}
                            x2="380"
                            y2={y}
                            stroke="rgba(255,255,255,0.06)"
                            strokeWidth="1"
                          />
                        ))}
                        {velocityAreaPath && (
                          <path d={velocityAreaPath} fill="url(#fdMainAreaGrad)" />
                        )}
                        {velocityLinePath && (
                          <path
                            d={velocityLinePath}
                            fill="none"
                            stroke="#f16001"
                            strokeWidth="2.2"
                            strokeLinecap="round"
                            style={{ filter: "drop-shadow(0 0 8px rgba(232,80,2,0.5))" }}
                          />
                        )}
                      </svg>
                      <div className="mt-1 flex items-center justify-between px-2 text-[10.5px] text-[var(--text-muted)] font-mono">
                        {velocityPoints.map((pt, i) => (
                          <span key={`${pt.label}-${i}`} className="truncate max-w-[44px]">
                            {pt.label}
                          </span>
                        ))}
                      </div>
                    </div>
                  </div>
                </div>

                {/* Right: Elevated Floating Glass Card (Pending Projects List with internal scroll) */}
                <div className="xl:col-span-5 fd-card-floating p-4 flex flex-col min-h-[210px] max-h-[280px] xl:max-h-none">
                  <div className="mb-3 flex shrink-0 items-center justify-between">
                    <h3 className="text-[14px] font-semibold text-[var(--text-primary)]">
                      {locale === "fa" ? "پروژه‌های در انتظار و فعال" : "Pending Tasks"}
                    </h3>
                    <span className="text-[11px] text-[var(--text-muted)] tabular-nums">
                      {fmtNum(filteredProjects.length)} {locale === "fa" ? "مورد" : "items"}
                    </span>
                  </div>

                  {loading ? (
                    <div className="space-y-2.5">
                      {[1, 2].map((i) => (
                        <div key={i} className="fd-inner h-14 animate-pulse" />
                      ))}
                    </div>
                  ) : filteredProjects.length === 0 ? (
                    <div className="fd-inner flex flex-1 flex-col items-center justify-center p-5 text-center">
                      <p className="text-[12.5px] text-[var(--text-secondary)]">
                        {locale === "fa" ? "پروژه‌ای برای نمایش وجود ندارد." : "No pending items."}
                      </p>
                    </div>
                  ) : (
                    <div className="flex-1 min-h-0 space-y-2 overflow-y-auto pe-1">
                      {filteredProjects.map((project, idx) => {
                        const isCompleted =
                          project.status === "completed" || project.status === "archived";
                        const isSelected = idx === safeIndex;
                        const pct = Math.round((project.progress || 0) * 100);

                        return (
                          <div
                            key={project.id}
                            className={`fd-inner flex items-center justify-between gap-2.5 px-3 py-2.5 transition-colors ${
                              isSelected
                                ? "border-[var(--accent-pop-border)] bg-[var(--accent-pop-soft)]"
                                : "hover:border-[var(--border-strong)]"
                            }`}
                          >
                            <Link
                              href={`/projects/${project.key}`}
                              className="flex items-center gap-2.5 min-w-0 flex-1"
                            >
                              <span
                                className={`fd-chip flex size-6 shrink-0 items-center justify-center border ${
                                  isCompleted
                                    ? "border-[var(--accent-pop-border)] bg-[var(--accent-pop-soft)] text-[var(--accent-pop)]"
                                    : "border-white/15 bg-white/[0.04] text-[var(--text-muted)]"
                                }`}
                              >
                                {isCompleted ? <Check size={12} /> : <Clock size={12} />}
                              </span>
                              <div className="min-w-0">
                                <p className="truncate text-[12.5px] font-semibold text-[var(--text-primary)]">
                                  {project.name}
                                </p>
                                <p className="truncate text-[11px] text-[var(--text-muted)]">
                                  <span className="font-mono uppercase">{project.key}</span> ·{" "}
                                  {isCompleted
                                    ? getProjectStatusLabel("completed", locale)
                                    : `${fmtNum(pct)}%`}
                                </p>
                              </div>
                            </Link>

                            <div className="flex items-center gap-1 shrink-0">
                              {isAdmin ? (
                                <>
                                  {isCompleted ? (
                                    <button
                                      type="button"
                                      title={locale === "fa" ? "بازیابی" : "Restore"}
                                      aria-label="Restore project"
                                      onClick={() => handleRestoreProject(project)}
                                      className="fd-chip p-1.5 text-[var(--text-muted)] hover:bg-emerald-500/12 hover:text-emerald-300 transition-colors cursor-pointer"
                                    >
                                      <RotateCcw size={13} />
                                    </button>
                                  ) : (
                                    <button
                                      type="button"
                                      title={locale === "fa" ? "تکمیل پروژه" : "Complete project"}
                                      aria-label="Complete project"
                                      onClick={() => handleCompleteProject(project)}
                                      className="flex size-6 items-center justify-center rounded-full bg-[var(--accent-pop-soft)] text-[var(--accent-pop)] hover:bg-[var(--accent-pop)] hover:text-[#041311] transition-colors cursor-pointer"
                                    >
                                      <Check size={12} strokeWidth={2.5} />
                                    </button>
                                  )}
                                  <button
                                    type="button"
                                    title={locale === "fa" ? "حذف پروژه" : "Delete project"}
                                    aria-label="Delete project"
                                    onClick={() => {
                                      setDeleteError("");
                                      setDeleteConfirmText("");
                                      setProjectToDelete(project);
                                    }}
                                    className="fd-chip p-1.5 text-[var(--text-muted)] hover:bg-rose-500/12 hover:text-rose-400 transition-colors cursor-pointer"
                                  >
                                    <Trash2 size={13} />
                                  </button>
                                </>
                              ) : (
                                <Link
                                  href={`/projects/${project.key}`}
                                  aria-label="Open project"
                                  className="fd-chip p-1.5 text-[var(--text-muted)] hover:text-white transition-colors"
                                >
                                  <ArrowUpRight size={14} />
                                </Link>
                              )}
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  )}
                </div>
              </div>
            </section>
          </div>
        </div>
      </div>

      {/* ======================================================
          PORTALED MODALS
          ====================================================== */}

      {/* Create Project Modal */}
      {mounted &&
        createOpen &&
        createPortal(
          <div
            className="fixed inset-0 z-[100] flex items-center justify-center bg-black/80 backdrop-blur-md p-4"
            onClick={() => setCreateOpen(false)}
          >
            <div
              className="fd-card w-full max-w-[500px] border border-[var(--border-strong)] p-6 shadow-2xl fd-page-in"
              onClick={(e) => e.stopPropagation()}
              dir={dir}
            >
              <div className="flex items-center justify-between border-b border-[var(--border-hairline)] pb-3">
                <h2 className="text-[17px] font-bold text-[var(--text-primary)]">
                  {locale === "fa" ? "ایجاد پروژه جدید" : "Create New Project"}
                </h2>
                <button
                  type="button"
                  onClick={() => setCreateOpen(false)}
                  aria-label={locale === "fa" ? "بستن" : "Close"}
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
                    {locale === "fa" ? "نام پروژه" : "Project Name"}{" "}
                    <span className="text-[var(--accent-pop)]">*</span>
                  </label>
                  <Input
                    value={name}
                    onChange={(e) => {
                      setName(e.target.value);
                      if (error) setError("");
                    }}
                    placeholder={
                      locale === "fa"
                        ? "مثال: بازطراحی سامانه پرداخت"
                        : "e.g. Payment Gateway Redesign"
                    }
                    autoFocus
                  />
                </div>

                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="block text-[12px] font-medium text-[var(--text-secondary)] mb-1">
                      {locale === "fa" ? "کلید پروژه (لاتین)" : "Project Key"}{" "}
                      <span className="text-[var(--accent-pop)]">*</span>
                    </label>
                    <Input
                      value={key}
                      onChange={(e) => {
                        setKey(e.target.value);
                        if (error) setError("");
                      }}
                      placeholder={locale === "fa" ? "مثال: PAY" : "e.g. PAY"}
                      className="uppercase font-mono text-start"
                      dir="ltr"
                      maxLength={6}
                    />
                  </div>
                  <div>
                    <label className="block text-[12px] font-medium text-[var(--text-secondary)] mb-1">
                      {locale === "fa" ? "نام تیم" : "Team Name"}
                    </label>
                    <Input
                      value={teamName}
                      onChange={(e) => setTeamName(e.target.value)}
                      placeholder={locale === "fa" ? "تیم مهندسی" : "Engineering Team"}
                    />
                  </div>
                </div>

                <div>
                  <label className="block text-[12px] font-medium text-[var(--text-secondary)] mb-1">
                    {locale === "fa" ? "توضیحات" : "Description"}
                  </label>
                  <textarea
                    value={description}
                    onChange={(e) => setDescription(e.target.value)}
                    rows={2}
                    placeholder={
                      locale === "fa"
                        ? "شرح مختصری از اهداف و دستاوردهای پروژه..."
                        : "Brief overview of project goals and deliverables..."
                    }
                    className="fd-control w-full border border-[var(--border-hairline)] bg-[var(--bg-recessed)] p-2.5 text-[13px] text-[var(--text-primary)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--focus-ring)] resize-none"
                  />
                </div>

                <div>
                  <label className="block text-[12px] font-medium text-[var(--text-secondary)] mb-1">
                    {locale === "fa" ? "مخزن GitHub (اختیاری)" : "GitHub Repository (optional)"}
                  </label>
                  <Input
                    value={githubRepo}
                    onChange={(e) => setGithubRepo(e.target.value)}
                    placeholder="owner/repository"
                    className="font-mono text-start"
                    dir="ltr"
                  />
                </div>

                <div>
                  <JalaliDatePicker
                    label={
                      locale === "fa"
                        ? "تاریخ هدف و سررسید پروژه (شمسی)"
                        : "Target Delivery Date"
                    }
                    value={targetDate}
                    onChange={setTargetDate}
                    placeholder={locale === "fa" ? "انتخاب تاریخ" : "Select date"}
                  />
                </div>

                <div className="mt-6 flex justify-end gap-2 border-t border-[var(--border-hairline)] pt-4">
                  <button
                    type="button"
                    onClick={() => setCreateOpen(false)}
                    className="fd-btn-glass px-4 py-2 text-[12px] cursor-pointer"
                  >
                    {locale === "fa" ? "انصراف" : "Cancel"}
                  </button>
                  <button
                    type="submit"
                    disabled={saving}
                    className="fd-btn-pop inline-flex items-center gap-1.5 px-5 py-2 text-[12px] disabled:opacity-50 cursor-pointer"
                  >
                    <Plus size={15} />
                    {saving
                      ? locale === "fa"
                        ? "در حال ایجاد…"
                        : "Creating…"
                      : locale === "fa"
                        ? "ایجاد پروژه"
                        : "Create Project"}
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
            className="fixed inset-0 z-[100] flex items-center justify-center bg-black/80 backdrop-blur-md p-4"
            onClick={() => !isDeleting && setProjectToDelete(null)}
          >
            <div
              className="fd-card w-full max-w-[480px] border border-rose-500/35 p-6 shadow-2xl space-y-4 fd-page-in"
              onClick={(e) => e.stopPropagation()}
              dir={dir}
            >
              <div className="flex items-center justify-between border-b border-[var(--border-hairline)] pb-3">
                <div className="flex items-center gap-2 text-rose-400">
                  <AlertCircle className="size-5" />
                  <h2 className="text-[16px] font-bold">
                    {locale === "fa"
                      ? `حذف دائمی پروژه ${projectToDelete.name}`
                      : `Delete Project ${projectToDelete.name}`}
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
                <p className="font-bold">
                  {locale === "fa"
                    ? "این عملیات غیرقابل بازگشت است!"
                    : "This action cannot be undone!"}
                </p>
                <p>
                  {locale === "fa" ? (
                    <>
                      تمام تسک‌ها، چرخه‌ها و آمار مربوط به <strong>{projectToDelete.key}</strong> برای همیشه حذف خواهند شد.
                    </>
                  ) : (
                    <>
                      All tasks, cycles, and analytics for <strong>{projectToDelete.key}</strong> will be permanently deleted.
                    </>
                  )}
                </p>
              </div>

              <div className="space-y-2">
                <label className="block text-[12px] font-medium text-[var(--text-secondary)]">
                  {locale === "fa" ? (
                    <>
                      جهت تأیید، کلید <code className="text-rose-400 font-bold">{projectToDelete.key}</code> یا عبارت <code className="text-rose-400 font-bold">حذف</code> را وارد کنید:
                    </>
                  ) : (
                    <>
                      Type <code className="text-rose-400 font-bold">{projectToDelete.key}</code> or <code className="text-rose-400 font-bold">DELETE</code> to confirm:
                    </>
                  )}
                </label>
                <Input
                  value={deleteConfirmText}
                  onChange={(e) => setDeleteConfirmText(e.target.value)}
                  placeholder={projectToDelete.key}
                  disabled={isDeleting}
                  className="font-mono text-start"
                  dir="ltr"
                  autoFocus
                />
              </div>

              {deleteError && (
                <p className="text-[12px] text-rose-400 bg-rose-500/10 p-2 fd-control border border-rose-500/25">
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
                  {locale === "fa" ? "انصراف" : "Cancel"}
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
                        setDeleteError(
                          res.error ||
                            (locale === "fa" ? "خطا در حذف پروژه" : "Failed to delete project")
                        );
                      }
                    } catch (err: unknown) {
                      setDeleteError(
                        err instanceof Error
                          ? err.message
                          : locale === "fa"
                            ? "خطای سیستمی در حذف پروژه"
                            : "System error deleting project"
                      );
                    } finally {
                      setIsDeleting(false);
                    }
                  }}
                >
                  {isDeleting
                    ? locale === "fa"
                      ? "در حال حذف..."
                      : "Deleting..."
                    : locale === "fa"
                      ? "تأیید و حذف دائمی"
                      : "Delete Permanently"}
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
            className="fixed inset-0 z-[100] flex items-center justify-center bg-black/80 backdrop-blur-md p-4"
            onClick={() => !isCompleting && setProjectToComplete(null)}
          >
            <div
              className="fd-card w-full max-w-[480px] border border-[var(--accent-pop-border)] p-6 shadow-2xl space-y-4 fd-page-in"
              onClick={(e) => e.stopPropagation()}
              dir={dir}
            >
              <div className="flex items-center justify-between border-b border-[var(--border-hairline)] pb-3">
                <div className="flex items-center gap-2 text-[var(--accent-pop)]">
                  <Award className="size-5 shrink-0" />
                  <h2 className="text-[16px] font-bold text-[var(--text-primary)]">
                    {locale === "fa" ? "تایید اتمام و تکمیل پروژه" : "Confirm Project Completion"}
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
                {locale === "fa" ? (
                  <>
                    با تایید شما، پروژه{" "}
                    <span className="font-bold text-[var(--text-primary)]">
                      «{projectToComplete.name}» ({projectToComplete.key})
                    </span>{" "}
                    به بخش <span className="text-[var(--accent-pop)] font-semibold">تکمیل‌شده‌ها</span> منتقل می‌شود.
                  </>
                ) : (
                  <>
                    Confirming will move{" "}
                    <span className="font-bold text-[var(--text-primary)]">
                      {projectToComplete.name} ({projectToComplete.key})
                    </span>{" "}
                    to <span className="text-[var(--accent-pop)] font-semibold">Completed</span> projects.
                  </>
                )}
              </p>

              <div className="space-y-1.5">
                <label className="text-[12px] font-semibold text-[var(--text-secondary)]">
                  {locale === "fa"
                    ? "درصد موفقیت و رضایت کارفرما:"
                    : "Completion / Success Rate (%):"}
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
                  className="text-left"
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
                  {locale === "fa" ? "انصراف" : "Cancel"}
                </button>
                <button
                  type="button"
                  disabled={isCompleting}
                  onClick={confirmCompleteProject}
                  className="fd-btn-pop inline-flex items-center gap-1.5 px-5 py-2 text-[12px] cursor-pointer"
                >
                  <CheckCircle2 className="size-4" />
                  {isCompleting
                    ? locale === "fa"
                      ? "در حال ثبت..."
                      : "Saving..."
                    : locale === "fa"
                      ? "تایید نهایی"
                      : "Confirm"}
                </button>
              </div>
            </div>
          </div>,
          document.body
        )}
    </div>
  );
}
