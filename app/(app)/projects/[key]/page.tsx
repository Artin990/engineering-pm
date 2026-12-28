"use client";

import { useParams } from "next/navigation";
import {
  Circle,
  GitPullRequest,
  GitCommitHorizontal,
  GitMerge,
  ListTodo,
  Loader,
  CheckCircle2,
  AlertTriangle,
  Lock,
  UserX,
  CalendarClock,
  Users,
  FolderGit2,
  Target,
  Rocket,
} from "lucide-react";
import type { LucideIcon } from "lucide-react";

import {
  Card,
  CardHeader,
  CardTitle,
  CardDescription,
  CardContent,
} from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { ProgressRing } from "@/components/features/dashboard/progress-ring";
import { HealthBadge } from "@/components/features/dashboard/health-badge";
import {
  getPullRequestsByProject,
  getCommitsByProject,
  getRisksByProject,
  getBurndownData,
} from "@/components/features/__fixtures__/mock-data";
import { useProjectStore } from "@/lib/project-store";
import { useI18n } from "@/lib/i18n/context";
import {
  PROJECT_STATUS_LABEL,
  getProjectStatusLabel,
  getMilestoneStatusLabel,
  getCycleStatusLabel,
  getIssueStatusLabel,
  type IssueStatus,
  type Milestone,
  type Cycle,
  type PullRequest,
  type Commit,
  type ActivityEvent,
  type Risk,
  type Member,
} from "@/components/features/types";
import { faNumber, faPercent, formatLocaleDate } from "@/lib/format";
import BurndownChart from "./burndown-chart";
import { ProjectArchiveBanner } from "@/components/features/projects/project-archive-banner";

export default function ProjectOverviewPage() {
  const params = useParams<{ key: string }>();
  const key = (params?.key || "PM").toUpperCase();
  const { locale, dir } = useI18n();
  const { project, issues: projectIssues, milestones, cycles, members, activities } = useProjectStore();

  const activeCycle =
    cycles.find((c) => c.status === "active") ?? cycles[0] ?? null;
  const prs = getPullRequestsByProject(key);
  const commits = getCommitsByProject(key);
  const activity = activities.slice(0, 10);
  const risks = getRisksByProject(key);

  const normalizedCounts: Partial<Record<IssueStatus, number>> = {
    todo: project.counts.todo,
    in_progress: project.counts.inProgress,
    in_review: project.counts.inReview,
    blocked: project.counts.blocked,
    done: project.counts.done,
    backlog: project.counts.backlog,
    cancelled: project.counts.cancelled,
  };

  return (
    <div dir={dir} className="flex flex-col gap-4 pb-8">
      <DashboardHeader
        project={project}
        owner={project.owner ?? null}
        teamName={project.teamName ?? null}
        locale={locale}
      />
      <ProjectArchiveBanner
        projectKey={key}
        status={project.status}
        progress={project.progress}
      />
      <HealthRow health={project.health} reason={project.healthReason} locale={locale} />

      <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
        <MilestoneProgress milestones={milestones} issues={projectIssues} locale={locale} />
        <CycleCard cycle={activeCycle} locale={locale} />
        <WorkCounts counts={normalizedCounts} locale={locale} />
        <TeamPanel members={members} issues={projectIssues} locale={locale} />
        <GitHubPanel prs={prs} commits={commits} locale={locale} />
        <TimelinePanel events={activity} locale={locale} />
      </div>

      <RisksPanel risks={risks} locale={locale} />
    </div>
  );
}

function fmtNum(n: number, locale: "fa" | "en"): string {
  return locale === "fa" ? faNumber(n) : String(n);
}

function fmtPct(ratio: number, locale: "fa" | "en"): string {
  return locale === "fa" ? faPercent(ratio) : `${Math.round(ratio * 100)}%`;
}

function formatRelative(iso: string, locale: "fa" | "en"): string {
  const diffMs = Date.now() - new Date(iso).getTime();
  const minutes = Math.floor(diffMs / 60_000);
  if (minutes < 1) return locale === "fa" ? "همین حالا" : "Just now";
  if (minutes < 60) {
    return locale === "fa"
      ? `${minutes.toLocaleString("fa-IR")} دقیقه پیش`
      : `${minutes}m ago`;
  }
  const hours = Math.floor(minutes / 60);
  if (hours < 24) {
    return locale === "fa"
      ? `${hours.toLocaleString("fa-IR")} ساعت پیش`
      : `${hours}h ago`;
  }
  const days = Math.floor(hours / 24);
  if (days < 30) {
    return locale === "fa"
      ? `${days.toLocaleString("fa-IR")} روز پیش`
      : `${days}d ago`;
  }
  return formatLocaleDate(iso, locale);
}

/* ============================================================
   a. DashboardHeader
   ============================================================ */

function DashboardHeader({
  project,
  owner,
  teamName,
  locale,
}: {
  project: {
    key: string;
    name: string;
    description?: string | null;
    status: keyof typeof PROJECT_STATUS_LABEL;
    targetDate?: string | null;
    progress: number;
  };
  owner: Member | null;
  teamName: string | null;
  locale: "fa" | "en";
}) {
  const isEn = locale === "en";
  return (
    <Card>
      <CardHeader>
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div className="flex flex-col gap-2 min-w-0">
            <div className="flex flex-wrap items-center gap-2.5">
              <h1 className="text-[22px] font-bold tracking-tight text-[var(--text-primary)]">
                {project.name}
              </h1>
              <Badge
                variant="outline"
                className="font-mono border-[var(--accent-pop-border)] bg-[var(--accent-pop-soft)] text-[#f16001]"
                dir="ltr"
              >
                {project.key}
              </Badge>
              <Badge variant="secondary">{getProjectStatusLabel(project.status, locale)}</Badge>
            </div>
            {project.description ? (
              <p className="text-[13.5px] text-[var(--text-muted)] max-w-2xl">
                {project.description}
              </p>
            ) : null}
            <div className="flex flex-wrap items-center gap-4 text-[12.5px] text-[var(--text-muted)]">
              {owner ? (
                <span className="flex items-center gap-1.5">
                  <span
                    aria-hidden
                    className="flex size-6 items-center justify-center rounded-full bg-[#e85002] text-[11px] font-bold text-white"
                  >
                    {owner.displayName.trim().charAt(0)}
                  </span>
                  {owner.displayName}
                </span>
              ) : null}
              {teamName ? (
                <span>{isEn ? `Team: ${teamName}` : `تیم: ${teamName}`}</span>
              ) : null}
              {project.targetDate ? (
                <span className="flex items-center gap-1.5">
                  <CalendarClock size={14} aria-hidden />
                  {isEn
                    ? `Target: ${formatLocaleDate(project.targetDate, "en")}`
                    : `مهلت: ${formatLocaleDate(project.targetDate, "fa")}`}
                </span>
              ) : null}
            </div>
          </div>
          <ProgressRing
            value={project.progress}
            size={84}
            strokeWidth={8}
            label={isEn ? "Progress" : "پیشرفت کلی"}
          />
        </div>
      </CardHeader>
    </Card>
  );
}

/* ============================================================
   b. HealthRow
   ============================================================ */

function HealthRow({
  health,
  reason,
  locale,
}: {
  health: Parameters<typeof HealthBadge>[0]["health"];
  reason?: string;
  locale: "fa" | "en";
}) {
  const isEn = locale === "en";
  const displayReason =
    reason ||
    (isEn ? "No active risks identified" : "بدون ریسک شناسایی‌شده");

  return (
    <section aria-label={isEn ? "Project health" : "وضعیت سلامت پروژه"}>
      <Card>
        <CardContent className="py-4">
          <div className="flex flex-wrap items-center gap-3">
            <HealthBadge health={health} />
            <p className="text-[13.5px] text-[var(--text-secondary)]">
              {isEn && displayReason === "بدون ریسک شناسایی‌شده"
                ? "No active risks identified"
                : displayReason}
            </p>
          </div>
        </CardContent>
      </Card>
    </section>
  );
}

/* ============================================================
   c. MilestoneProgress
   ============================================================ */

function MilestoneProgress({
  milestones,
  issues,
  locale,
}: {
  milestones: Milestone[];
  issues: { milestoneId?: string | null; status: IssueStatus }[];
  locale: "fa" | "en";
}) {
  const isEn = locale === "en";
  return (
    <section aria-label={isEn ? "Milestones" : "پیشرفت مایلستون‌ها"}>
      <Card className="h-full">
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <Target size={16} className="text-[var(--primary)]" aria-hidden />
            {isEn ? "Milestones" : "مایلستون‌ها"}
          </CardTitle>
          <CardDescription>
            {isEn
              ? "Issue completion rate per milestone"
              : "درصد تکمیل ایشوهای هر مایلستون"}
          </CardDescription>
        </CardHeader>
        <CardContent className="flex flex-col gap-4">
          {milestones.length === 0 ? (
            <div className="fd-inner py-8 text-center text-[13px] text-[var(--text-muted)]">
              {isEn
                ? "No milestones defined for this project yet."
                : "مایلستونی برای این پروژه تعریف نشده است."}
            </div>
          ) : (
            milestones.map((m) => {
              const scoped = issues.filter((i) => i.milestoneId === m.id);
              const total = scoped.length;
              const done = scoped.filter((i) => i.status === "done").length;
              const pct = total > 0 ? done / total : 0;
              return (
                <div key={m.id} className="fd-inner p-3.5 flex flex-col gap-2">
                  <div className="flex items-center justify-between gap-2">
                    <span className="flex items-center gap-2 text-[13.5px] font-medium">
                      {m.title}
                      <Badge
                        variant={
                          m.status === "completed"
                            ? "success"
                            : m.status === "active"
                              ? "warning"
                              : "secondary"
                        }
                        className="text-[11px]"
                      >
                        {getMilestoneStatusLabel(m.status, locale)}
                      </Badge>
                    </span>
                    <span className="text-[12.5px] text-[var(--text-secondary)] tabular-nums" dir="ltr">
                      {fmtPct(pct, locale)} · {fmtNum(done, locale)}/{fmtNum(total, locale)}
                    </span>
                  </div>
                  <div className="h-1.5 w-full overflow-hidden rounded-full bg-[#242424]">
                    <div
                      className="h-full rounded-full bg-gradient-to-r from-[#c10801] via-[#e85002] to-[#f16001] transition-[width] duration-300"
                      style={{ width: `${Math.round(pct * 100)}%` }}
                      role="progressbar"
                      aria-valuenow={Math.round(pct * 100)}
                      aria-valuemin={0}
                      aria-valuemax={100}
                    />
                  </div>
                  {m.targetDate ? (
                    <span className="text-[11.5px] text-[var(--text-muted)]">
                      {isEn ? "Due: " : "مهلت: "}
                      {formatLocaleDate(m.targetDate, locale)}
                    </span>
                  ) : null}
                </div>
              );
            })
          )}
        </CardContent>
      </Card>
    </section>
  );
}

/* ============================================================
   d. CycleCard
   ============================================================ */

function CycleCard({ cycle, locale }: { cycle?: Cycle; locale: "fa" | "en" }) {
  const isEn = locale === "en";
  if (!cycle) {
    return (
      <section aria-label={isEn ? "Active Cycle" : "سایکل جاری"}>
        <Card className="h-full">
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <Rocket size={16} className="text-[var(--primary)]" aria-hidden />
              {isEn ? "Active Cycle" : "سایکل جاری"}
            </CardTitle>
            <CardDescription>
              {isEn ? "Current sprint velocity and burndown" : "سرعت و روند اسپرینت فعال"}
            </CardDescription>
          </CardHeader>
          <CardContent>
            <div className="fd-inner py-8 text-center text-[13px] text-[var(--text-muted)]">
              {isEn ? "No active cycle right now." : "سایکل فعالی وجود ندارد."}
            </div>
          </CardContent>
        </Card>
      </section>
    );
  }

  const burndown = getBurndownData();

  return (
    <section aria-label={isEn ? "Active Cycle" : "سایکل جاری"}>
      <Card className="h-full">
        <CardHeader>
          <div className="flex items-center justify-between gap-2">
            <CardTitle className="flex items-center gap-2">
              <Rocket size={16} className="text-[var(--primary)]" aria-hidden />
              {cycle.name}
            </CardTitle>
            <Badge variant="warning" className="text-[11px]">
              {getCycleStatusLabel(cycle.status, locale)}
            </Badge>
          </div>
          <CardDescription>
            {formatLocaleDate(cycle.startDate, locale)}{" "}
            {isEn ? "to" : "تا"}{" "}
            {formatLocaleDate(cycle.endDate, locale)}
          </CardDescription>
        </CardHeader>
        <CardContent className="flex flex-col gap-3">
          {cycle.goal ? (
            <p className="text-[13.5px] text-[var(--text-secondary)]">{cycle.goal}</p>
          ) : null}
          <div>
            <div className="mb-1.5 flex items-center justify-between text-[12.5px] text-[var(--text-muted)]">
              <span>{isEn ? "Cycle Progress" : "پیشرفت سایکل"}</span>
              <span className="font-semibold text-[var(--text-primary)] tabular-nums">
                {fmtPct(cycle.progress ?? 0, locale)}
              </span>
            </div>
            <div className="h-1.5 w-full overflow-hidden rounded-full bg-[#242424]">
              <div
                className="h-full rounded-full bg-gradient-to-r from-[#c10801] via-[#e85002] to-[#f16001]"
                style={{ width: `${Math.round((cycle.progress ?? 0) * 100)}%` }}
                role="progressbar"
                aria-valuenow={Math.round((cycle.progress ?? 0) * 100)}
                aria-valuemin={0}
                aria-valuemax={100}
              />
            </div>
          </div>
          <BurndownChart data={burndown} />
          <p className="text-[12.5px] text-[var(--text-muted)] tabular-nums">
            {isEn
              ? `Completed estimate: ${cycle.doneEstimate ?? 0} of ${cycle.totalEstimate ?? 0} pts`
              : `برآورد انجام‌شده: ${faNumber(cycle.doneEstimate ?? 0)} از ${faNumber(cycle.totalEstimate ?? 0)} نقطه`}
          </p>
        </CardContent>
      </Card>
    </section>
  );
}

/* ============================================================
   e. WorkCounts
   ============================================================ */

const statusCards: {
  status: IssueStatus;
  icon: LucideIcon;
  color: string;
  bg: string;
}[] = [
  { status: "todo", icon: ListTodo, color: "#a7a7a7", bg: "rgba(167,167,167,0.12)" },
  { status: "in_progress", icon: Loader, color: "#f16001", bg: "rgba(241,96,1,0.14)" },
  { status: "in_review", icon: GitPullRequest, color: "#d9c3ab", bg: "rgba(217,195,171,0.14)" },
  { status: "blocked", icon: AlertTriangle, color: "#ef4444", bg: "rgba(239,68,68,0.14)" },
  { status: "done", icon: CheckCircle2, color: "#22c55e", bg: "rgba(34,197,94,0.14)" },
];

function WorkCounts({
  counts,
  locale,
}: {
  counts: Partial<Record<IssueStatus, number>>;
  locale: "fa" | "en";
}) {
  const isEn = locale === "en";
  return (
    <section aria-label={isEn ? "Work Status" : "وضعیت کارها"}>
      <Card className="h-full">
        <CardHeader>
          <CardTitle>{isEn ? "Work Status" : "وضعیت کارها"}</CardTitle>
          <CardDescription>
            {isEn ? "Issue distribution by status" : "توزیع ایشوها بر اساس وضعیت"}
          </CardDescription>
        </CardHeader>
        <CardContent className="grid grid-cols-2 gap-3 sm:grid-cols-3">
          {statusCards.map(({ status, icon: Icon, color, bg }) => (
            <div
              key={status}
              className="fd-inner flex flex-col gap-2 p-3.5"
            >
              <span
                className="flex size-7 items-center justify-center rounded-full"
                style={{ backgroundColor: bg, color }}
              >
                <Icon size={14} aria-hidden />
              </span>
              <span className="text-[22px] font-bold leading-none tabular-nums">
                {fmtNum(counts[status] ?? 0, locale)}
              </span>
              <span
                className="text-[11.5px] font-medium"
                style={{ color }}
              >
                {getIssueStatusLabel(status, locale)}
              </span>
            </div>
          ))}
          <div className="fd-inner col-span-2 flex items-center justify-between border-dashed p-3 sm:col-span-3">
            <span className="text-[12.5px] text-[var(--text-muted)] tabular-nums">
              {isEn
                ? `Backlog: ${counts.backlog ?? 0} · Cancelled: ${counts.cancelled ?? 0}`
                : `بک‌لاگ: ${faNumber(counts.backlog ?? 0)} · لغو شده: ${faNumber(counts.cancelled ?? 0)}`}
            </span>
          </div>
        </CardContent>
      </Card>
    </section>
  );
}

/* ============================================================
   f. TeamPanel
   ============================================================ */

function TeamPanel({
  members,
  issues,
  locale,
}: {
  members: Member[];
  issues: { assignee?: { id: string } | null }[];
  locale: "fa" | "en";
}) {
  const isEn = locale === "en";
  const maxCount = Math.max(
    1,
    ...members.map((m) => issues.filter((i) => i.assignee?.id === m.id).length)
  );

  return (
    <section aria-label={isEn ? "Team" : "تیم"}>
      <Card className="h-full">
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <Users size={16} className="text-[var(--primary)]" aria-hidden />
            {isEn ? "Team" : "تیم"}
          </CardTitle>
          <CardDescription>
            {isEn
              ? "Workload per member (assigned issues)"
              : "حجم کاری هر عضو (تعداد ایشوهای تخصیص‌یافته)"}
          </CardDescription>
        </CardHeader>
        <CardContent className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          {members.length === 0 ? (
            <div className="fd-inner col-span-2 py-8 text-center text-[13px] text-[var(--text-muted)]">
              {isEn
                ? "No members assigned to this project yet."
                : "هنوز عضوی به این پروژه افزوده نشده است."}
            </div>
          ) : (
            members.map((m) => {
              const count = issues.filter((i) => i.assignee?.id === m.id).length;
              const pct = count / maxCount;
              return (
                <div key={m.id} className="fd-inner flex items-center gap-3 p-3">
                  <span
                    aria-hidden
                    className="flex size-8 shrink-0 items-center justify-center rounded-full bg-gradient-to-br from-[#f16001] to-[#c10801] text-[12px] font-bold text-white"
                  >
                    {m.displayName.trim().charAt(0)}
                  </span>
                  <div className="flex min-w-0 flex-1 flex-col gap-1.5">
                    <div className="flex items-center justify-between gap-2">
                      <span className="truncate text-[13px] font-medium text-[var(--text-primary)]">
                        {m.displayName}
                      </span>
                      <span className="text-[11.5px] text-[var(--text-muted)] tabular-nums shrink-0">
                        {isEn ? `${count} issues` : `${faNumber(count)} ایشو`}
                      </span>
                    </div>
                    <div className="h-1.5 w-full overflow-hidden rounded-full bg-[#242424]">
                      <div
                        className="h-full rounded-full bg-[#e85002]"
                        style={{ width: `${Math.round(pct * 100)}%` }}
                      />
                    </div>
                  </div>
                </div>
              );
            })
          )}
        </CardContent>
      </Card>
    </section>
  );
}

/* ============================================================
   g. GitHubPanel
   ============================================================ */

function GitHubPanel({
  prs,
  commits,
  locale,
}: {
  prs: PullRequest[];
  commits: Commit[];
  locale: "fa" | "en";
}) {
  const isEn = locale === "en";
  const openPrs = prs.filter((p) => p.state === "open");
  const mergedThisWeek = prs.filter((p) => {
    if (p.state !== "merged" || !p.mergedAt) return false;
    const merged = new Date(p.mergedAt);
    const weekAgo = new Date(Date.now() - 7 * 24 * 60 * 60 * 1000);
    return merged >= weekAgo;
  });

  return (
    <section aria-label={isEn ? "GitHub Activity" : "فعالیت گیت‌هاب"}>
      <Card className="h-full">
        <CardHeader>
          <div className="flex flex-wrap items-center justify-between gap-2">
            <CardTitle className="flex items-center gap-2">
              <FolderGit2 size={16} className="text-[var(--primary)]" aria-hidden />
              {isEn ? "GitHub" : "گیت‌هاب"}
            </CardTitle>
            <div className="flex items-center gap-2">
              <Badge variant="warning" className="text-[11px]">
                <GitPullRequest size={11} aria-hidden />
                {isEn ? `${openPrs.length} open` : `${faNumber(openPrs.length)} باز`}
              </Badge>
              <Badge variant="success" className="text-[11px]">
                <GitMerge size={11} aria-hidden />
                {isEn
                  ? `${mergedThisWeek.length} merged`
                  : `${faNumber(mergedThisWeek.length)} مرج این هفته`}
              </Badge>
            </div>
          </div>
        </CardHeader>
        <CardContent>
          {commits.length === 0 ? (
            <div className="fd-inner py-8 text-center text-[13px] text-[var(--text-muted)]">
              {isEn ? "No commits to display." : "کامیتی برای نمایش وجود ندارد."}
            </div>
          ) : (
            <ul className="flex flex-col gap-2.5">
              {commits.slice(0, 5).map((c) => (
                <li key={c.id} className="fd-inner flex items-center gap-2.5 px-3 py-2 text-[12.5px]">
                  <GitCommitHorizontal size={14} className="shrink-0 text-[var(--primary)]" aria-hidden />
                  <span className="font-mono text-[11.5px] text-[var(--text-muted)]" dir="ltr">
                    {c.sha.slice(0, 7)}
                  </span>
                  <span className="min-w-0 flex-1 truncate text-[var(--text-primary)]">{c.message}</span>
                  <span className="shrink-0 text-[11px] text-[var(--text-muted)]">
                    {formatRelative(c.committedAt, locale)}
                  </span>
                </li>
              ))}
            </ul>
          )}
        </CardContent>
      </Card>
    </section>
  );
}

/* ============================================================
   h. TimelinePanel
   ============================================================ */

function TimelinePanel({ events, locale }: { events: ActivityEvent[]; locale: "fa" | "en" }) {
  const isEn = locale === "en";
  return (
    <section aria-label={isEn ? "Recent Activity" : "فعالیت‌های اخیر"}>
      <Card className="h-full">
        <CardHeader>
          <CardTitle>{isEn ? "Recent Activity" : "فعالیت‌های اخیر"}</CardTitle>
          <CardDescription>
            {isEn
              ? "Combined workspace and GitHub events"
              : "ترکیب رویدادهای داخلی و گیت‌هاب"}
          </CardDescription>
        </CardHeader>
        <CardContent>
          {events.length === 0 ? (
            <div className="fd-inner py-8 text-center text-[13px] text-[var(--text-muted)]">
              {isEn ? "No activity recorded yet." : "فعالیت جدیدی ثبت نشده است."}
            </div>
          ) : (
            <ul className="flex flex-col gap-2.5">
              {events.map((e) => (
                <li key={e.id} className="fd-inner flex items-start gap-2.5 p-2.5">
                  <span
                    aria-hidden
                    className={`mt-0.5 flex size-6 shrink-0 items-center justify-center rounded-full ${
                      e.kind === "github"
                        ? "bg-white/10 text-[var(--text-secondary)]"
                        : "bg-[var(--accent-pop-soft)] text-[var(--primary)]"
                    }`}
                  >
                    {e.kind === "github" ? (
                      <FolderGit2 size={12} />
                    ) : (
                      <Circle size={7} fill="currentColor" />
                    )}
                  </span>
                  <div className="flex min-w-0 flex-1 flex-col">
                    <span className="text-[12.5px]">
                      <span className="font-medium text-[var(--text-primary)]">
                        {e.actor?.displayName ?? e.actorLogin}
                      </span>{" "}
                      <span className="text-[var(--text-muted)]">{e.title}</span>
                    </span>
                    <span className="text-[11px] text-[var(--text-muted)]">
                      {formatRelative(e.createdAt, locale)}
                    </span>
                  </div>
                </li>
              ))}
            </ul>
          )}
        </CardContent>
      </Card>
    </section>
  );
}

/* ============================================================
   i. RisksPanel
   ============================================================ */

const riskKindIcon: Record<Risk["kind"], LucideIcon> = {
  blocked: Lock,
  overdue: CalendarClock,
  stale_pr: GitPullRequest,
  unassigned: UserX,
  deadline: CalendarClock,
};

const severityVariant: Record<Risk["severity"], "destructive" | "warning" | "secondary"> = {
  high: "destructive",
  medium: "warning",
  low: "secondary",
};

function RisksPanel({ risks, locale }: { risks: Risk[]; locale: "fa" | "en" }) {
  const isEn = locale === "en";
  const sevLabel = (sev: Risk["severity"]) => {
    if (isEn) return sev === "high" ? "High" : sev === "medium" ? "Medium" : "Low";
    return sev === "high" ? "بالا" : sev === "medium" ? "متوسط" : "کم";
  };

  return (
    <section aria-label={isEn ? "Risks" : "ریسک‌ها"}>
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <AlertTriangle size={16} className="text-[var(--primary)]" aria-hidden />
            {isEn ? "Risks" : "ریسک‌ها"}
          </CardTitle>
          <CardDescription>
            {isEn
              ? "Items requiring immediate attention"
              : "مواردی که به توجه فوری نیاز دارند"}
          </CardDescription>
        </CardHeader>
        <CardContent className="flex flex-col gap-2.5">
          {risks.length === 0 ? (
            <div className="fd-inner py-6 text-center text-[13px] text-[var(--text-muted)]">
              {isEn
                ? "No active risks identified for this project."
                : "ریسک فعالی برای این پروژه شناسایی نشده است."}
            </div>
          ) : (
            risks.map((r) => {
              const Icon = riskKindIcon[r.kind];
              return (
                <div key={r.id} className="fd-inner flex items-start gap-3 p-3.5">
                  <span className="mt-0.5 text-[var(--primary)]">
                    <Icon size={16} aria-hidden />
                  </span>
                  <div className="flex min-w-0 flex-1 flex-col gap-1">
                    <div className="flex items-center gap-2">
                      <span className="text-[13.5px] font-medium text-[var(--text-primary)]">
                        {r.title}
                      </span>
                      <Badge variant={severityVariant[r.severity]} className="text-[11px]">
                        {sevLabel(r.severity)}
                      </Badge>
                    </div>
                    <span className="text-[12.5px] text-[var(--text-muted)]">{r.detail}</span>
                  </div>
                </div>
              );
            })
          )}
        </CardContent>
      </Card>
    </section>
  );
}
