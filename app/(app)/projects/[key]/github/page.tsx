"use client";

import { useEffect, useState } from "react";
import { useParams } from "next/navigation";
import {
  GitPullRequest,
  GitCommit,
  Copy,
  Check,
  ExternalLink,
  Link as LinkIcon,
  Sparkles,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { GithubIcon } from "@/components/ui/github-icon";
import { useUserRole } from "@/lib/role-context";
import { useProjectStore } from "@/lib/project-store";
import { useI18n } from "@/lib/i18n/context";
import { faNumber } from "@/lib/format";

export default function GithubPage() {
  const params = useParams<{ key: string }>();
  const projectKey = (params?.key || "PM").toUpperCase();
  const { locale, dir } = useI18n();
  const isEn = locale === "en";

  const { isAdmin } = useUserRole();
  const { members, updateMember } = useProjectStore();

  const [copiedLink, setCopiedLink] = useState(false);

  const [prs] = useState<{
    id: string;
    prNumber: number;
    title: string;
    authorLogin: string;
    state: "open" | "merged" | "closed";
    url: string;
    repoName: string;
    updatedAt: string;
  }[]>([]);

  const [commits] = useState<{
    id: string;
    sha: string;
    message: string;
    authorLogin: string;
    branch: string;
    time: string;
  }[]>([]);

  const [suggestions, setSuggestions] = useState<{
    id: string;
    issueKey: string;
    issueTitle: string;
    currentStatus: string;
    suggestedStatus: string;
    confidence?: number;
  }[]>([]);

  const [inviteLink, setInviteLink] = useState(
    `https://flowdeck.dev/register?invite=${projectKey.toLowerCase()}-gh`
  );

  useEffect(() => {
    if (typeof window !== "undefined") {
      setInviteLink(`${window.location.origin}/register?invite=${projectKey.toLowerCase()}-gh`);
    }
  }, [projectKey]);

  const copyInvite = async () => {
    try {
      await navigator.clipboard.writeText(inviteLink);
      setCopiedLink(true);
      setTimeout(() => setCopiedLink(false), 2000);
    } catch {
      // ignore clipboard denial
    }
  };

  const handleSuggestionAction = async (id: string, action: "accept" | "reject" = "accept") => {
    try {
      const res = await fetch(`/api/github/suggestions/${action}`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ linkId: id }),
      });
      if (res.ok) {
        setSuggestions((prev) => prev.filter((s) => s.id !== id));
      }
    } catch {
      // ignore
    }
  };

  return (
    <div dir={dir} className="space-y-5 pb-12">
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <div className="flex items-center gap-2">
            <h1 className="text-[20px] font-bold tracking-tight text-[var(--text-primary)]">
              {isEn ? "GitHub Intelligence & Sync" : "هوش و یکپارچه‌سازی GitHub"}
            </h1>
            <Badge
              variant="outline"
              className="font-mono text-xs border-[var(--accent-pop-border)] bg-[var(--accent-pop-soft)] text-[#f16001]"
            >
              {projectKey}
            </Badge>
          </div>
          <p className="text-[13px] text-[var(--text-muted)] mt-1">
            {isEn
              ? "Manage team GitHub accounts, invite links, pull requests, and repository sync"
              : "مشاهده حساب‌های گیت‌هاب اعضا، تولید لینک دعوت، بررسی PRها و همگام‌سازی مخازن"}
          </p>
        </div>

        <div className="flex items-center gap-2">
          <Button onClick={copyInvite} variant="outline" className="gap-2 text-xs">
            {copiedLink ? (
              <Check className="w-3.5 h-3.5 text-emerald-500" />
            ) : (
              <LinkIcon className="w-3.5 h-3.5" />
            )}
            {copiedLink
              ? isEn
                ? "Link Copied!"
                : "لینک کپی شد!"
              : isEn
                ? "Copy Invite Link"
                : "کپی لینک دعوت همکاران"}
          </Button>

          <Button asChild size="sm" className="gap-2">
            <a href="https://github.com/apps" target="_blank" rel="noreferrer">
              <GithubIcon size={14} />
              {isEn ? "Connect GitHub App" : "اتصال GitHub App"}
            </a>
          </Button>
        </div>
      </div>

      {/* Invite Link Banner */}
      <Card className="border-[var(--accent-pop-border)] bg-[var(--accent-pop-soft)]">
        <CardContent className="p-4 sm:p-5 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <div className="fd-control w-10 h-10 bg-[#e85002]/20 flex items-center justify-center text-[#f16001] shrink-0">
              <LinkIcon className="w-5 h-5" />
            </div>
            <div>
              <h3 className="text-sm font-bold text-[var(--text-primary)]">
                {isEn
                  ? `Quick Invite Link for ${projectKey}`
                  : `لینک دعوت سریع به پروژه ${projectKey}`}
              </h3>
              <p className="text-xs text-[var(--text-muted)] mt-0.5">
                {isEn
                  ? "Share this link so teammates can join directly and connect their GitHub accounts."
                  : "این لینک را برای اعضای تیم ارسال کنید تا مستقیم وارد پروژه شده و گیت‌هاب خود را وصل کنند."}
              </p>
            </div>
          </div>
          <div className="flex items-center gap-2 w-full sm:w-auto">
            <Input
              readOnly
              value={inviteLink}
              className="text-xs font-mono max-w-xs h-9 text-left"
              dir="ltr"
            />
            <Button size="sm" onClick={copyInvite} className="gap-1.5 shrink-0">
              {copiedLink ? <Check className="w-4 h-4" /> : <Copy className="w-4 h-4" />}
              {copiedLink ? (isEn ? "Copied" : "کپی شد") : isEn ? "Copy" : "کپی"}
            </Button>
          </div>
        </CardContent>
      </Card>

      {/* Team Members' GitHub Accounts */}
      <Card>
        <CardHeader className="pb-3">
          <CardTitle className="text-base flex items-center gap-2">
            <GithubIcon size={16} />
            {isEn
              ? `Team GitHub Accounts (${members.length})`
              : `حساب‌های GitHub اعضای تیم (${faNumber(members.length)})`}
          </CardTitle>
          <CardDescription className="text-xs mt-1">
            {isEn
              ? "Linked usernames used to track pull requests, commits, and individual analytics"
              : "یوزرنیم‌های متصل به پروژه جهت رهگیری PRها، کامیت‌ها و آنالیتیکس فردی"}
          </CardDescription>
        </CardHeader>
        <CardContent>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
            {members.map((m) => (
              <div
                key={m.id}
                className="fd-inner p-3.5 hover:border-[var(--accent-pop-border)] transition-colors flex flex-col justify-between gap-3"
              >
                <div className="flex items-center gap-2.5">
                  <div
                    className={`w-8 h-8 rounded-full flex items-center justify-center font-bold text-xs text-white ${
                      m.role === "admin"
                        ? "bg-[#e85002]"
                        : m.role === "intern"
                          ? "bg-[#646464]"
                          : "bg-[#333333]"
                    }`}
                  >
                    {m.displayName.charAt(0)}
                  </div>
                  <div className="min-w-0">
                    <span className="font-semibold text-xs text-[var(--text-primary)] block truncate">
                      {m.displayName}
                    </span>
                    <span className="text-[10.5px] text-[var(--text-muted)] block">
                      {m.role === "admin"
                        ? isEn
                          ? "Admin"
                          : "مدیر"
                        : m.role === "intern"
                          ? isEn
                            ? "Intern"
                            : "کارآموز"
                          : isEn
                            ? "Engineer"
                            : "مهندس"}
                    </span>
                  </div>
                </div>

                <div className="pt-2 border-t border-[var(--border-hairline)] flex items-center justify-between">
                  {m.githubLogin ? (
                    <a
                      href={`https://github.com/${m.githubLogin}`}
                      target="_blank"
                      rel="noreferrer"
                      className="inline-flex items-center gap-1 text-[11px] font-mono text-[var(--primary)] hover:underline"
                    >
                      <GithubIcon size={12} />
                      @{m.githubLogin}
                      <ExternalLink className="w-2.5 h-2.5 opacity-60" />
                    </a>
                  ) : (
                    <span className="text-[11px] text-[var(--text-muted)]">
                      {isEn ? "Not linked" : "متصل نشده"}
                    </span>
                  )}

                  {isAdmin && (
                    <button
                      type="button"
                      onClick={() => {
                        const nextGh = prompt(
                          isEn
                            ? `GitHub username for ${m.displayName}:`
                            : `یوزرنیم GitHub برای ${m.displayName}:`,
                          m.githubLogin || ""
                        );
                        if (nextGh !== null) {
                          updateMember(m.id, { githubLogin: nextGh.trim() });
                        }
                      }}
                      className="text-[10.5px] text-[var(--text-muted)] hover:text-white underline cursor-pointer"
                    >
                      {m.githubLogin
                        ? isEn
                          ? "Edit"
                          : "ویرایش"
                        : isEn
                          ? "+ Add"
                          : "+ افزودن"}
                    </button>
                  )}
                </div>
              </div>
            ))}
          </div>
        </CardContent>
      </Card>

      {/* Status Suggestions */}
      {suggestions.length > 0 && (
        <Card className="border-[var(--accent-pop-border)] bg-[var(--accent-pop-soft)]">
          <CardHeader className="pb-3">
            <CardTitle className="text-sm font-bold flex items-center gap-2 text-[#f16001]">
              <Sparkles className="w-4 h-4" />
              {isEn
                ? `Smart Status Suggestions (${suggestions.length})`
                : `پیشنهادهای هوشمند تغییر وضعیت از GitHub (${faNumber(suggestions.length)})`}
            </CardTitle>
            <CardDescription className="text-xs">
              {isEn
                ? "Suggested status transitions based on merged or closed pull requests:"
                : "بر اساس مرج یا بسته شدن PRها، این تغییر وضعیت‌ها پیشنهاد شده است:"}
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-2">
            {suggestions.map((s) => (
              <div
                key={s.id}
                className="fd-inner flex items-center justify-between p-3 text-xs"
              >
                <div>
                  <span className="font-mono font-bold text-[var(--text-primary)]">{s.issueKey}</span>
                  <span className="ms-2 font-medium">{s.issueTitle}</span>
                  <p className="text-[11px] text-[var(--text-muted)] mt-0.5">
                    {isEn ? "Transition from " : "تغییر وضعیت از "}
                    <span className="font-semibold">{s.currentStatus}</span>
                    {isEn ? " to " : " به "}
                    <span className="font-semibold text-[var(--primary)]">{s.suggestedStatus}</span>
                  </p>
                </div>
                <div className="flex items-center gap-2">
                  <Button
                    size="sm"
                    onClick={() => handleSuggestionAction(s.id, "accept")}
                    className="h-7 px-3 text-xs"
                  >
                    {isEn ? "Accept" : "تأیید"}
                  </Button>
                  <Button
                    size="sm"
                    variant="outline"
                    onClick={() => handleSuggestionAction(s.id, "reject")}
                    className="h-7 px-3 text-xs"
                  >
                    {isEn ? "Dismiss" : "رد"}
                  </Button>
                </div>
              </div>
            ))}
          </CardContent>
        </Card>
      )}

      {/* PRs and Commits Grid */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        <Card>
          <CardHeader className="pb-3">
            <CardTitle className="text-base flex items-center gap-2">
              <GitPullRequest className="w-4 h-4 text-[var(--primary)]" />
              {isEn ? "Recent Pull Requests" : "Pull Requestهای اخیر"}
            </CardTitle>
          </CardHeader>
          <CardContent className="divide-y divide-[var(--border-hairline)]">
            {prs.length === 0 ? (
              <div className="fd-inner py-8 text-center text-xs text-[var(--text-muted)]">
                {isEn
                  ? "No synced pull requests for this repository yet."
                  : "هنوز هیچ Pull Request همگام‌سازی‌شده‌ای برای این مخزن ثبت نشده است."}
              </div>
            ) : (
              prs.map((pr) => (
                <div key={pr.id} className="py-3 first:pt-0 last:pb-0 flex items-center justify-between gap-3 text-xs">
                  <div className="min-w-0">
                    <a
                      href={pr.url}
                      target="_blank"
                      rel="noreferrer"
                      className="font-medium hover:underline block truncate text-[var(--text-primary)] text-sm"
                    >
                      #{pr.prNumber} — {pr.title}
                    </a>
                    <p className="text-[var(--text-muted)] text-[11px] mt-0.5">
                      {pr.repoName} · @{pr.authorLogin} · {pr.updatedAt}
                    </p>
                  </div>
                  <Badge
                    variant={pr.state === "merged" ? "secondary" : "default"}
                    className="text-[10px] shrink-0"
                  >
                    {pr.state === "merged"
                      ? isEn
                        ? "Merged"
                        : "مرج‌شده"
                      : isEn
                        ? "Open"
                        : "باز"}
                  </Badge>
                </div>
              ))
            )}
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="pb-3">
            <CardTitle className="text-base flex items-center gap-2">
              <GitCommit className="w-4 h-4 text-[#d9c3ab]" />
              {isEn ? "Recent Commits" : "آخرین کامیت‌های ثبت‌شده"}
            </CardTitle>
          </CardHeader>
          <CardContent className="divide-y divide-[var(--border-hairline)]">
            {commits.length === 0 ? (
              <div className="fd-inner py-8 text-center text-xs text-[var(--text-muted)]">
                {isEn
                  ? "No commits recorded for this project yet."
                  : "هنوز کامیتی در این پروژه ثبت نشده است."}
              </div>
            ) : (
              commits.map((c) => (
                <div key={c.id} className="py-3 first:pt-0 last:pb-0 flex items-center justify-between gap-3 text-xs">
                  <div className="min-w-0">
                    <span className="font-mono text-[11px] text-[var(--primary)] font-bold">
                      {c.sha}
                    </span>
                    <span className="ms-2 font-medium text-[var(--text-primary)]">{c.message}</span>
                    <p className="text-[var(--text-muted)] text-[11px] mt-0.5">
                      {isEn ? "Branch" : "شاخه"} {c.branch} · @{c.authorLogin} · {c.time}
                    </p>
                  </div>
                </div>
              ))
            )}
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
