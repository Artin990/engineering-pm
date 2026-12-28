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
import { GithubIcon } from "@/components/ui/github-icon";
import { useUserRole } from "@/lib/role-context";
import { useI18n } from "@/lib/i18n/context";
import { useTransitionStore } from "@/lib/transition-store";

/**
 * Top Horizontal Navigation Bar — Carbon Black + Branding Orange (#E85002).
 * Docs link is intentionally omitted from user navigation.
 */
export function Sidebar() {
  const pathname = usePathname();
  const params = useParams<{ key?: string }>();
  const currentKey = (params?.key || "").toUpperCase();

  const { profile, logout, isAdmin } = useUserRole();
  const { t, locale, dir, toggleLocale } = useI18n();
  const triggerRipple = useTransitionStore((s) => s.triggerRipple);

  const [mobileOpen, setMobileOpen] = useState(false);
  const [chatUnreadCount, setChatUnreadCount] = useState<number>(0);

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

  const topLinks = [
    {
      href: "/projects",
      label: locale === "fa" ? "خانه" : "Home",
      active: pathname === "/projects",
    },
    ...(isAdmin
      ? [
          {
            href: "/members",
            label: locale === "fa" ? "تیم" : "Team",
            active: pathname === "/members",
          },
        ]
      : []),
    {
      href: "/chat",
      label: locale === "fa" ? "پیام‌ها" : "Messages",
      active: pathname === "/chat",
      dot: chatUnreadCount > 0,
    },
    {
      href: "/settings",
      label: locale === "fa" ? "تنظیمات" : "Settings",
      active: pathname === "/settings",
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

  const initials = (profile.name || "FD")
    .trim()
    .split(/\s+/)
    .slice(0, 2)
    .map((part) => part.charAt(0).toUpperCase())
    .join("");

  return (
    <>
      {/* Main Top Horizontal Bar */}
      <header className="sticky top-0 z-40 w-full border-b border-[var(--border-hairline)] bg-[#0b0b0b]/92 backdrop-blur-xl">
        <div className="flex h-[60px] w-full items-center justify-between gap-3 px-3.5 sm:px-5 lg:px-6">
          {/* Start: Mobile Menu + Brand Mark */}
          <div className="flex items-center gap-2.5 min-w-0">
            <button
              type="button"
              onClick={() => setMobileOpen(true)}
              aria-label={locale === "fa" ? "باز کردن منو" : "Open menu"}
              className="lg:hidden fd-control flex size-9 items-center justify-center border border-[var(--border-hairline)] bg-[var(--bg-recessed)] text-[var(--text-primary)] cursor-pointer"
            >
              <Menu size={17} />
            </button>

            <Link
              href="/projects"
              aria-label="FlowDeck"
              title="FlowDeck"
              className="fd-control relative flex size-9 items-center justify-center transition-transform hover:scale-105"
              style={{
                background: "linear-gradient(135deg, #f16001 0%, #e85002 58%, #c10801 100%)",
                border: "1px solid rgba(255, 200, 160, 0.32)",
                boxShadow: "0 8px 20px -8px rgba(232, 80, 2, 0.65)",
              }}
            >
              <img
                src="/flowdeck-mark.png"
                alt="FlowDeck"
                className="size-5 object-contain brightness-0 invert"
              />
            </Link>
          </div>

          {/* Center: Horizontal Navigation Tabs */}
          <nav
            aria-label={locale === "fa" ? "ناوبری اصلی" : "Main navigation"}
            className="hidden lg:flex items-center gap-1.5"
          >
            {topLinks.map((item) => (
              <Link
                key={item.href}
                href={item.href}
                prefetch={true}
                aria-current={item.active ? "page" : undefined}
                className={`relative px-4 py-1.5 text-[13px] font-medium transition-all duration-200 fd-control ${
                  item.active
                    ? "bg-white/[0.08] text-[var(--text-primary)] font-semibold shadow-[inset_0_1px_0_rgba(255,255,255,0.1)]"
                    : "text-[var(--text-muted)] hover:bg-white/[0.04] hover:text-[var(--text-primary)]"
                }`}
              >
                <span className="inline-flex items-center gap-1.5">
                  {item.label}
                  {item.dot && (
                    <span className="size-1.5 rounded-full bg-[#e85002]" />
                  )}
                </span>
                {item.active && (
                  <span
                    aria-hidden="true"
                    className="absolute inset-x-3 -bottom-[11px] h-[2px] rounded-full bg-[#e85002] shadow-[0_0_12px_rgba(232,80,2,0.85)]"
                  />
                )}
              </Link>
            ))}
          </nav>

          {/* End: Language + Bell + Avatar Pill + Logout */}
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => triggerRipple("lang", () => toggleLocale())}
              title={locale === "fa" ? "Switch to English" : "تغییر به فارسی"}
              aria-label="Toggle language"
              className="fd-control flex h-8.5 items-center gap-1.5 border border-[var(--border-hairline)] bg-[var(--bg-recessed)] px-2.5 text-[11px] font-bold text-[var(--text-secondary)] hover:border-[var(--border-strong)] hover:text-[var(--text-primary)] transition-all duration-200 cursor-pointer"
            >
              <Languages size={13} />
              <span>{locale === "fa" ? "EN" : "FA"}</span>
            </button>

            <Link
              href="/chat"
              title={locale === "fa" ? "اعلان‌ها و پیام‌ها" : "Notifications"}
              aria-label="Notifications"
              className="relative flex size-8.5 items-center justify-center rounded-full border border-[var(--border-hairline)] bg-[var(--bg-recessed)] text-[var(--text-secondary)] hover:border-[var(--border-strong)] hover:text-[var(--text-primary)] transition-colors"
            >
              <Bell size={15} />
              {chatUnreadCount > 0 && (
                <span className="absolute -end-0.5 -top-0.5 flex size-4 items-center justify-center rounded-full bg-[#e85002] text-[9px] font-bold text-white shadow-[0_0_10px_rgba(232,80,2,0.75)]">
                  {chatUnreadCount > 9 ? "9+" : chatUnreadCount}
                </span>
              )}
            </Link>

            <Link
              href="/settings"
              className="flex items-center gap-1.5 rounded-full border border-[var(--border-hairline)] bg-[var(--bg-recessed)] py-0.5 ps-0.5 pe-2.5 hover:border-[var(--border-strong)] transition-colors"
            >
              <span className="flex size-7 shrink-0 items-center justify-center rounded-full border border-[#e85002]/40 bg-gradient-to-br from-[#e85002] to-[#c10801] text-white text-[11px] font-bold overflow-hidden">
                {profile.avatar && profile.avatar.startsWith("http") ? (
                  <img src={profile.avatar} alt={profile.name} className="size-full object-cover" />
                ) : (
                  initials || "FD"
                )}
              </span>
              <span className="hidden xl:inline max-w-[120px] truncate text-[12px] font-semibold text-[var(--text-primary)]">
                {profile.name}
              </span>
              <ChevronDown size={13} className="text-[var(--text-muted)]" />
            </Link>

            <button
              type="button"
              onClick={async () => {
                await logout();
                window.location.href = "/login";
              }}
              title={t.nav.logout}
              aria-label={t.nav.logout}
              className="hidden sm:flex size-8.5 items-center justify-center rounded-full border border-[var(--border-hairline)] bg-[var(--bg-recessed)] text-[var(--text-muted)] hover:border-rose-500/40 hover:text-rose-400 transition-colors cursor-pointer"
            >
              <LogOut size={14} />
            </button>
          </div>
        </div>

        {/* Project Sub-Nav Strip (only when inside /projects/[key]/*) */}
        {currentKey && (
          <div className="border-t border-[var(--border-hairline)] bg-[#080808]/95 px-3.5 sm:px-5 lg:px-6 overflow-x-auto">
            <div className="flex items-center gap-1.5 py-2 min-w-max">
              <span className="fd-chip me-2 border border-[var(--accent-pop-border)] bg-[var(--accent-pop-soft)] px-2.5 py-0.5 text-[11px] font-mono font-bold text-[#f16001]">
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
                    prefetch={true}
                    className={`fd-control inline-flex items-center gap-1.5 px-3 py-1.5 text-[12px] font-medium transition-all duration-200 whitespace-nowrap ${
                      active
                        ? "bg-[#e85002] text-white font-semibold shadow-[0_6px_16px_-6px_rgba(232,80,2,0.7)]"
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
          className={`fixed inset-0 bg-black/80 backdrop-blur-xs transition-opacity duration-300 ease-[cubic-bezier(0.22,1,0.36,1)] motion-reduce:transition-none ${
            mobileOpen ? "opacity-100" : "opacity-0"
          }`}
          onClick={() => setMobileOpen(false)}
        />
        <aside
          dir={dir}
          className={`fixed inset-y-0 start-0 z-10 flex h-full w-[268px] flex-col border-e border-[var(--border-hairline)] bg-[#0d0d0d] p-4 shadow-2xl transition-transform duration-300 ease-[cubic-bezier(0.22,1,0.36,1)] motion-reduce:transition-none overflow-y-auto ${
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
              <span
                className="fd-chip flex size-8 items-center justify-center"
                style={{
                  background: "linear-gradient(135deg, #f16001 0%, #e85002 58%, #c10801 100%)",
                }}
              >
                <img
                  src="/flowdeck-mark.png"
                  alt="FlowDeck"
                  className="size-4.5 object-contain brightness-0 invert"
                />
              </span>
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
                className={`fd-control flex items-center justify-between px-3.5 py-2.5 text-[13px] font-medium transition-colors ${
                  item.active
                    ? "bg-[#e85002] text-white font-semibold"
                    : "text-[var(--text-secondary)] hover:bg-white/[0.05] hover:text-[var(--text-primary)]"
                }`}
              >
                <span>{item.label}</span>
                {item.dot && <span className="size-2 rounded-full bg-white" />}
              </Link>
            ))}
          </nav>

          <div className="mt-auto border-t border-[var(--border-hairline)] pt-3 space-y-1">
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
