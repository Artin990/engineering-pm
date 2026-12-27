/* eslint-disable @next/next/no-img-element */
"use client";

import { useState, useEffect } from "react";
import Link from "next/link";
import { usePathname, useParams } from "next/navigation";
import {
  Bell,
  ChevronDown,
  Languages,
  LogOut,
  Menu,
  Moon,
  Sun,
  X,
  UserPlus,
  LayoutGrid,
  CheckSquare,
  Layers,
  Map,
  Target,
  Activity,
  BarChart3,
  Settings,
} from "lucide-react";
import { useTheme } from "next-themes";
import { GithubIcon } from "@/components/ui/github-icon";
import { useUserRole } from "@/lib/role-context";
import { useI18n } from "@/lib/i18n/context";
import { useTransitionStore } from "@/lib/transition-store";

/**
 * Top Horizontal Navigation Bar matching the deep obsidian + golden-amber reference.
 * Sticky at top; mobile opens a smooth ease-in/out slide drawer.
 */
export function Sidebar() {
  const pathname = usePathname();
  const params = useParams<{ key?: string }>();
  const currentKey = (params?.key || "").toUpperCase();

  const { profile, logout, isAdmin } = useUserRole();
  const { t, locale, dir, toggleLocale } = useI18n();
  const { resolvedTheme, setTheme } = useTheme();
  const triggerRipple = useTransitionStore((s) => s.triggerRipple);

  const [mounted, setMounted] = useState(false);
  const [mobileOpen, setMobileOpen] = useState(false);
  const [chatUnreadCount, setChatUnreadCount] = useState<number>(0);

  useEffect(() => {
    setMounted(true);
  }, []);

  useEffect(() => {
    let cancelled = false;
    const updateChatCounts = async () => {
      try {
        const res = await fetch("/api/v1/chat");
        if (res.ok && !cancelled) {
          const json = await res.json();
          const total =
            typeof json.totalCount === "number"
              ? json.totalCount
              : Array.isArray(json.messages)
                ? json.messages.length
                : 0;
          if (pathname === "/chat") {
            setChatUnreadCount(0);
            localStorage.setItem("flowdeck_chat_last_read_count", String(total));
          } else {
            const lastRead = Number(
              localStorage.getItem("flowdeck_chat_last_read_count") || "0"
            );
            setChatUnreadCount(Math.max(0, total - lastRead));
          }
        }
      } catch {
        // ignore transient network errors
      }
    };

    updateChatCounts();
    const interval = setInterval(() => {
      if (
        pathname !== "/chat" &&
        typeof document !== "undefined" &&
        document.visibilityState === "visible"
      ) {
        updateChatCounts();
      }
    }, 30000);

    const onChatRead = () => setChatUnreadCount(0);
    window.addEventListener("flowdeck_chat_read", onChatRead);
    return () => {
      cancelled = true;
      clearInterval(interval);
      window.removeEventListener("flowdeck_chat_read", onChatRead);
    };
  }, [pathname]);

  useEffect(() => {
    setMobileOpen(false);
  }, [pathname]);

  useEffect(() => {
    if (!mobileOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") setMobileOpen(false);
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [mobileOpen]);

  const isDark = mounted && resolvedTheme === "dark";

  const topLinks = [
    {
      href: "/projects",
      label: locale === "fa" ? "نمای کلی" : "Overview",
      active: pathname === "/projects",
    },
    ...(isAdmin
      ? [
          {
            href: "/members",
            label: locale === "fa" ? "اعضا" : "Members",
            active: pathname === "/members",
          },
        ]
      : []),
    {
      href: "/chat",
      label: locale === "fa" ? "چت تیم" : "Chat",
      active: pathname === "/chat",
      dot: chatUnreadCount > 0,
    },
  ];

  const projectLinks = currentKey
    ? [
        { href: `/projects/${currentKey}`, label: locale === "fa" ? "نمای کلی" : "Overview", icon: LayoutGrid, exact: true },
        { href: `/projects/${currentKey}/issues`, label: t.nav.tasks, icon: CheckSquare },
        { href: `/projects/${currentKey}/cycles`, label: locale === "fa" ? "سایکل‌ها" : "Cycles", icon: Layers },
        { href: `/projects/${currentKey}/roadmap`, label: locale === "fa" ? "رودمپ" : "Roadmap", icon: Map },
        { href: `/projects/${currentKey}/milestones`, label: locale === "fa" ? "مایلستون‌ها" : "Milestones", icon: Target },
        { href: `/projects/${currentKey}/github`, label: "GitHub", icon: GithubIcon },
        { href: `/projects/${currentKey}/members`, label: t.nav.members, icon: UserPlus },
        { href: `/projects/${currentKey}/activity`, label: locale === "fa" ? "فعالیت" : "Activity", icon: Activity },
        { href: `/projects/${currentKey}/analytics`, label: t.nav.analytics, icon: BarChart3 },
        { href: `/projects/${currentKey}/settings`, label: t.nav.settings, icon: Settings },
      ]
    : [];

  return (
    <>
      {/* Main Top Horizontal Bar */}
      <header className="sticky top-0 z-40 w-full border-b border-[var(--border-hairline)] bg-[var(--bg-shell)]/88 backdrop-blur-xl">
        <div className="flex h-[68px] w-full items-center justify-between gap-4 px-4 sm:px-6 lg:px-9">
          {/* Start: Logo + Horizontal Nav */}
          <div className="flex items-center gap-6 lg:gap-10 min-w-0">
            <div className="flex items-center gap-2.5">
              <button
                type="button"
                onClick={() => setMobileOpen(true)}
                aria-label={locale === "fa" ? "باز کردن منو" : "Open menu"}
                className="lg:hidden flex size-9 items-center justify-center rounded-full border border-[var(--border-hairline)] bg-[var(--bg-card)] text-[var(--text-primary)] cursor-pointer"
              >
                <Menu size={18} />
              </button>

              <Link
                href="/projects"
                aria-label="FlowDeck"
                title="FlowDeck"
                className="relative flex size-9 items-center justify-center rounded-xl transition-transform hover:scale-105"
                style={{
                  background:
                    "radial-gradient(90% 90% at 30% 25%, rgba(245,184,65,0.28) 0%, rgba(12,14,19,0.95) 75%)",
                  border: "1px solid rgba(245,184,65,0.28)",
                }}
              >
                <img
                  src="/flowdeck-mark.png"
                  alt="FlowDeck"
                  className="size-6 object-contain dark:invert-0 invert"
                />
              </Link>
            </div>

            <nav
              aria-label={locale === "fa" ? "ناوبری اصلی" : "Main navigation"}
              className="hidden lg:flex items-center gap-7"
            >
              {topLinks.map((item) => (
                <Link
                  key={item.href}
                  href={item.href}
                  aria-current={item.active ? "page" : undefined}
                  className={`relative py-2 text-[13px] font-medium transition-colors ${
                    item.active
                      ? "text-[var(--text-primary)] font-semibold"
                      : "text-[var(--text-muted)] hover:text-[var(--text-primary)]"
                  }`}
                >
                  <span className="inline-flex items-center gap-1.5">
                    {item.label}
                    {item.dot && (
                      <span className="size-1.5 rounded-full bg-[#f5b841]" />
                    )}
                  </span>
                  {item.active && (
                    <span
                      aria-hidden="true"
                      className="absolute inset-x-0 -bottom-[2px] h-[2px] rounded-full bg-[var(--text-primary)] shadow-[0_0_10px_rgba(255,255,255,0.45)]"
                    />
                  )}
                </Link>
              ))}
            </nav>
          </div>

          {/* End: Round Icon Buttons + User Profile Pill */}
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => triggerRipple("lang", () => toggleLocale())}
              title={locale === "fa" ? "Switch to English" : "تغییر به فارسی"}
              aria-label="Toggle language"
              className="flex h-9 items-center gap-1.5 rounded-full border border-[var(--border-hairline)] bg-[var(--bg-card)] px-3 text-[11px] font-bold text-[var(--text-secondary)] hover:border-[var(--border-strong)] hover:text-[var(--text-primary)] transition-all duration-200 cursor-pointer"
            >
              <Languages size={14} />
              <span>{locale === "fa" ? "EN" : "FA"}</span>
            </button>

            <button
              type="button"
              onClick={() => triggerRipple("theme", () => setTheme(isDark ? "light" : "dark"))}
              title={isDark ? "حالت روشن" : "حالت تیره"}
              aria-label="Toggle theme"
              className="hidden sm:flex size-9 items-center justify-center rounded-full border border-[var(--border-hairline)] bg-[var(--bg-card)] text-[var(--text-secondary)] hover:border-[var(--border-strong)] hover:text-[var(--text-primary)] transition-all duration-200 cursor-pointer"
            >
              {isDark ? <Sun size={15} /> : <Moon size={15} />}
            </button>

            {isAdmin && (
              <Link
                href="/members"
                title={locale === "fa" ? "دعوت عضو جدید" : "Invite member"}
                aria-label="Members"
                className="hidden sm:flex size-9 items-center justify-center rounded-full border border-[var(--border-hairline)] bg-[var(--bg-card)] text-[var(--text-secondary)] hover:border-[var(--border-strong)] hover:text-[var(--text-primary)] transition-colors"
              >
                <UserPlus size={15} />
              </Link>
            )}

            <Link
              href="/chat"
              title={locale === "fa" ? "اعلان‌ها و چت" : "Notifications"}
              aria-label="Notifications"
              className="relative flex size-9 items-center justify-center rounded-full border border-[var(--border-hairline)] bg-[var(--bg-card)] text-[var(--text-secondary)] hover:border-[var(--border-strong)] hover:text-[var(--text-primary)] transition-colors"
            >
              <Bell size={15} />
              {chatUnreadCount > 0 && (
                <span className="absolute end-2 top-2 size-1.5 rounded-full bg-[#f5b841]" />
              )}
            </Link>

            <Link
              href="/settings"
              className="flex items-center gap-2 rounded-full border border-[var(--border-hairline)] bg-[var(--bg-card)] py-1 ps-1 pe-3 hover:border-[var(--border-strong)] transition-colors"
            >
              <span className="flex size-7 shrink-0 items-center justify-center rounded-full bg-gradient-to-br from-[#f5b841] to-[#c96e0b] text-[#0c0e13] text-[11px] font-bold overflow-hidden">
                {profile.avatar && profile.avatar.startsWith("http") ? (
                  <img src={profile.avatar} alt={profile.name} className="size-full object-cover" />
                ) : (
                  profile.name?.charAt(0) || "ک"
                )}
              </span>
              <span className="hidden md:inline max-w-[140px] truncate text-[12px] font-semibold text-[var(--text-primary)]">
                {profile.name}
              </span>
              <ChevronDown size={13} className="hidden md:inline text-[var(--text-muted)]" />
            </Link>

            <button
              type="button"
              onClick={async () => {
                await logout();
                window.location.href = "/login";
              }}
              title={t.nav.logout}
              aria-label={t.nav.logout}
              className="hidden sm:flex size-9 items-center justify-center rounded-full border border-[var(--border-hairline)] bg-[var(--bg-card)] text-[var(--text-muted)] hover:border-rose-500/40 hover:text-rose-400 transition-colors cursor-pointer"
            >
              <LogOut size={14} />
            </button>
          </div>
        </div>

        {/* Project Sub-Nav Strip (only when inside /projects/[key]/*) */}
        {currentKey && (
          <div className="border-t border-[var(--border-hairline)] bg-[var(--bg-canvas)]/70 px-4 sm:px-6 lg:px-9 overflow-x-auto">
            <div className="flex items-center gap-1.5 py-2 min-w-max">
              <span className="me-2 rounded-full border border-[#f5b841]/30 bg-[#f5b841]/10 px-2.5 py-0.5 text-[11px] font-mono font-bold text-[#f5b841]">
                {currentKey}
              </span>
              {projectLinks.map((item) => {
                const Icon = item.icon;
                const active = item.exact
                  ? pathname === item.href
                  : pathname === item.href || pathname.startsWith(item.href + "/");
                return (
                  <Link
                    key={item.href}
                    href={item.href}
                    className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-[12px] font-medium transition-colors whitespace-nowrap ${
                      active
                        ? "bg-white text-[#0b0d12] font-semibold"
                        : "text-[var(--text-muted)] hover:bg-white/[0.06] hover:text-[var(--text-primary)]"
                    }`}
                  >
                    <Icon size={13} />
                    <span>{item.label}</span>
                  </Link>
                );
              })}
            </div>
          </div>
        )}
      </header>

      {/* Mobile Animated Slide Drawer */}
      <div
        aria-hidden={!mobileOpen}
        className={`fixed inset-0 z-50 lg:hidden transition-[visibility] duration-300 ${
          mobileOpen ? "visible pointer-events-auto" : "invisible pointer-events-none"
        }`}
      >
        <div
          className={`fixed inset-0 bg-black/75 backdrop-blur-xs transition-opacity duration-300 ease-[cubic-bezier(0.22,1,0.36,1)] motion-reduce:transition-none ${
            mobileOpen ? "opacity-100" : "opacity-0"
          }`}
          onClick={() => setMobileOpen(false)}
        />
        <aside
          dir={dir}
          className={`fixed inset-y-0 start-0 z-10 flex h-full w-[268px] flex-col border-e border-[var(--border-hairline)] bg-[var(--bg-card)] p-4 shadow-2xl transition-transform duration-300 ease-[cubic-bezier(0.22,1,0.36,1)] motion-reduce:transition-none overflow-y-auto ${
            mobileOpen
              ? "translate-x-0"
              : dir === "rtl"
                ? "translate-x-full"
                : "-translate-x-full"
          }`}
        >
          <div className="mb-5 flex items-center justify-between">
            <Link
              href="/projects"
              onClick={() => setMobileOpen(false)}
              className="flex items-center gap-2.5"
            >
              <img
                src="/flowdeck-mark.png"
                alt="FlowDeck"
                className="size-7 object-contain dark:invert-0 invert"
              />
              <span className="text-[15px] font-bold text-[var(--text-primary)]">
                FlowDeck
              </span>
            </Link>
            <button
              type="button"
              onClick={() => setMobileOpen(false)}
              aria-label="Close menu"
              className="fd-control flex size-8 items-center justify-center text-[var(--text-muted)] hover:bg-white/[0.06]"
            >
              <X size={18} />
            </button>
          </div>

          <nav className="flex-1 space-y-1">
            {topLinks.map((item) => (
              <Link
                key={item.href}
                href={item.href}
                onClick={() => setMobileOpen(false)}
                className={`flex items-center justify-between px-3.5 py-2.5 text-[13px] font-medium transition-colors ${
                  item.active
                    ? "rounded-full bg-white text-[#0b0d12] font-semibold"
                    : "fd-control text-[var(--text-secondary)] hover:bg-white/[0.05] hover:text-[var(--text-primary)]"
                }`}
              >
                <span>{item.label}</span>
                {item.dot && <span className="size-2 rounded-full bg-[#f5b841]" />}
              </Link>
            ))}
          </nav>

          <div className="mt-auto border-t border-[var(--border-hairline)] pt-3 space-y-1">
            <button
              type="button"
              onClick={() => triggerRipple("theme", () => setTheme(isDark ? "light" : "dark"))}
              className="fd-control flex w-full items-center gap-2.5 px-3 py-2 text-[13px] text-[var(--text-secondary)] hover:bg-white/[0.05] cursor-pointer"
            >
              {isDark ? <Sun size={15} /> : <Moon size={15} />}
              <span>{isDark ? (locale === "fa" ? "حالت روشن" : "Light mode") : (locale === "fa" ? "حالت تیره" : "Dark mode")}</span>
            </button>
            <Link
              href="/settings"
              onClick={() => setMobileOpen(false)}
              className="fd-control flex items-center gap-2.5 px-3 py-2 text-[13px] text-[var(--text-secondary)] hover:bg-white/[0.05]"
            >
              <Settings size={15} />
              <span>{t.nav.settings}</span>
            </Link>
            <button
              type="button"
              onClick={async () => {
                await logout();
                window.location.href = "/login";
              }}
              className="fd-control flex w-full items-center gap-2.5 px-3 py-2 text-[13px] text-[var(--text-secondary)] hover:bg-white/[0.05] hover:text-rose-400 cursor-pointer"
            >
              <LogOut size={15} />
              <span>{t.nav.logout}</span>
            </button>
          </div>
        </aside>
      </div>
    </>
  );
}
