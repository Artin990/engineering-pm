/* eslint-disable @next/next/no-img-element */
"use client";

import { useState, useEffect } from "react";
import Link from "next/link";
import { usePathname, useParams } from "next/navigation";
import {
  Home,
  LayoutGrid,
  Users,
  MessageSquare,
  BookOpen,
  Settings,
  LogOut,
  CheckSquare,
  Layers,
  Map,
  Target,
  Activity,
  BarChart3,
  Menu,
  X,
  Moon,
  Sun,
  Languages,
} from "lucide-react";
import { useTheme } from "next-themes";
import { GithubIcon } from "@/components/ui/github-icon";
import { useUserRole } from "@/lib/role-context";
import { useI18n } from "@/lib/i18n/context";

/**
 * Slim warm-obsidian icon rail sidebar matching the FlowDeck dashboard reference.
 * Desktop: fixed 74px icon rail with Sunset Orange active squircle tile.
 * Mobile: compact header bar + smooth ease-in/out slide drawer.
 */
export function Sidebar() {
  const pathname = usePathname();
  const params = useParams<{ key?: string }>();
  const currentKey = (params?.key || "").toUpperCase();

  const { profile, logout, isAdmin } = useUserRole();
  const { t, locale, dir, toggleLocale } = useI18n();
  const { resolvedTheme, setTheme } = useTheme();

  const [mounted, setMounted] = useState(false);
  const [mobileOpen, setMobileOpen] = useState(false);
  const [chatUnreadCount, setChatUnreadCount] = useState<number>(0);

  useEffect(() => {
    setMounted(true);
  }, []);

  // Track unread chat messages (throttled + visibility-aware)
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

  const mainNav = [
    {
      href: "/projects",
      label: locale === "fa" ? "داشبورد پروژه‌ها" : "Projects",
      icon: Home,
      active: pathname === "/projects",
    },
    ...(isAdmin
      ? [
          {
            href: "/members",
            label: t.nav.members,
            icon: Users,
            active: pathname === "/members",
          },
        ]
      : []),
    {
      href: "/chat",
      label: t.nav.chat,
      icon: MessageSquare,
      active: pathname === "/chat",
      hasDot: chatUnreadCount > 0,
    },
    {
      href: "/docs",
      label: locale === "fa" ? "مستندات API" : "API Docs",
      icon: BookOpen,
      active: pathname === "/docs",
    },
  ];

  const projectNav = currentKey
    ? [
        {
          href: `/projects/${currentKey}`,
          label: locale === "fa" ? "نمای کلی" : "Overview",
          icon: LayoutGrid,
          exact: true,
        },
        {
          href: `/projects/${currentKey}/issues`,
          label: t.nav.tasks,
          icon: CheckSquare,
        },
        {
          href: `/projects/${currentKey}/cycles`,
          label: locale === "fa" ? "سایکل‌ها" : "Cycles",
          icon: Layers,
        },
        {
          href: `/projects/${currentKey}/roadmap`,
          label: locale === "fa" ? "رودمپ" : "Roadmap",
          icon: Map,
        },
        {
          href: `/projects/${currentKey}/milestones`,
          label: locale === "fa" ? "مایلستون‌ها" : "Milestones",
          icon: Target,
        },
        {
          href: `/projects/${currentKey}/github`,
          label: "GitHub",
          icon: GithubIcon,
        },
        {
          href: `/projects/${currentKey}/members`,
          label: t.nav.members,
          icon: Users,
        },
        {
          href: `/projects/${currentKey}/activity`,
          label: locale === "fa" ? "فعالیت" : "Activity",
          icon: Activity,
        },
        {
          href: `/projects/${currentKey}/analytics`,
          label: t.nav.analytics,
          icon: BarChart3,
        },
        {
          href: `/projects/${currentKey}/settings`,
          label: t.nav.settings,
          icon: Settings,
        },
      ]
    : [];

  return (
    <>
      {/* Mobile Compact Header */}
      <header className="lg:hidden sticky top-0 z-30 flex items-center justify-between border-b border-[var(--border-hairline)] bg-[var(--bg-rail)]/95 px-4 py-2.5 backdrop-blur-md">
        <div className="flex items-center gap-2.5">
          <button
            type="button"
            onClick={() => setMobileOpen(true)}
            aria-label={locale === "fa" ? "باز کردن منو" : "Open menu"}
            className="fd-control flex size-9 items-center justify-center border border-[var(--border-hairline)] bg-[var(--bg-recessed)] text-[var(--text-primary)] cursor-pointer"
          >
            <Menu size={18} />
          </button>
          <Link href="/projects" className="flex items-center gap-2">
            <img
              src="/flowdeck-mark.png"
              alt="FlowDeck"
              className="size-7 object-contain dark:invert-0 invert"
            />
            <span className="text-[14px] font-bold text-[var(--text-primary)]">
              FlowDeck
            </span>
          </Link>
        </div>

        <div className="flex items-center gap-1.5">
          <button
            type="button"
            onClick={toggleLocale}
            aria-label="Toggle language"
            className="fd-control flex size-8 items-center justify-center border border-[var(--border-hairline)] bg-[var(--bg-recessed)] text-[11px] font-bold text-[var(--text-secondary)] cursor-pointer"
          >
            {locale === "fa" ? "EN" : "فا"}
          </button>
          <button
            type="button"
            onClick={() => setTheme(isDark ? "light" : "dark")}
            aria-label="Toggle theme"
            className="fd-control flex size-8 items-center justify-center border border-[var(--border-hairline)] bg-[var(--bg-recessed)] text-[var(--text-secondary)] cursor-pointer"
          >
            {isDark ? <Sun size={14} /> : <Moon size={14} />}
          </button>
          <Link
            href="/settings"
            className="flex size-8 items-center justify-center rounded-full bg-gradient-to-br from-[#ff8842] to-[#e0520d] text-white text-[11px] font-bold overflow-hidden"
          >
            {profile.avatar && profile.avatar.startsWith("http") ? (
              <img src={profile.avatar} alt={profile.name} className="size-full object-cover" />
            ) : (
              profile.name?.charAt(0) || "ک"
            )}
          </Link>
        </div>
      </header>

      {/* Mobile Animated Drawer */}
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
          className={`fixed inset-y-0 start-0 z-10 flex h-full w-[268px] flex-col border-e border-[var(--border-hairline)] bg-[var(--bg-rail)] p-4 shadow-2xl transition-transform duration-300 ease-[cubic-bezier(0.22,1,0.36,1)] motion-reduce:transition-none overflow-y-auto ${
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
              <div className="fd-control flex size-9 items-center justify-center bg-[var(--bg-recessed)] border border-[var(--border-hairline)] p-1.5">
                <img
                  src="/flowdeck-mark.png"
                  alt="FlowDeck"
                  className="size-full object-contain dark:invert-0 invert"
                />
              </div>
              <span className="text-[15px] font-bold text-[var(--text-primary)]">
                FlowDeck
              </span>
            </Link>
            <button
              type="button"
              onClick={() => setMobileOpen(false)}
              aria-label="Close menu"
              className="fd-control flex size-8 items-center justify-center text-[var(--text-muted)] hover:bg-white/[0.06] hover:text-[var(--text-primary)]"
            >
              <X size={18} />
            </button>
          </div>

          <nav className="flex-1 space-y-1.5" aria-label="Mobile navigation">
            {mainNav.map((item) => {
              const Icon = item.icon;
              return (
                <Link
                  key={item.href}
                  href={item.href}
                  onClick={() => setMobileOpen(false)}
                  className={`flex items-center justify-between px-3 py-2.5 text-[13px] font-medium transition-all ${
                    item.active
                      ? "fd-rail-active"
                      : "fd-control text-[var(--text-secondary)] hover:bg-white/[0.05] hover:text-[var(--text-primary)]"
                  }`}
                >
                  <span className="flex items-center gap-2.5">
                    <Icon size={17} />
                    <span>{item.label}</span>
                  </span>
                  {item.hasDot && (
                    <span className="size-2 rounded-full bg-[#ff6a1a]" />
                  )}
                </Link>
              );
            })}

            {projectNav.length > 0 && (
              <div className="pt-4 mt-4 border-t border-[var(--border-hairline)] space-y-1">
                <div className="px-3 pb-1 text-[11px] font-semibold text-[var(--text-muted)]">
                  {locale === "fa" ? `پروژه (${currentKey})` : `Project (${currentKey})`}
                </div>
                {projectNav.map((item) => {
                  const Icon = item.icon;
                  const active = item.exact
                    ? pathname === item.href
                    : pathname === item.href || pathname.startsWith(item.href + "/");
                  return (
                    <Link
                      key={item.href}
                      href={item.href}
                      onClick={() => setMobileOpen(false)}
                      className={`flex items-center gap-2.5 px-3 py-2 text-[13px] font-medium transition-all ${
                        active
                          ? "fd-rail-active"
                          : "fd-control text-[var(--text-secondary)] hover:bg-white/[0.05] hover:text-[var(--text-primary)]"
                      }`}
                    >
                      <Icon size={16} />
                      <span>{item.label}</span>
                    </Link>
                  );
                })}
              </div>
            )}
          </nav>

          <div className="mt-auto border-t border-[var(--border-hairline)] pt-3 space-y-1">
            <Link
              href="/settings"
              onClick={() => setMobileOpen(false)}
              className="fd-control flex items-center gap-2.5 px-3 py-2 text-[13px] text-[var(--text-secondary)] hover:bg-white/[0.05] hover:text-[var(--text-primary)]"
            >
              <Settings size={16} />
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
              <LogOut size={16} />
              <span>{t.nav.logout}</span>
            </button>
          </div>
        </aside>
      </div>

      {/* Desktop Slim Icon Rail (Exact reference geometry: 74px, glowing orange active squircle) */}
      <aside className="hidden lg:flex lg:h-full w-[74px] shrink-0 flex-col items-center border-e border-[var(--border-hairline)] bg-[var(--bg-rail)] py-5 justify-between z-30">
        {/* Top: FlowDeck Brand Logo Mark + Nav Icons */}
        <div className="flex flex-col items-center gap-6 w-full px-2.5">
          <Link
            href="/projects"
            title={`FlowDeck — ${t.common.tagline}`}
            aria-label="FlowDeck Home"
            className="fd-control flex size-11 items-center justify-center bg-gradient-to-br from-[#1f2922] to-[#111512] border border-emerald-500/20 p-2 shadow-inner hover:scale-105 transition-transform"
          >
            <img
              src="/flowdeck-mark.png"
              alt="FlowDeck"
              className="size-full object-contain dark:invert-0 invert"
            />
          </Link>

          <nav
            aria-label={locale === "fa" ? "ناوبری اصلی" : "Main navigation"}
            className="flex flex-col items-center gap-2 w-full"
          >
            {mainNav.map((item) => {
              const Icon = item.icon;
              return (
                <Link
                  key={item.href}
                  href={item.href}
                  title={item.label}
                  aria-label={item.label}
                  aria-current={item.active ? "page" : undefined}
                  className={`relative flex size-11 items-center justify-center transition-all duration-200 ${
                    item.active
                      ? "fd-rail-active"
                      : "fd-control text-[var(--text-muted)] hover:bg-white/[0.06] hover:text-[var(--text-primary)]"
                  }`}
                >
                  <Icon size={18} strokeWidth={item.active ? 2.2 : 1.8} />
                  {item.hasDot && (
                    <span className="absolute end-2 top-2 size-2 rounded-full bg-[#ff6a1a] ring-2 ring-[var(--bg-rail)]" />
                  )}
                </Link>
              );
            })}

            {projectNav.length > 0 && (
              <div className="mt-2 pt-3 border-t border-[var(--border-hairline)] flex flex-col items-center gap-1.5 w-full max-h-[42vh] overflow-y-auto">
                {projectNav.map((item) => {
                  const Icon = item.icon;
                  const active = item.exact
                    ? pathname === item.href
                    : pathname === item.href || pathname.startsWith(item.href + "/");
                  return (
                    <Link
                      key={item.href}
                      href={item.href}
                      title={item.label}
                      aria-label={item.label}
                      className={`flex size-9 shrink-0 items-center justify-center transition-all ${
                        active
                          ? "fd-rail-active"
                          : "fd-control text-[var(--text-muted)] hover:bg-white/[0.06] hover:text-[var(--text-primary)]"
                      }`}
                    >
                      <Icon size={16} strokeWidth={active ? 2.2 : 1.8} />
                    </Link>
                  );
                })}
              </div>
            )}
          </nav>
        </div>

        {/* Bottom pinned utility icons: Language, Theme, Settings, Sign Out */}
        <div className="flex flex-col items-center gap-1.5 w-full px-2.5 pt-3 border-t border-[var(--border-hairline)]">
          <button
            type="button"
            onClick={toggleLocale}
            title={locale === "fa" ? "English" : "فارسی"}
            aria-label="Toggle language"
            className="fd-control flex size-9 items-center justify-center text-[var(--text-muted)] hover:bg-white/[0.06] hover:text-[var(--text-primary)] transition-colors cursor-pointer"
          >
            <Languages size={16} />
          </button>
          <button
            type="button"
            onClick={() => setTheme(isDark ? "light" : "dark")}
            title={isDark ? "حالت روشن" : "حالت تیره"}
            aria-label="Toggle theme"
            className="fd-control flex size-9 items-center justify-center text-[var(--text-muted)] hover:bg-white/[0.06] hover:text-[var(--text-primary)] transition-colors cursor-pointer"
          >
            {isDark ? <Sun size={16} /> : <Moon size={16} />}
          </button>
          <Link
            href="/settings"
            title={t.nav.settings}
            aria-label={t.nav.settings}
            className={`flex size-9 items-center justify-center transition-colors ${
              pathname === "/settings"
                ? "fd-rail-active"
                : "fd-control text-[var(--text-muted)] hover:bg-white/[0.06] hover:text-[var(--text-primary)]"
            }`}
          >
            <Settings size={16} />
          </Link>
          <button
            type="button"
            onClick={async () => {
              await logout();
              window.location.href = "/login";
            }}
            title={t.nav.logout}
            aria-label={t.nav.logout}
            className="fd-control flex size-9 items-center justify-center text-[var(--text-muted)] hover:bg-white/[0.06] hover:text-rose-400 transition-colors cursor-pointer"
          >
            <LogOut size={16} />
          </button>
        </div>
      </aside>
    </>
  );
}
