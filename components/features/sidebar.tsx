/* eslint-disable @next/next/no-img-element */
"use client";

import { useState, useEffect } from "react";
import Link from "next/link";
import Image from "next/image";
import { usePathname, useParams } from "next/navigation";
import {
  FolderKanban,
  CheckSquare,
  Layers,
  Map,
  Activity,
  BarChart3,
  Settings,
  Layers3,
  Target,
  PanelRightClose,
  PanelRightOpen,
  Shield,
  User,
  Users,
  MessageSquare,
  Menu,
  X,
} from "lucide-react";
import { GithubIcon } from "@/components/ui/github-icon";
import { ThemeToggle } from "@/components/theme-toggle";
import { LanguageToggle } from "@/components/language-toggle";
import { useUserRole } from "@/lib/role-context";
import { useI18n } from "@/lib/i18n/context";
import { getProjectByKey } from "@/components/features/__fixtures__/mock-data";

/**
 * Sidebar اصلی اپلیکیشن FlowDeck — واکنش‌گرا و دوزبانه (FA/EN).
 */
export function Sidebar() {
  const pathname = usePathname();
  const params = useParams<{ key?: string }>();
  const currentKey = (params?.key || "PM").toUpperCase();
  const [currentProject, setCurrentProject] = useState<ReturnType<typeof getProjectByKey>>(undefined);

  useEffect(() => {
    setCurrentProject(getProjectByKey(currentKey));
  }, [currentKey]);

  const { profile, logout, isAdmin, isLoading } = useUserRole();
  const { t, locale, dir } = useI18n();
  const [collapsed, setCollapsed] = useState(false);
  const [mobileOpen, setMobileOpen] = useState(false);
  const [chatUnreadCount, setChatUnreadCount] = useState<number>(0);
  const [chatTotalCount, setChatTotalCount] = useState<number>(0);

  // Sync and track Chat unread message count
  useEffect(() => {
    let cancelled = false;
    let latestTotal = 0;

    const updateChatCounts = async () => {
      try {
        const res = await fetch("/api/v1/chat");
        if (res.ok && !cancelled) {
          const json = await res.json();
          const total = typeof json.totalCount === "number" ? json.totalCount : (Array.isArray(json.messages) ? json.messages.length : 0);
          latestTotal = total;
          setChatTotalCount(total);

          if (pathname === "/chat") {
            setChatUnreadCount(0);
            localStorage.setItem("flowdeck_chat_last_read_count", String(total));
          } else {
            const lastRead = Number(localStorage.getItem("flowdeck_chat_last_read_count") || "0");
            const unread = Math.max(0, total - lastRead);
            setChatUnreadCount(unread);
          }
        }
      } catch {
        // ignore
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

    const onChatRead = () => {
      setChatUnreadCount(0);
      if (latestTotal > 0) {
        localStorage.setItem("flowdeck_chat_last_read_count", String(latestTotal));
      }
    };
    window.addEventListener("flowdeck_chat_read", onChatRead);

    return () => {
      cancelled = true;
      clearInterval(interval);
      window.removeEventListener("flowdeck_chat_read", onChatRead);
    };
  }, [pathname]);

  useEffect(() => {
    const saved = localStorage.getItem("sidebar_collapsed");
    if (saved !== null) {
      setCollapsed(saved === "true");
    }
  }, []);

  // Close mobile drawer on route changes
  useEffect(() => {
    setMobileOpen(false);
  }, [pathname]);

  const toggleCollapsed = () => {
    const next = !collapsed;
    setCollapsed(next);
    localStorage.setItem("sidebar_collapsed", String(next));
  };

  const chatBadgeText =
    chatUnreadCount > 0
      ? `${chatUnreadCount} ${locale === "fa" ? "جدید" : "New"}`
      : chatTotalCount > 0
      ? `${chatTotalCount} ${locale === "fa" ? "پیام" : "msgs"}`
      : locale === "fa" ? "زنده" : "Live";

  const navLinks = [
    { href: "/projects", label: t.nav.projects, icon: FolderKanban, exact: true },
    ...(isAdmin ? [{ href: "/members", label: t.nav.members, icon: Users, exact: true }] : []),
    {
      href: "/chat",
      label: t.nav.chat,
      icon: MessageSquare,
      badge: chatBadgeText,
      hasUnread: chatUnreadCount > 0,
      exact: true,
    },
  ];

  const projectLinks = params?.key
    ? [
        { href: `/projects/${currentKey}`, label: locale === "fa" ? "نمای کلی" : "Overview", icon: Layers3, exact: true },
        { href: `/projects/${currentKey}/issues`, label: t.nav.tasks, icon: CheckSquare },
        { href: `/projects/${currentKey}/cycles`, label: locale === "fa" ? "سایکل‌ها" : "Cycles", icon: Layers },
        { href: `/projects/${currentKey}/roadmap`, label: locale === "fa" ? "رودمپ" : "Roadmap", icon: Map },
        { href: `/projects/${currentKey}/milestones`, label: locale === "fa" ? "مایلستون‌ها" : "Milestones", icon: Target },
        { href: `/projects/${currentKey}/github`, label: "GitHub", icon: GithubIcon },
        { href: `/projects/${currentKey}/members`, label: t.nav.members, icon: Users },
        { href: `/projects/${currentKey}/activity`, label: locale === "fa" ? "فعالیت" : "Activity", icon: Activity },
        { href: `/projects/${currentKey}/analytics`, label: t.nav.analytics, icon: BarChart3 },
        { href: `/projects/${currentKey}/settings`, label: t.nav.settings, icon: Settings },
      ]
    : [];

  const renderNavContent = (isMobile = false) => (
    <>
      {/* App Header */}
      <div className={`mb-[16px] flex items-center ${!isMobile && collapsed ? "flex-col gap-2" : "justify-between"}`}>
        <Link
          href="/projects"
          className="flex items-center gap-[10px] text-[15px] font-bold text-[var(--text-primary)] transition-opacity hover:opacity-85"
          title={`FlowDeck — ${t.common.tagline}`}
          onClick={() => isMobile && setMobileOpen(false)}
        >
          {!isMobile && collapsed ? (
            <div className="relative size-9 shrink-0 overflow-hidden rounded-[8px] bg-transparent p-1 shadow-xs border border-[var(--border)]">
              <Image
                src="/Flow-Deck-Logo.png"
                alt="FlowDeck"
                fill
                sizes="36px"
                className="object-contain object-left logo-light dark:hidden"
              />
              <Image
                src="/Flow-Deck-Logo-for-dark-mode.png"
                alt="FlowDeck"
                fill
                sizes="36px"
                className="object-contain object-left logo-dark hidden dark:block"
              />
            </div>
          ) : (
            <div className="flex items-center gap-2">
              <div className="relative h-8 w-32 shrink-0">
                <Image
                  src="/Flow-Deck-Logo.png"
                  alt="FlowDeck Logo"
                  fill
                  sizes="130px"
                  className="object-contain object-right logo-light dark:hidden"
                  priority
                />
                <Image
                  src="/Flow-Deck-Logo-for-dark-mode.png"
                  alt="FlowDeck Logo"
                  fill
                  sizes="130px"
                  className="object-contain object-right logo-dark hidden dark:block"
                  priority
                />
              </div>
            </div>
          )}
        </Link>
        <div className="flex items-center gap-1">
          {!isMobile && (
            <button
              onClick={toggleCollapsed}
              type="button"
              className="flex size-8 items-center justify-center rounded-[8px] text-[var(--text-muted)] hover:bg-[var(--surface-raised)] hover:text-[var(--text-primary)] transition-colors"
              title={collapsed ? (locale === "fa" ? "باز کردن سایدبار" : "Expand sidebar") : (locale === "fa" ? "بستن سایدبار" : "Collapse sidebar")}
            >
              {collapsed ? <PanelRightOpen size={16} /> : <PanelRightClose size={16} />}
            </button>
          )}
          {isMobile && (
            <button
              onClick={() => setMobileOpen(false)}
              type="button"
              className="flex size-8 items-center justify-center rounded-[8px] text-[var(--text-muted)] hover:bg-[var(--surface-raised)] transition-colors"
            >
              <X size={18} />
            </button>
          )}
          {(isMobile || !collapsed) && (
            <>
              <LanguageToggle />
              <ThemeToggle />
            </>
          )}
        </div>
      </div>

      {/* Role Pill */}
      {isMobile || !collapsed ? (
        <div className="mb-[12px] rounded-[8px] border border-[var(--border)] bg-[var(--surface-raised)] p-2">
          <div className="flex items-center justify-between text-[11px] text-[var(--text-muted)] mb-1.5">
            <span className="flex items-center gap-1">
              {isAdmin ? <Shield size={12} className="text-amber-500" /> : <User size={12} className="text-blue-500" />}
              {locale === "fa" ? "سطح دسترسی" : "Access Level"}
            </span>
            <span
              className={`text-[10px] px-2 py-0.5 rounded-full font-medium ${
                isAdmin
                  ? "bg-amber-500/10 text-amber-500 border border-amber-500/20"
                  : "bg-blue-500/10 text-blue-500 border border-blue-500/20"
              }`}
            >
              {isAdmin ? (locale === "fa" ? "مدیرعامل" : "Super Admin") : (locale === "fa" ? "عضو عادی" : "Member")}
            </span>
          </div>
          <div className="flex items-center justify-between">
            <span className="text-[12px] font-bold text-[var(--text-primary)]">
              {profile.roleTitle}
            </span>
          </div>
        </div>
      ) : (
        <div className="mb-[12px] flex justify-center">
          <div
            className={`flex size-8 items-center justify-center rounded-[8px] ${
              isAdmin
                ? "bg-amber-500/10 text-amber-500 border border-amber-500/20"
                : "bg-blue-500/10 text-blue-500 border border-blue-500/20"
            }`}
            title={`سطح دسترسی: ${isAdmin ? "مدیر کل" : "عضو عادی"}`}
          >
            {isAdmin ? <Shield size={14} /> : <User size={14} />}
          </div>
        </div>
      )}

      {/* Project Active Pill */}
      {params?.key && (
        isMobile || !collapsed ? (
          <div className="mb-[16px] rounded-[10px] border border-[var(--border)] bg-[var(--surface-raised)] p-[10px]">
            <div className="flex items-center justify-between text-[11px] text-[var(--text-muted)] mb-[4px]">
              <span>پروژه فعال</span>
              <span className="font-mono text-[10px] uppercase bg-[var(--surface)] px-1.5 py-0.5 rounded border border-[var(--border)]">
                {currentKey}
              </span>
            </div>
            <Link
              href={`/projects/${currentKey}`}
              onClick={() => isMobile && setMobileOpen(false)}
              className="flex items-center justify-between rounded-[6px] text-[13px] font-semibold text-[var(--text-primary)] hover:text-[var(--primary)] transition-colors"
            >
              <span className="truncate">{currentProject?.name || `پروژه ${currentKey}`}</span>
              <span className="text-[11px] text-[var(--text-muted)]">
                {Math.round((currentProject?.progress || 0) * 100)}%
              </span>
            </Link>
          </div>
        ) : (
          <div className="mb-[16px] flex justify-center">
            <Link
              href={`/projects/${currentKey}`}
              title={`پروژه: ${currentKey}`}
              className="flex size-9 items-center justify-center rounded-[8px] bg-[var(--surface-raised)] font-mono text-[11px] font-bold text-[var(--primary)] hover:bg-[var(--primary)] hover:text-white transition-colors"
            >
              {currentKey.slice(0, 2)}
            </Link>
          </div>
        )
      )}

      {/* Navigation Links */}
      <nav aria-label="ناوبری اصلی" className="flex-1 space-y-[4px] overflow-y-auto pr-[2px]">
        {(isMobile || !collapsed) && (
          <div className="text-[11px] font-semibold text-[var(--text-muted)] px-[12px] py-[4px]">
            بخش‌های اصلی
          </div>
        )}

        {navLinks.map((item) => {
          const active = pathname === item.href;
          const Icon = item.icon;
          return (
            <Link
              key={item.href}
              href={item.href}
              aria-current={active ? "page" : undefined}
              title={!isMobile && collapsed ? `${item.label}${item.badge ? ` (${item.badge})` : ""}` : undefined}
              onClick={() => isMobile && setMobileOpen(false)}
              className={`flex items-center ${!isMobile && collapsed ? "justify-center relative" : "justify-between"} rounded-[10px] px-[12px] py-[8px] text-[13px] font-medium transition-colors ${
                active
                  ? "bg-[var(--primary)] text-white shadow-sm"
                  : "text-[var(--text-secondary)] hover:bg-[var(--surface-raised)]"
              }`}
            >
              <span className="flex items-center gap-[8px] relative">
                <Icon size={16} />
                {(isMobile || !collapsed) && item.label}
                {!isMobile && collapsed && item.hasUnread && (
                  <span className="absolute -top-1 -right-1 size-2 rounded-full bg-emerald-500 ring-2 ring-[var(--surface)] animate-pulse" />
                )}
              </span>
              {(isMobile || !collapsed) && item.badge && (
                <span
                  className={`rounded-full px-2 py-0.5 text-[10px] font-mono transition-colors ${
                    item.hasUnread
                      ? "bg-emerald-500 text-white font-bold animate-pulse shadow-xs"
                      : active
                      ? "bg-white/20 text-white"
                      : "bg-emerald-500/15 text-emerald-600 dark:text-emerald-400"
                  }`}
                >
                  {item.badge}
                </span>
              )}
            </Link>
          );
        })}

        {/* Current Project Sub-links */}
        {params?.key && projectLinks.length > 0 && (
          <div className="pt-[8px] pb-[4px]">
            {(isMobile || !collapsed) && (
              <div className="text-[11px] font-semibold text-[var(--text-muted)] px-[12px] py-[4px] flex items-center justify-between">
                <span>منوی پروژه ({currentKey})</span>
              </div>
            )}

            <div className="space-y-[2px] mt-1">
              {projectLinks.map((item) => {
                const active = item.exact
                  ? pathname === item.href
                  : pathname === item.href || pathname.startsWith(item.href + "/");
                const Icon = item.icon;
                return (
                  <Link
                    key={item.href}
                    href={item.href}
                    aria-current={active ? "page" : undefined}
                    title={!isMobile && collapsed ? item.label : undefined}
                    onClick={() => isMobile && setMobileOpen(false)}
                    className={`flex items-center ${!isMobile && collapsed ? "justify-center" : "gap-[8px]"} rounded-[8px] px-[12px] py-[7px] text-[13px] font-medium transition-colors ${
                      active
                        ? "bg-[var(--primary)] text-white shadow-sm"
                        : "text-[var(--text-secondary)] hover:bg-[var(--surface-raised)]"
                    }`}
                  >
                    <Icon size={16} />
                    {(isMobile || !collapsed) && <span>{item.label}</span>}
                  </Link>
                );
              })}
            </div>
          </div>
        )}
      </nav>

      {/* Footer User Info */}
      <footer className="border-t border-[var(--border)] pt-[12px] text-[12px] space-y-[8px]">
        {isMobile || !collapsed ? (
          <div className="flex items-center justify-between rounded-[8px] bg-[var(--surface-raised)] p-[8px]">
            <Link
              href="/settings"
              onClick={() => isMobile && setMobileOpen(false)}
              className="flex items-center gap-[8px] min-w-0 hover:opacity-85 transition-opacity flex-1"
              title="مشاهده و ویرایش مشخصات حساب کاربری"
            >
              <span className={`flex size-8 shrink-0 items-center justify-center rounded-full text-white text-[12px] font-bold overflow-hidden border border-[var(--border)] ${isAdmin ? "bg-[var(--primary)]" : "bg-blue-600"}`}>
                {profile.avatar && profile.avatar.startsWith("http") ? (
                  <img src={profile.avatar} alt={profile.name} className="size-full object-cover" />
                ) : (
                  profile.name?.charAt(0) || "ک"
                )}
              </span>
              <div className="flex flex-col min-w-0">
                {isLoading ? (
                  <>
                    <span className="h-3 w-20 rounded bg-[var(--border)] animate-pulse" />
                    <span className="h-2.5 w-14 rounded bg-[var(--border)]/70 animate-pulse mt-1" />
                  </>
                ) : (
                  <>
                    <span className="text-[12px] font-medium text-[var(--text-primary)] truncate">{profile.name}</span>
                    <span className="text-[10px] text-[var(--text-muted)] truncate">{profile.roleTitle}</span>
                  </>
                )}
              </div>
            </Link>
            <div className="flex items-center gap-1.5 shrink-0 ms-1">
              <Link
                href="/settings"
                onClick={() => isMobile && setMobileOpen(false)}
                title={locale === "fa" ? "تنظیمات پروفایل" : "Profile Settings"}
                className="p-1.5 rounded text-[var(--text-muted)] hover:text-[var(--primary)] hover:bg-[var(--surface)] transition-colors"
              >
                <Settings size={14} />
              </Link>
              <button
                type="button"
                onClick={async () => {
                  await logout();
                  window.location.href = "/login";
                }}
                className="text-[11px] text-[var(--primary)] hover:underline cursor-pointer"
              >
                {t.nav.logout}
              </button>
            </div>
          </div>
        ) : (
          <div className="flex justify-center">
            <Link
              href="/settings"
              className={`flex size-8 items-center justify-center rounded-full text-white text-[12px] font-bold overflow-hidden border border-[var(--border)] hover:ring-2 hover:ring-[var(--primary)] transition-all ${isAdmin ? "bg-[var(--primary)]" : "bg-blue-600"}`}
              title={`${t.nav.settings}: ${profile.name} (${profile.roleTitle})`}
            >
              {profile.avatar && profile.avatar.startsWith("http") ? (
                <img src={profile.avatar} alt={profile.name} className="size-full object-cover" />
              ) : (
                profile.name?.charAt(0) || "U"
              )}
            </Link>
          </div>
        )}
        {(isMobile || !collapsed) && (
          <div className="flex items-center justify-between text-[11px] text-[var(--text-muted)] px-[4px]">
            <span>{t.nav.version}</span>
            <span className="inline-flex items-center gap-1">
              <span className="size-1.5 rounded-full bg-emerald-500 animate-pulse" />
              {locale === "fa" ? "متصل به سوپابیس" : "Supabase Connected"}
            </span>
          </div>
        )}
      </footer>
    </>
  );

  return (
    <>
      {/* 1. Mobile Top Bar with Hamburger Button (lg:hidden) */}
      <header className="lg:hidden sticky top-0 z-30 flex items-center justify-between border-b border-[var(--border)] bg-[var(--surface)] px-4 py-2.5 shadow-xs">
        <div className="flex items-center gap-2.5">
          <button
            type="button"
            onClick={() => setMobileOpen(true)}
            className="flex size-9 items-center justify-center rounded-[8px] border border-[var(--border)] bg-[var(--surface-raised)] text-[var(--text-primary)] hover:bg-[var(--surface)] transition-colors"
            title={locale === "fa" ? "باز کردن منو" : "Open menu"}
          >
            <Menu size={20} />
          </button>
          <Link href="/projects" className="flex items-center gap-2">
            <div className="relative h-6 w-24">
              <Image
                src="/Flow-Deck-Logo.png"
                alt="FlowDeck"
                fill
                sizes="100px"
                className="object-contain object-right logo-light dark:hidden"
              />
              <Image
                src="/Flow-Deck-Logo-for-dark-mode.png"
                alt="FlowDeck"
                fill
                sizes="100px"
                className="object-contain object-right logo-dark hidden dark:block"
              />
            </div>
          </Link>
        </div>

        <div className="flex items-center gap-2">
          <LanguageToggle />
          <ThemeToggle />
          <Link
            href="/settings"
            className="flex size-8 items-center justify-center rounded-full bg-[var(--primary)] text-white text-[11px] font-bold"
          >
            {profile.name?.charAt(0) || "U"}
          </Link>
        </div>
      </header>

      {/* 2. Mobile Drawer */}
      {mobileOpen && (
        <div className="fixed inset-0 z-50 lg:hidden">
          {/* Backdrop overlay */}
          <div
            className="fixed inset-0 bg-black/60 backdrop-blur-xs transition-opacity duration-200"
            onClick={() => setMobileOpen(false)}
          />

          {/* Drawer Sidebar */}
          <aside
            className={`fixed inset-y-0 ${dir === "rtl" ? "right-0 border-l" : "left-0 border-r"} z-50 w-[285px] h-full flex flex-col border-[var(--border)] bg-[var(--surface)] p-[16px] text-start shadow-2xl animate-in ${dir === "rtl" ? "slide-in-from-right" : "slide-in-from-left"} duration-200 overflow-y-auto`}
            onClick={(e) => e.stopPropagation()}
            dir={dir}
          >
            {renderNavContent(true)}
          </aside>
        </div>
      )}

      {/* 3. Desktop Sidebar (hidden on mobile, flex on lg) */}
      <aside
        className={`hidden lg:flex sticky top-0 h-screen shrink-0 flex-col ${dir === "rtl" ? "border-l" : "border-r"} border-[var(--border)] bg-[var(--surface)] text-start z-30 transition-all duration-300 ease-in-out ${
          collapsed ? "w-[72px] p-[10px]" : "w-[260px] p-[16px]"
        }`}
      >
        {renderNavContent(false)}
      </aside>
    </>
  );
}
