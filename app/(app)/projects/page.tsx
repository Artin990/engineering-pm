"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import {
  CircleDot,
  GitBranch,
  GitPullRequest,
  Plus,
  Search,
  X,
  Layers,
  AlertCircle,
  Calendar,
  Trash2,
  BookOpen,
  Archive,
  CheckCircle2,
  RotateCcw,
  Award,
} from "lucide-react";


import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { JalaliDatePicker } from "@/components/ui/jalali-date-picker";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { ProgressRing } from "@/components/features/dashboard/progress-ring";
import { GithubIcon } from "@/components/ui/github-icon";
import {
  PROJECT_HEALTH_LABEL,
  PROJECT_STATUS_LABEL,
  type Project,
  type ProjectStatus,
} from "@/components/features/types";
import { faNumber, faDate } from "@/lib/format";
import { useUserRole } from "@/lib/role-context";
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
  const [projectsList, setProjectsList] = useState<Project[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState<string>("all");
  const [createOpen, setCreateOpen] = useState(false);

  // Project Deletion State
  const [projectToDelete, setProjectToDelete] = useState<Project | null>(null);
  const [deleteConfirmText, setDeleteConfirmText] = useState("");
  const [isDeleting, setIsDeleting] = useState(false);
  const [deleteError, setDeleteError] = useState("");

  // Project Completion State (US7 - Employer Sign-off)
  const [projectToComplete, setProjectToComplete] = useState<Project | null>(null);
  const [completionSuccessRate, setCompletionSuccessRate] = useState(100);
  const [isCompleting, setIsCompleting] = useState(false);
  const [completeSuccessMsg, setCompleteSuccessMsg] = useState("");
  const [completeError, setCompleteError] = useState("");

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
      const res = await fetch(`/api/v1/projects/${encodeURIComponent(projectToComplete.key)}/archive`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ successRate: Number(completionSuccessRate) || 100 }),
      });

      if (res.ok) {
        setProjectsList((prev) =>
          prev.map((p) =>
            p.id === projectToComplete.id || p.key === projectToComplete.key
              ? { ...p, status: "completed" as const }
              : p
          )
        );
        setCompleteSuccessMsg(`پروژه «${projectToComplete.name}» با موفقیت توسط کارفرما تایید شد و به بخش تکمیل‌شده‌ها منتقل گردید.`);
        setTimeout(() => setCompleteSuccessMsg(""), 4500);
        setProjectToComplete(null);
        fetchProjects(true);
      } else {
        const json = await res.json();
        setCompleteError(json.error || "خطا در تایید و انتقال پروژه به تکمیل‌شده‌ها.");
      }
    } catch {
      setCompleteError("خطای برقراری ارتباط با سرور.");
    } finally {
      setIsCompleting(false);
    }
  };

  const handleRestoreProject = async (project: Project) => {
    try {
      const res = await fetch(`/api/v1/projects/${encodeURIComponent(project.key)}/archive`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "unarchive" }),
      });

      if (res.ok) {
        setProjectsList((prev) =>
          prev.map((p) =>
            p.id === project.id || p.key === project.key
              ? { ...p, status: "active" as const }
              : p
          )
        );
        setCompleteSuccessMsg(`پروژه «${project.name}» با موفقیت به پروژه‌های فعال بازگردانده شد.`);
        setTimeout(() => setCompleteSuccessMsg(""), 4000);
        fetchProjects(true);
      }
    } catch {
      // ignore
    }
  };

  // New project form state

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

  const fetchProjects = async (isBackground = false) => {
    // 1. Hydrate from localStorage only once on initial mount (avoids stale closure re-parsing every 4s)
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

    // 2. Fetch from API to sync with DB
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
            const mapped: Project[] = json.data.map((p: ApiProjectItem & { githubRepo?: string | null }) => {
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
            });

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

            if (sig(prev) === sig(mapped)) {
              return prev;
            }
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
      // Fallback to local
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    // Initial fetch
    fetchProjects(false);

    // Silent background polling
    const interval = setInterval(() => {
      fetchProjects(true);
    }, 4000);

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

  const filteredProjects = useMemo(() => {
    return projectsList.filter((p) => {
      const matchSearch =
        p.name.toLowerCase().includes(search.toLowerCase()) ||
        p.key.toLowerCase().includes(search.toLowerCase()) ||
        (p.description && p.description.toLowerCase().includes(search.toLowerCase()));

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

    const cleanRepo = githubRepo.trim().replace(/^https?:\/\/github\.com\//i, "").replace(/\/$/, "");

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

    // 1. Immediately persist to localStorage and React state
    const updatedList = [newProject, ...projectsList];
    setProjectsList(updatedList);
    try {
      localStorage.setItem("flowdeck_projects_list", JSON.stringify(updatedList));
      if (cleanRepo) {
        localStorage.setItem(`flowdeck_repo_${cleanKey}`, cleanRepo);
      }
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

    // 2. Direct sync with Supabase PostgreSQL Database via API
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
      // Offline or network error - already stored locally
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

  return (
    <section aria-label="پروژه‌ها" className="p-[24px] space-y-[24px] max-w-7xl mx-auto">
      {/* Header */}
      <header className="flex flex-wrap items-center justify-between gap-[16px]">
        <div>
          <h1 className="text-[22px] font-bold text-[var(--text-primary)]">
            پروژه‌های ورک‌اسپیس
          </h1>
          <p className="text-[14px] text-[var(--text-muted)] mt-1">
            {faNumber(projectsList.length)} پروژه فعال در سازمان
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-[10px]">
          <div className="relative">
            <Search className="absolute end-[12px] top-1/2 size-4 -translate-y-1/2 text-[var(--text-muted)]" />
            <Input
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="جستجوی نام یا کلید پروژه…"
              className="w-[240px] pe-[36px] bg-[var(--surface)]"
              aria-label="جستجوی پروژه"
            />
          </div>
          <Select value={statusFilter} onValueChange={setStatusFilter}>
            <SelectTrigger className="w-[140px] bg-[var(--surface)]">
              <SelectValue placeholder="وضعیت" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="all">همه وضعیت‌ها</SelectItem>
              {(Object.keys(PROJECT_STATUS_LABEL) as ProjectStatus[]).map((st) => (
                <SelectItem key={st} value={st}>
                  {PROJECT_STATUS_LABEL[st]}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
          <Button variant="outline" className="gap-1.5 shadow-xs border-[var(--border)]" asChild>
            <Link href="/docs" target="_blank">
              <BookOpen className="size-4 text-emerald-500" />
              مستندات API (Swagger)
            </Link>
          </Button>
          {isAdmin && (
            <Button onClick={() => setCreateOpen(true)} className="gap-1.5 shadow-sm">
              <Plus className="size-4" />
              پروژه جدید
            </Button>
          )}
        </div>
      </header>

      {/* Global Success Notification */}
      {completeSuccessMsg && (
        <div className="flex items-center gap-2 rounded-xl bg-emerald-500/10 border border-emerald-500/30 p-3 text-sm text-emerald-600 dark:text-emerald-400 animate-in fade-in duration-200">
          <CheckCircle2 className="w-5 h-5 shrink-0 text-emerald-500" />
          <span className="font-medium">{completeSuccessMsg}</span>
        </div>
      )}

      {/* Quick Filter Pills (US7 completed/archived support) */}
      <div className="flex flex-wrap items-center gap-2 pt-1 pb-2">
        <button
          type="button"
          onClick={() => setStatusFilter("all")}
          className={`px-3 py-1.5 rounded-xl text-xs font-medium transition-all ${
            statusFilter === "all"
              ? "bg-[var(--primary)] text-white shadow-xs"
              : "bg-[var(--surface)] text-[var(--text-muted)] hover:text-[var(--text-primary)] border border-[var(--border)]"
          }`}
        >
          همه پروژه‌ها ({faNumber(projectsList.length)})
        </button>
        <button
          type="button"
          onClick={() => setStatusFilter("active")}
          className={`px-3 py-1.5 rounded-xl text-xs font-medium transition-all ${
            statusFilter === "active"
              ? "bg-emerald-600 text-white shadow-xs"
              : "bg-[var(--surface)] text-[var(--text-muted)] hover:text-[var(--text-primary)] border border-[var(--border)]"
          }`}
        >
          پروژه‌های فعال ({faNumber(projectsList.filter((p) => p.status === "active" || p.status === "planning").length)})
        </button>
        <button
          type="button"
          onClick={() => setStatusFilter("archived")}
          className={`flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-medium transition-all ${
            statusFilter === "archived" || statusFilter === "completed"
              ? "bg-indigo-600 text-white shadow-xs"
              : "bg-[var(--surface)] text-[var(--text-muted)] hover:text-[var(--text-primary)] border border-[var(--border)]"
          }`}
        >
          <Archive className="size-3.5" />
          پروژه‌های بایگانی / تکمیل‌شده ({faNumber(projectsList.filter((p) => p.status === "archived" || p.status === "completed").length)})
        </button>
      </div>

      {/* Grid */}
      {loading ? (
        <div className="grid grid-cols-1 gap-[16px] md:grid-cols-2 xl:grid-cols-3">
          {[1, 2, 3].map((i) => (
            <div key={i} className="h-44 rounded-[10px] border border-[var(--border)] bg-[var(--surface)] p-5 animate-pulse" />
          ))}
        </div>
      ) : filteredProjects.length === 0 ? (
        <div className="flex flex-col items-center justify-center rounded-[12px] border border-dashed border-[var(--border)] bg-[var(--surface)] p-[48px] text-center">
          <Layers className="size-12 text-[var(--text-muted)] mb-3" />
          <h3 className="text-[16px] font-semibold text-[var(--text-primary)]">
            پروژه‌ای با این مشخصات یافت نشد
          </h3>
          <p className="text-[13px] text-[var(--text-muted)] mt-1 max-w-sm">
            می‌توانید فیلتر جستجو را پاک کنید {isAdmin ? "یا پروژه جدیدی بسازید." : "یا منتظر ایجاد پروژه توسط مدیر باشید."}
          </p>
          <div className="mt-4 flex gap-2">
            <Button variant="outline" size="sm" onClick={() => { setSearch(""); setStatusFilter("all"); }}>
              پاک کردن فیلترها
            </Button>
            {isAdmin && (
              <Button size="sm" onClick={() => setCreateOpen(true)}>
                ساخت پروژه جدید
              </Button>
            )}
          </div>
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-[16px] md:grid-cols-2 xl:grid-cols-3">
          {filteredProjects.map((project) => {
            const isCompleted = project.status === "completed" || project.status === "archived";

            return (
              <Link
                key={project.id}
                href={`/projects/${project.key}`}
                className="group rounded-[10px] transition-all duration-200 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--focus-ring)] hover:-translate-y-1 hover:shadow-md"
              >
                <Card className={`h-full border-[var(--border)] bg-[var(--surface)] group-hover:border-[var(--primary)] transition-all ${
                  isCompleted ? "border-emerald-500/30 bg-emerald-500/[0.03]" : ""
                }`}>
                  <CardHeader className="pb-[12px]">
                    <div className="flex items-start justify-between gap-[12px]">
                      <div className="min-w-0 flex-1">
                        <CardTitle className="flex items-center gap-[8px] text-[16px]">
                          <span className={`rounded-[6px] px-[7px] py-[2px] text-[11px] font-mono font-bold text-white uppercase ${
                            isCompleted ? "bg-emerald-600" : "bg-[var(--primary)]"
                          }`}>
                            {project.key}
                          </span>
                          <span className="truncate">{project.name}</span>
                        </CardTitle>
                        <CardDescription className="mt-[6px] line-clamp-2 text-[13px]">
                          {project.description || "بدون توضیحات ثبت‌شده"}
                        </CardDescription>
                      </div>
                      <div className="flex items-center gap-1.5 shrink-0">
                        {isAdmin && (
                          <>
                            {isCompleted ? (
                              <button
                                type="button"
                                title="بازیابی به پروژه‌های فعال (مخصوص کارفرما)"
                                className="p-1.5 rounded-[6px] text-indigo-500 hover:text-indigo-600 hover:bg-indigo-500/10 transition-colors"
                                onClick={(e) => {
                                  e.preventDefault();
                                  e.stopPropagation();
                                  handleRestoreProject(project);
                                }}
                              >
                                <RotateCcw className="size-4" />
                              </button>
                            ) : (
                              <button
                                type="button"
                                title="تکمیل پروژه و انتقال به بایگانی توسط کارفرما"
                                className="p-1.5 rounded-[6px] text-emerald-500 hover:text-emerald-600 hover:bg-emerald-500/10 transition-colors"
                                onClick={(e) => {
                                  e.preventDefault();
                                  e.stopPropagation();
                                  handleCompleteProject(project);
                                }}
                              >
                                <CheckCircle2 className="size-4" />
                              </button>
                            )}

                            <button
                              type="button"
                              title="حذف پروژه (مخصوص مدیرعامل)"
                              className="p-1.5 rounded-[6px] text-[var(--text-muted)] hover:text-red-500 hover:bg-red-500/10 transition-colors"
                              onClick={(e) => {
                                e.preventDefault();
                                e.stopPropagation();
                                setDeleteError("");
                                setDeleteConfirmText("");
                                setProjectToDelete(project);
                              }}
                            >
                              <Trash2 className="size-4" />
                            </button>
                          </>
                        )}
                        <ProgressRing value={project.progress} size={54} strokeWidth={5} />
                      </div>
                    </div>
                  </CardHeader>
                  <CardContent className="space-y-[12px]">
                    <div className="flex flex-wrap items-center gap-[6px]">
                      {isCompleted ? (
                        <Badge variant="outline" className="text-[11px] gap-1 border-emerald-500/40 text-emerald-600 dark:text-emerald-400 bg-emerald-500/10 font-medium">
                          <CheckCircle2 className="size-3 text-emerald-500" />
                          تکمیل‌شده (تایید کارفرما)
                        </Badge>
                      ) : (
                        <Badge variant="secondary" className="text-[11px]">
                          {PROJECT_STATUS_LABEL[project.status]}
                        </Badge>
                      )}

                      {isAdmin && !isCompleted && (
                        <button
                          type="button"
                          onClick={(e) => {
                            e.preventDefault();
                            e.stopPropagation();
                            handleCompleteProject(project);
                          }}
                          className="inline-flex items-center gap-1 text-[11px] px-2 py-0.5 rounded-[6px] font-semibold text-emerald-600 dark:text-emerald-400 bg-emerald-500/10 hover:bg-emerald-500/20 border border-emerald-500/30 transition-all shadow-2xs"
                        >
                          <CheckCircle2 className="size-3 text-emerald-500" />
                          <span>تکمیل پروژه (کارفرما)</span>
                        </button>
                      )}

                      <Badge
                        variant={
                          project.health === "on_track"
                            ? "success"
                            : project.health === "at_risk"
                              ? "warning"
                              : "destructive"
                        }
                        className="text-[11px]"
                      >
                        {PROJECT_HEALTH_LABEL[project.health]}
                      </Badge>
                      {project.counts.blocked > 0 && (
                        <Badge variant="destructive" className="text-[11px]">
                          {faNumber(project.counts.blocked)} بلاک
                        </Badge>
                      )}
                      {project.targetDate && (
                        <Badge variant="outline" className="text-[11px] gap-1 border-[var(--border)] text-[var(--text-muted)]">
                          <Calendar className="size-3 text-[var(--primary)]" />
                          {faDate(project.targetDate)}
                        </Badge>
                      )}
                      {project.githubRepo && (
                        <Badge variant="outline" className="text-[11px] gap-1 border-[var(--border)] font-mono text-[var(--text-secondary)]">
                          <GithubIcon size={12} />
                          {project.githubRepo}
                        </Badge>
                      )}
                    </div>

                  <div className="flex items-center justify-between border-t border-[var(--border)] pt-[12px] text-[12px] text-[var(--text-muted)]">
                    <span className="flex items-center gap-[4px]">
                      <CircleDot className="size-3.5 text-blue-500" />
                      {faNumber(project.counts.inProgress)} در حال انجام
                    </span>
                    <span className="flex items-center gap-[4px]">
                      <GitPullRequest className="size-3.5 text-purple-500" />
                      {faNumber(project.openPrs)} PR باز
                    </span>
                    <span className="flex items-center gap-[4px] truncate max-w-[100px]">
                      <GitBranch className="size-3.5 text-emerald-500" />
                      {project.teamName || "تیم مهندسی"}
                    </span>
                  </div>
                </CardContent>
              </Card>
            </Link>
          );
        })}
      </div>



      )}

      {/* New Project Dialog */}
      {createOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-xs p-4"
          onClick={() => setCreateOpen(false)}
        >
          <div
            className="w-full max-w-[500px] rounded-[12px] border border-[var(--border)] bg-[var(--surface)] p-[24px] shadow-2xl"
            onClick={(e) => e.stopPropagation()}
            dir="rtl"
          >
            <div className="flex items-center justify-between border-b border-[var(--border)] pb-3">
              <h2 className="text-[17px] font-bold text-[var(--text-primary)]">
                ایجاد پروژه جدید
              </h2>
              <button
                type="button"
                onClick={() => setCreateOpen(false)}
                className="rounded-[8px] p-1 text-[var(--text-muted)] hover:bg-[var(--surface-raised)]"
              >
                <X size={18} />
              </button>
            </div>

            {error && (
              <div className="mt-3 flex items-center gap-2 rounded-[8px] bg-red-500/10 border border-red-500/20 p-2.5 text-[13px] text-red-500">
                <AlertCircle size={15} />
                {error}
              </div>
            )}

            <form onSubmit={handleCreateProject} className="mt-4 space-y-4">
              <div>
                <label className="block text-[13px] font-medium text-[var(--text-primary)] mb-1">
                  نام پروژه <span className="text-red-500">*</span>
                </label>
                <Input
                  value={name}
                  onChange={(e) => { setName(e.target.value); if (error) setError(""); }}
                  placeholder="مثال: بازطراحی سامانه پرداخت"
                  autoFocus
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-[13px] font-medium text-[var(--text-primary)] mb-1">
                    کلید پروژه (لاتین) <span className="text-red-500">*</span>
                  </label>
                  <Input
                    value={key}
                    onChange={(e) => { setKey(e.target.value); if (error) setError(""); }}
                    placeholder="مثال: PAY"
                    className="font-mono uppercase text-start"
                    maxLength={6}
                  />
                </div>
                <div>
                  <label className="block text-[13px] font-medium text-[var(--text-primary)] mb-1">
                    نام تیم
                  </label>
                  <Input
                    value={teamName}
                    onChange={(e) => setTeamName(e.target.value)}
                    placeholder="تیم مهندسی"
                  />
                </div>
              </div>

              <div>
                <label className="block text-[13px] font-medium text-[var(--text-primary)] mb-1">
                  توضیحات
                </label>
                <textarea
                  value={description}
                  onChange={(e) => setDescription(e.target.value)}
                  rows={2}
                  placeholder="شرح مختصری از اهداف و دستاوردهای پروژه..."
                  className="w-full rounded-[10px] border border-[var(--border)] bg-[var(--background)] p-2.5 text-[13px] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--focus-ring)] resize-none"
                />
              </div>

              <div>
                <label className="block text-[13px] font-medium text-[var(--text-primary)] mb-1">
                  مخزن GitHub جهت مانیتورینگ خودکار (اختیاری)
                </label>
                <div className="relative">
                  <Input
                    value={githubRepo}
                    onChange={(e) => setGithubRepo(e.target.value)}
                    placeholder="مثال: Artin990/engineering-pm"
                    className="font-mono text-start bg-[var(--background)]"
                    dir="ltr"
                  />
                </div>
                <span className="text-[11px] text-[var(--text-muted)] mt-1 block">
                  تمام کامیت‌ها، PRها و فعالیت اعضا مستقیماً از این مخزن در پروژه مانیتور و ارزیابی خواهد شد.
                </span>
              </div>

              <div>
                <JalaliDatePicker
                  label="تاریخ هدف و سررسید پروژه (شمسی)"
                  value={targetDate}
                  onChange={setTargetDate}
                  placeholder="۱۴۰۵/۰۶/۳۱"
                />
              </div>

              <div className="mt-6 flex justify-end gap-2 border-t border-[var(--border)] pt-4">
                <Button type="button" variant="outline" onClick={() => setCreateOpen(false)}>
                  انصراف
                </Button>
                <Button type="submit" disabled={saving} className="gap-1.5">
                  <Plus size={16} />
                  {saving ? "در حال ایجاد…" : "ایجاد پروژه"}
                </Button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Delete Project Modal for Admin */}
      {projectToDelete && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 backdrop-blur-xs p-4"
          onClick={() => !isDeleting && setProjectToDelete(null)}
        >
          <div
            className="w-full max-w-[480px] rounded-[12px] border border-red-500/40 bg-[var(--surface)] p-[24px] shadow-2xl space-y-4"
            onClick={(e) => e.stopPropagation()}
            dir="rtl"
          >
            <div className="flex items-center justify-between border-b border-[var(--border)] pb-3">
              <div className="flex items-center gap-2 text-red-500">
                <AlertCircle className="size-5" />
                <h2 className="text-[17px] font-bold">
                  حذف دائمی پروژه {projectToDelete.name}
                </h2>
              </div>
              <button
                type="button"
                disabled={isDeleting}
                onClick={() => setProjectToDelete(null)}
                className="rounded-[8px] p-1 text-[var(--text-muted)] hover:bg-[var(--surface-raised)]"
              >
                <X size={18} />
              </button>
            </div>

            <div className="rounded-[8px] bg-red-500/10 border border-red-500/20 p-3.5 text-[13px] text-red-600 dark:text-red-400 space-y-1.5">
              <p className="font-bold">⚠️ هشدار مدیریتی: این عملیات غیرقابل بازگشت است!</p>
              <p className="text-[12px] leading-relaxed">
                با حذف این پروژه، کلیه تسک‌ها، ایشوها، چرخه‌ها و داده‌های آماری مربوط به کلید <strong>{projectToDelete.key}</strong> برای همیشه از پایگاه‌داده حذف خواهند شد.
              </p>
            </div>

            <div className="space-y-2">
              <label className="block text-[13px] font-medium text-[var(--text-primary)]">
                جهت تأیید، کلید <code className="bg-[var(--surface-raised)] px-2 py-0.5 rounded text-red-500 font-mono font-bold">{projectToDelete.key}</code> یا عبارت <code className="bg-[var(--surface-raised)] px-2 py-0.5 rounded text-red-500 font-bold">حذف</code> را وارد نمایید:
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
              <p className="text-[12px] text-red-500 bg-red-500/10 p-2 rounded border border-red-500/20">
                {deleteError}
              </p>
            )}

            <div className="flex justify-end gap-2 border-t border-[var(--border)] pt-4">
              <Button
                type="button"
                variant="outline"
                disabled={isDeleting}
                onClick={() => setProjectToDelete(null)}
              >
                انصراف
              </Button>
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
                          (p) =>
                            p.key !== projectToDelete.key &&
                            p.id !== projectToDelete.id
                        )
                      );
                      setProjectToDelete(null);
                    } else {
                      setDeleteError(res.error || "خطا در حذف پروژه");
                    }
                  } catch (err: unknown) {
                    const msg =
                      err instanceof Error
                        ? err.message
                        : "خطای سیستمی در حذف پروژه";
                    setDeleteError(msg);
                  } finally {
                    setIsDeleting(false);
                  }
                }}
              >
                {isDeleting ? "در حال حذف..." : "تأیید و حذف دائمی پروژه"}
              </Button>
            </div>
          </div>
        </div>
      )}

      {/* Employer Project Completion Modal (US7) */}

      {projectToComplete && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-xs p-4"
          onClick={() => !isCompleting && setProjectToComplete(null)}
        >
          <div
            className="w-full max-w-[480px] rounded-[14px] border border-emerald-500/30 bg-[var(--surface)] p-[24px] shadow-2xl space-y-4 animate-in fade-in zoom-in-95 duration-150"
            onClick={(e) => e.stopPropagation()}
            dir="rtl"
          >
            <div className="flex items-center justify-between border-b border-[var(--border)] pb-3">
              <div className="flex items-center gap-2 text-emerald-600 dark:text-emerald-400">
                <Award className="size-5 shrink-0" />
                <h2 className="text-[17px] font-bold text-[var(--text-primary)]">
                  تایید اتمام و تکمیل پروژه توسط کارفرما
                </h2>
              </div>
              <button
                type="button"
                className="text-[var(--text-muted)] hover:text-[var(--text-primary)] p-1"
                onClick={() => !isCompleting && setProjectToComplete(null)}
              >
                <X className="size-5" />
              </button>
            </div>

            <p className="text-[13px] text-[var(--text-muted)] leading-relaxed">
              با تایید شما به عنوان کارفرما/مدیرعامل، پروژه{" "}
              <span className="font-bold text-[var(--text-primary)]">
                «{projectToComplete.name}» ({projectToComplete.key})
              </span>{" "}
              رسماً تحویل گرفته شده و به بخش{" "}
              <span className="text-emerald-600 font-semibold">«تکمیل‌شده‌ها و بایگانی»</span>{" "}
              منتقل می‌شود.
            </p>

            <div className="space-y-1.5">
              <label className="text-xs font-semibold text-[var(--text-primary)]">
                درصد موفقیت و رضایت کارفرما (پیش‌فرض ۱۰۰٪):
              </label>
              <Input
                type="number"
                min={1}
                max={100}
                value={completionSuccessRate}
                onChange={(e) => {
                  const val = e.target.value;
                  if (val === "") {
                    setCompletionSuccessRate(0);
                    return;
                  }
                  const num = Number(val);
                  if (Number.isFinite(num)) {
                    setCompletionSuccessRate(Math.max(0, Math.min(100, Math.round(num))));
                  }
                }}
                className="bg-[var(--surface)] font-mono text-left"
                dir="ltr"
              />
            </div>

            {completeError && (
              <div className="rounded-lg bg-red-500/10 border border-red-500/30 p-2.5 text-xs text-red-500">
                {completeError}
              </div>
            )}

            <div className="flex items-center justify-end gap-2 pt-2 border-t border-[var(--border)]">
              <Button
                type="button"
                variant="outline"
                disabled={isCompleting}
                onClick={() => setProjectToComplete(null)}
              >
                انصراف
              </Button>
              <Button
                type="button"
                disabled={isCompleting}
                onClick={confirmCompleteProject}
                className="bg-emerald-600 hover:bg-emerald-700 text-white gap-1.5 shadow-sm"
              >
                <CheckCircle2 className="size-4" />
                {isCompleting ? "در حال ثبت اتمام..." : "تایید نهایی و انتقال به تکمیل‌شده‌ها"}
              </Button>
            </div>
          </div>
        </div>
      )}
    </section>
  );
}



