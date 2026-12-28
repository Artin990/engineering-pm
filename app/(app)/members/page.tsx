"use client";

import Link from "next/link";
import { useState, useEffect, useMemo } from "react";
import {
  UserPlus,
  Shield,
  User,
  GraduationCap,
  Search,
  MoreHorizontal,
  Trash2,
  ExternalLink,
  Link as LinkIcon,
  Check,
  CheckCircle2,
  Building2,
  Edit2,
  Copy,
  Sparkles,
  Users,
  RefreshCw,
  Clock,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent } from "@/components/ui/card";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { GithubIcon } from "@/components/ui/github-icon";
import { useUserRole } from "@/lib/role-context";
import { useI18n } from "@/lib/i18n/context";
import { type Member } from "@/components/features/types";
import { faNumber, formatLocaleNumber, toPersianDigits } from "@/lib/format";
import { deleteUserAccountAction } from "@/app/actions/auth";
import {
  getOrganizationInfo,
  generateNewInviteCodeAction,
  getOrganizationMembersAction,
  removeOrgMemberAction,
  type OrgInfoResult,
} from "@/app/actions/organization";

const INITIAL_ORG_MEMBERS: Member[] = [];

export default function OrganizationMembersPage() {
  const { isAdmin, profile } = useUserRole();
  const { locale, dir } = useI18n();
  const isEn = locale === "en";
  const [members, setMembers] = useState<Member[]>(INITIAL_ORG_MEMBERS);
  const [search, setSearch] = useState("");
  const [roleFilter, setRoleFilter] = useState<string>("all");
  const [modalOpen, setModalOpen] = useState(false);
  const [editingMember, setEditingMember] = useState<Member | null>(null);
  const [orgInfo, setOrgInfo] = useState<OrgInfoResult | null>(null);
  const [remainingCodeSec, setRemainingCodeSec] = useState<number>(600);
  const [generatingCode, setGeneratingCode] = useState(false);

  // Form State
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [github, setGithub] = useState("");
  const [role, setRole] = useState<"admin" | "member" | "intern">("member");
  const [successMsg, setSuccessMsg] = useState("");

  // Invite Copy States
  const [copiedLink, setCopiedLink] = useState(false);
  const [copiedCode, setCopiedCode] = useState(false);

  const activeInviteCode = orgInfo?.inviteCode || "";
  const inviteLink =
    typeof window !== "undefined" && activeInviteCode
      ? `${window.location.origin}/register?code=${activeInviteCode}`
      : "";

  // Load from API & localStorage
  const fetchMembers = async () => {
    try {
      const saved = localStorage.getItem("flowdeck_org_members");
      if (saved) {
        const parsed = JSON.parse(saved);
        if (Array.isArray(parsed)) {
          setMembers(parsed);
        }
      }
    } catch {
      // ignore
    }

    // 1. Fetch organization details (Invite code, CEO info)
    try {
      const info = await getOrganizationInfo();
      if (info.ok) {
        setOrgInfo(info);
        if (typeof info.expiresInSeconds === "number") {
          setRemainingCodeSec(info.expiresInSeconds);
        }
      }
    } catch {
      // ignore
    }

    // 2. Fetch members of the organization (Via Direct Server Action & API Route fallback)
    try {
      let rawData: {
        id: string;
        displayName: string;
        email: string | null;
        avatarUrl?: string | null;
        githubLogin?: string | null;
        createdAt?: string | Date;
        role?: string;
      }[] = [];

      try {
        const actionRes = await getOrganizationMembersAction();
        if (actionRes.ok && Array.isArray(actionRes.data) && actionRes.data.length > 0) {
          rawData = actionRes.data as typeof rawData;
        }
      } catch {
        // fallback to api
      }

      if (rawData.length === 0) {
        const res = await fetch("/api/v1/members");
        if (res.ok) {
          const json = await res.json();
          if (Array.isArray(json.data) && json.data.length > 0) {
            rawData = json.data;
          }
        }
      }

      if (rawData.length > 0) {
        const apiMembers: Member[] = rawData.map((p) => {
          const isAdminEmail =
            p.email &&
            [
              "amiriartin185@gmil.com",
              "amiriartin185@gmail.com",
              "artinamiri185@gmail.com",
            ].includes(p.email.toLowerCase());
          return {
            id: p.id,
            displayName: p.displayName || p.email?.split("@")[0] || "کاربر جدید",
            email: p.email || "",
            avatarUrl: p.avatarUrl || null,
            githubLogin: p.githubLogin || null,
            role: isAdminEmail ? "admin" : (p.role as "admin" | "member" | "intern") || "member",
            status: "active",
            joinedAt: p.createdAt
              ? new Date(p.createdAt).toLocaleDateString("fa-IR")
              : "به‌تازگی",
          };
        });

        setMembers(apiMembers);
        try {
          localStorage.setItem("flowdeck_org_members", JSON.stringify(apiMembers));
        } catch {
          // ignore
        }
      }
    } catch {
      // ignore
    }
  };

  useEffect(() => {
    fetchMembers();
    const interval = setInterval(() => {
      if (typeof document !== "undefined" && document.visibilityState === "visible") {
        fetchMembers();
      }
    }, 30000);
    return () => clearInterval(interval);
  }, []);

  // 10-minute code rotation ticker (side effects kept outside state updater)
  useEffect(() => {
    const timer = setInterval(() => {
      setRemainingCodeSec((prev) => (prev <= 1 ? 0 : prev - 1));
    }, 1000);
    return () => clearInterval(timer);
  }, []);

  useEffect(() => {
    if (remainingCodeSec === 0) {
      fetchMembers();
      setRemainingCodeSec(600);
    }
  }, [remainingCodeSec]);

  const handleGenerateNewCode = async () => {
    setGeneratingCode(true);
    try {
      const res = await generateNewInviteCodeAction();
      if (res.ok && res.inviteCode) {
        setOrgInfo((prev) => (prev ? { ...prev, inviteCode: res.inviteCode } : null));
        setRemainingCodeSec(res.expiresInSeconds || 600);
      }
    } catch {
      // ignore
    } finally {
      setGeneratingCode(false);
    }
  };

  const saveMembers = (updated: Member[]) => {
    setMembers(updated);
    try {
      localStorage.setItem("flowdeck_org_members", JSON.stringify(updated));
    } catch {
      // ignore
    }
  };

  const handleCopyCode = async () => {
    try {
      await navigator.clipboard.writeText(activeInviteCode);
      setCopiedCode(true);
      setTimeout(() => setCopiedCode(false), 2000);
    } catch {
      // ignore clipboard denial
    }
  };

  const handleCopyInvite = async () => {
    try {
      await navigator.clipboard.writeText(inviteLink);
      setCopiedLink(true);
      setTimeout(() => setCopiedLink(false), 2000);
    } catch {
      // ignore clipboard denial
    }
  };

  const handleOpenAdd = () => {
    setEditingMember(null);
    setName("");
    setEmail("");
    setGithub("");
    setRole("member");
    setSuccessMsg("");
    setModalOpen(true);
  };

  const handleOpenEdit = (m: Member) => {
    setEditingMember(m);
    setName(m.displayName);
    setEmail(m.email || "");
    setGithub(m.githubLogin || "");
    setRole(m.role || "member");
    setSuccessMsg("");
    setModalOpen(true);
  };

  useEffect(() => {
    if (!modalOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") setModalOpen(false);
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [modalOpen]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim() || !email.trim()) {
      setSuccessMsg("نام و ایمیل سازمانی الزامی است.");
      return;
    }
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim())) {
      setSuccessMsg("فرمت ایمیل وارد شده معتبر نیست.");
      return;
    }

    const payload = {
      id: editingMember ? editingMember.id : undefined,
      displayName: name.trim(),
      email: email.trim(),
      githubLogin: github.trim() || null,
      role,
    };

    try {
      const res = await fetch("/api/v1/members", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });

      if (!res.ok) {
        const json = await res.json().catch(() => ({}));
        setSuccessMsg(json.error || "خطا در ذخیره اطلاعات عضو.");
        return;
      }

      if (editingMember) {
        const updated = members.map((m) =>
          m.id === editingMember.id
            ? {
                ...m,
                displayName: name.trim(),
                email: email.trim(),
                githubLogin: github.trim() || null,
                role,
              }
            : m
        );
        saveMembers(updated);
        setSuccessMsg(`مشخصات «${name}» با موفقیت ویرایش شد.`);
      } else {
        await fetchMembers();
        setSuccessMsg(`عضو «${name}» با موفقیت به دایرکتوری سازمان افزوده شد.`);
      }

      setTimeout(() => {
        setSuccessMsg("");
        setModalOpen(false);
      }, 1200);
    } catch {
      setSuccessMsg("خطای ارتباط با سرور.");
    }
  };

  const handleDelete = async (id: string) => {
    if (typeof window !== "undefined" && !window.confirm("آیا از حذف این عضو از سازمان اطمینان دارید؟")) {
      return;
    }
    const previous = members;
    const updated = members.filter((m) => m.id !== id);
    saveMembers(updated);

    try {
      const [orgRes, apiRes] = await Promise.all([
        removeOrgMemberAction(id),
        fetch(`/api/v1/members?id=${encodeURIComponent(id)}`, { method: "DELETE" }),
      ]);
      if (!orgRes.ok && !apiRes.ok) {
        saveMembers(previous);
        return;
      }
      await deleteUserAccountAction(id);
    } catch (err) {
      console.warn("[Members] user delete notice:", err);
      saveMembers(previous);
    }
  };

  const filteredMembers = useMemo(() => {
    return members.filter((m) => {
      const matchSearch =
        m.displayName.toLowerCase().includes(search.toLowerCase()) ||
        (m.email && m.email.toLowerCase().includes(search.toLowerCase())) ||
        (m.githubLogin && m.githubLogin.toLowerCase().includes(search.toLowerCase()));

      const matchRole = roleFilter === "all" || m.role === roleFilter;
      return matchSearch && matchRole;
    });
  }, [members, search, roleFilter]);

  const counts = useMemo(() => {
    return {
      admin: members.filter((m) => m.role === "admin").length,
      member: members.filter((m) => m.role === "member" || !m.role).length,
      intern: members.filter((m) => m.role === "intern").length,
    };
  }, [members]);

  const formatCountdown = (sec: number) => {
    const m = Math.floor(sec / 60);
    const s = sec % 60;
    const raw = `${String(m).padStart(2, "0")}:${String(s).padStart(2, "0")}`;
    return isEn ? raw : toPersianDigits(raw);
  };

  if (!isAdmin) {
    return (
      <section dir={dir} className="max-w-md mx-auto py-16 text-center space-y-4">
        <div className="size-14 rounded-2xl bg-amber-500/10 text-amber-400 flex items-center justify-center mx-auto border border-amber-500/20">
          <Shield className="size-7" />
        </div>
        <h1 className="text-xl font-bold text-[var(--text-primary)]">
          {isEn ? "Admin Access Only" : "دسترسی محدود به مدیرعامل"}
        </h1>
        <p className="text-[13px] text-[var(--text-muted)] leading-relaxed">
          {isEn
            ? "Viewing and managing organization members is restricted to workspace administrators."
            : "مشاهده و مدیریت اعضای کل سازمان صرفاً در اختیار مدیرعامل است. شما می‌توانید از منوی پروژه‌ها به تسک‌ها و اعضای پروژه خود دسترسی داشته باشید."}
        </p>
        <Button asChild className="mt-4">
          <Link href="/projects">{isEn ? "Back to Projects" : "بازگشت به پروژه‌ها"}</Link>
        </Button>
      </section>
    );
  }

  return (
    <div dir={dir} className="space-y-6 max-w-[1480px] mx-auto pb-12">
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <div className="flex items-center gap-2.5">
            <div className="w-9 h-9 rounded-xl bg-[var(--primary)]/10 flex items-center justify-center text-[var(--primary)] border border-[var(--primary)]/20">
              <Building2 className="w-5 h-5" />
            </div>
            <h1 className="text-2xl font-semibold tracking-tight text-[var(--text-primary)]">
              {isEn ? "Organization Members" : "اعضای کل سازمان و زیرمجموعه"}
            </h1>
          </div>
          <p className="text-sm text-[var(--text-muted)] mt-1">
            {isEn
              ? "Manage team members, 10-minute rotating invite codes, and workspace permissions"
              : "مدیریت متمرکز پرسنل، رهگیر کد زیرمجموعه‌گیری ۱۰ دقیقه‌ای و اعطای دسترسی به پروژه‌ها"}
          </p>
        </div>

        <div className="flex items-center gap-2">
          <Button onClick={handleOpenAdd} className="gap-1.5">
            <UserPlus className="w-4 h-4" />
            {isEn ? "Add Member" : "افزودن عضو دستی"}
          </Button>
        </div>
      </div>

      {/* CEO Rotating 10-Min Referral Code Banner */}
      <div className="fd-card border border-[var(--primary)]/25 p-5 sm:p-6">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-5">
          <div className="space-y-2 max-w-2xl">
            <div className="flex items-center gap-2 flex-wrap">
              <Badge className="bg-[#f5b841] text-[#0b0d12] text-xs px-2.5 py-0.5 font-bold flex items-center gap-1">
                <Sparkles className="size-3" />
                {isEn ? "Rotating Invite Code (10 min)" : "کد زیرمجموعه‌گیری رندوم (تغییر هر ۱۰ دقیقه)"}
              </Badge>
              <span className="text-xs text-[var(--text-muted)] font-mono flex items-center gap-1">
                <Clock className="size-3 text-[#f5b841]" />
                {isEn ? "Expires in:" : "اعتبار کد فعال:"}{" "}
                <span className="font-bold text-[#f5b841] font-mono">{formatCountdown(remainingCodeSec)}</span>
              </span>
            </div>
            <h2 className="text-lg font-semibold text-[var(--text-primary)]">
              {isEn ? "Organization Invite Code" : "کد رندوم ورود زیرمجموعه برای کارفرما"}
            </h2>
            <p className="text-xs sm:text-sm text-[var(--text-secondary)] leading-relaxed">
              {isEn
                ? "This security code rotates automatically every 10 minutes. Share the code or direct link so new team members join your workspace immediately."
                : "این کد امن هر ۱۰ دقیقه یکبار به صورت خودکار تغییر می‌کند. کد یا لینک زیر را در اختیار پرسنل قرار دهید تا با وارد کردن آن در فرم ثبت‌نام، بلافاصله به عنوان زیرمجموعه شما در این لیست ظاهر شوند."}
            </p>
          </div>

          <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-3 shrink-0">
            {/* Code Box */}
            <div className="fd-inner flex items-center justify-between gap-3 px-4 py-2.5">
              <div className="text-start">
                <span className="block text-[10px] text-[var(--text-muted)] uppercase tracking-wider font-semibold">
                  {isEn ? "Active Code" : "کد فعال"}
                </span>
                <span className="text-base sm:text-lg font-mono font-bold text-[var(--primary)] tracking-wider">
                  {activeInviteCode || (
                    <span className="text-xs text-[var(--text-muted)] font-normal animate-pulse">
                      {isEn ? "Loading code..." : "در حال دریافت کد..."}
                    </span>
                  )}
                </span>
              </div>
              <div className="flex items-center gap-1">
                <Button
                  size="sm"
                  variant="outline"
                  onClick={handleCopyCode}
                  disabled={!activeInviteCode}
                  className="h-8 gap-1 text-xs"
                  title={isEn ? "Copy code" : "کپی کد"}
                >
                  {copiedCode ? (
                    <Check className="size-3.5 text-emerald-400" />
                  ) : (
                    <Copy className="size-3.5" />
                  )}
                  {copiedCode ? (isEn ? "Copied" : "کپی شد") : isEn ? "Copy" : "کپی"}
                </Button>
                <Button
                  size="sm"
                  variant="ghost"
                  onClick={handleGenerateNewCode}
                  disabled={generatingCode}
                  className="h-8 w-8 p-0"
                  title={isEn ? "Generate new code" : "تولید کد جدید"}
                >
                  <RefreshCw className={`size-3.5 text-[var(--primary)] ${generatingCode ? "animate-spin" : ""}`} />
                </Button>
              </div>
            </div>

            {/* Link Button */}
            <Button
              onClick={handleCopyInvite}
              disabled={!activeInviteCode}
              className="gap-2 text-xs sm:text-sm h-11 px-4"
            >
              {copiedLink ? <Check className="size-4" /> : <LinkIcon className="size-4" />}
              {copiedLink
                ? isEn
                  ? "Link Copied!"
                  : "لینک کپی شد!"
                : isEn
                  ? "Copy Invite Link"
                  : "کپی لینک مستقیم دعوت"}
            </Button>
          </div>
        </div>
      </div>

      {/* Role Stat Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <Card>
          <CardContent className="p-4 flex items-center justify-between">
            <div className="space-y-1">
              <span className="text-xs font-medium text-[var(--text-muted)]">
                {isEn ? "Admins & Leads" : "مدیران و رهبران"}
              </span>
              <div className="text-2xl font-bold">{formatLocaleNumber(counts.admin, locale)}</div>
              <span className="text-[11px] text-[#f5b841] flex items-center gap-1">
                <Shield className="w-3 h-3" />
                {isEn ? "Full workspace permissions" : "اختیارات مدیریتی کل سازمان"}
              </span>
            </div>
            <div className="w-10 h-10 rounded-xl bg-[#f5b841]/10 flex items-center justify-center text-[#f5b841]">
              <Shield className="w-5 h-5" />
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardContent className="p-4 flex items-center justify-between">
            <div className="space-y-1">
              <span className="text-xs font-medium text-[var(--text-muted)]">
                {isEn ? "Engineers & Members" : "مهندسین و توسعه‌دهندگان"}
              </span>
              <div className="text-2xl font-bold">{formatLocaleNumber(counts.member, locale)}</div>
              <span className="text-[11px] text-[#9db0c7] flex items-center gap-1">
                <User className="w-3 h-3" />
                {isEn ? "Active engineering team" : "تیم فنی فعال"}
              </span>
            </div>
            <div className="w-10 h-10 rounded-xl bg-[#9db0c7]/10 flex items-center justify-center text-[#9db0c7]">
              <User className="w-5 h-5" />
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardContent className="p-4 flex items-center justify-between">
            <div className="space-y-1">
              <span className="text-xs font-medium text-[var(--text-muted)]">
                {isEn ? "Interns" : "کارآموزان (Interns)"}
              </span>
              <div className="text-2xl font-bold">{formatLocaleNumber(counts.intern, locale)}</div>
              <span className="text-[11px] text-emerald-400 flex items-center gap-1">
                <GraduationCap className="w-3 h-3" />
                {isEn ? "Mentorship & onboarding" : "آموزش و مانیتورینگ عملکرد"}
              </span>
            </div>
            <div className="w-10 h-10 rounded-xl bg-emerald-500/10 flex items-center justify-center text-emerald-400">
              <GraduationCap className="w-5 h-5" />
            </div>
          </CardContent>
        </Card>
      </div>

      {/* Filter and Search Bar */}
      <Card>
        <CardContent className="p-4 flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-2 flex-1 min-w-[280px]">
            <div className="relative flex-1 max-w-sm">
              <Search className="absolute end-3 top-1/2 -translate-y-1/2 w-4 h-4 text-[var(--text-muted)]" />
              <Input
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder={
                  isEn
                    ? "Search by name, email, or GitHub…"
                    : "جستجو بر اساس نام، ایمیل یا اکانت گیت‌هاب…"
                }
                className="pe-9"
              />
            </div>
            <Select value={roleFilter} onValueChange={setRoleFilter}>
              <SelectTrigger className="w-36 bg-[var(--bg-recessed)]">
                <SelectValue placeholder={isEn ? "Role" : "نقش"} />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">{isEn ? "All Roles" : "همه نقش‌ها"}</SelectItem>
                <SelectItem value="admin">{isEn ? "Admin" : "مدیر (Admin)"}</SelectItem>
                <SelectItem value="member">{isEn ? "Member" : "مهندس (Member)"}</SelectItem>
                <SelectItem value="intern">{isEn ? "Intern" : "کارآموز (Intern)"}</SelectItem>
              </SelectContent>
            </Select>
          </div>
          <span className="text-xs text-[var(--text-muted)]">
            {isEn
              ? `Showing ${filteredMembers.length} of ${members.length} members`
              : `مجموع: ${faNumber(filteredMembers.length)} از ${faNumber(members.length)} عضو سازمان`}
          </span>
        </CardContent>
      </Card>

      {/* Members Directory Table */}
      <div className="fd-card overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-start text-xs sm:text-sm">
            <thead>
              <tr className="border-b border-[var(--border)] bg-white/[0.02] text-[var(--text-muted)] font-medium">
                <th className="py-3.5 px-4 text-start">{isEn ? "Full Name" : "نام و نام خانوادگی"}</th>
                <th className="py-3.5 px-4 text-start">{isEn ? "Email" : "ایمیل سازمانی"}</th>
                <th className="py-3.5 px-4 text-start">{isEn ? "GitHub" : "حساب GitHub"}</th>
                <th className="py-3.5 px-4 text-start">{isEn ? "Role" : "سطح دسترسی و نقش"}</th>
                <th className="py-3.5 px-4 text-start">{isEn ? "Joined" : "تاریخ عضویت"}</th>
                {isAdmin && <th className="py-3.5 px-4 text-center">{isEn ? "Actions" : "عملیات مدیریت"}</th>}
              </tr>
            </thead>
            <tbody className="divide-y divide-border/60">
              {filteredMembers.length === 0 ? (
                <tr>
                  <td colSpan={6} className="py-12 text-center text-muted-foreground">
                    <Users className="size-10 mx-auto text-[var(--text-muted)] mb-2 opacity-50" />
                    <p className="font-semibold text-sm">عضوی با این مشخصات یافت نشد.</p>
                    <p className="text-xs text-[var(--text-muted)] mt-1">
                      کد زیرمجموعه‌گیری <code className="font-mono font-bold text-[var(--primary)]">{activeInviteCode}</code> را به پرسنل جدید بدهید تا ثبت‌نام نمایند.
                    </p>
                  </td>
                </tr>
              ) : (
                filteredMembers.map((m) => (
                  <tr key={m.id} className="hover:bg-muted/30 transition-colors">
                    {/* Name */}
                    <td className="py-3.5 px-4">
                      <div className="flex items-center gap-2.5">
                        <div
                          className={`w-8 h-8 rounded-full flex items-center justify-center font-bold text-xs text-white ${
                            m.role === "admin"
                              ? "bg-amber-600"
                              : m.role === "intern"
                              ? "bg-purple-600"
                              : "bg-blue-600"
                          }`}
                        >
                          {m.displayName.charAt(0)}
                        </div>
                        <span className="font-semibold text-foreground">{m.displayName}</span>
                      </div>
                    </td>

                    {/* Email */}
                    <td className="py-3.5 px-4 font-mono text-xs text-muted-foreground">
                      {m.email || "-"}
                    </td>

                    {/* GitHub */}
                    <td className="py-3.5 px-4">
                      {m.githubLogin ? (
                        <a
                          href={`https://github.com/${m.githubLogin}`}
                          target="_blank"
                          rel="noreferrer"
                          className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md bg-muted hover:bg-muted/80 border border-border text-foreground text-xs font-mono font-medium transition-colors"
                        >
                          <GithubIcon size={13} />
                          <span>@{m.githubLogin}</span>
                          <ExternalLink className="w-3 h-3 text-muted-foreground" />
                        </a>
                      ) : (
                        <span className="text-xs text-[var(--text-muted)]">
                          {isEn ? "Not linked" : "متصل نشده"}
                        </span>
                      )}
                    </td>

                    {/* Role */}
                    <td className="py-3.5 px-4">
                      <Badge
                        variant={
                          m.role === "admin"
                            ? "default"
                            : m.role === "intern"
                            ? "secondary"
                            : "outline"
                        }
                        className="text-xs"
                      >
                        {m.role === "admin"
                          ? isEn
                            ? "Admin"
                            : "مدیر ارشد (Admin)"
                          : m.role === "intern"
                            ? isEn
                              ? "Intern"
                              : "کارآموز (Intern)"
                            : isEn
                              ? "Member"
                              : "مهندس تیم (Member)"}
                      </Badge>
                    </td>

                    {/* Date */}
                    <td className="py-3.5 px-4 text-xs text-[var(--text-muted)] font-mono">
                      {m.joinedAt || (isEn ? "—" : "۱۴۰۳/۰۴/۰۱")}
                    </td>

                    {/* Actions */}
                    {isAdmin && (
                      <td className="py-3.5 px-4 text-center">
                        <DropdownMenu>
                          <DropdownMenuTrigger asChild>
                            <Button variant="ghost" size="icon" className="h-7 w-7">
                              <MoreHorizontal className="w-4 h-4" />
                            </Button>
                          </DropdownMenuTrigger>
                          <DropdownMenuContent align="end" className="text-xs">
                            <DropdownMenuLabel>
                              {isEn ? "Member Actions" : "عملیات پرسنلی"}
                            </DropdownMenuLabel>
                            <DropdownMenuItem onClick={() => handleOpenEdit(m)}>
                              <Edit2 className="w-3.5 h-3.5 ms-1" />
                              {isEn ? "Edit details" : "ویرایش مشخصات"}
                            </DropdownMenuItem>
                            <DropdownMenuSeparator />
                            <DropdownMenuItem
                              disabled={m.id === profile.id}
                              onClick={() => m.id !== profile.id && handleDelete(m.id)}
                              className="text-destructive focus:text-destructive"
                            >
                              <Trash2 className="w-3.5 h-3.5 ms-1" />
                              {m.id === profile.id ? "حساب کاربری شما (غیرقابل حذف)" : "حذف و اخراج از سازمان"}
                            </DropdownMenuItem>
                          </DropdownMenuContent>
                        </DropdownMenu>
                      </td>
                    )}
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Add / Edit Modal */}
      {modalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-xs p-4 animate-in fade-in duration-200">
          <div className="w-full max-w-md rounded-2xl border border-border bg-card p-6 shadow-2xl space-y-4">
            <div className="flex items-center justify-between border-b border-border/60 pb-3">
              <div className="flex items-center gap-2">
                <div className="w-8 h-8 rounded-lg bg-primary/10 flex items-center justify-center text-primary">
                  <UserPlus className="w-4 h-4" />
                </div>
                <h2 className="text-lg font-bold text-foreground">
                  {editingMember ? "ویرایش مشخصات عضو" : "افزودن عضو جدید به سازمان"}
                </h2>
              </div>
              <Button
                variant="ghost"
                size="sm"
                onClick={() => setModalOpen(false)}
                className="h-8 w-8 p-0 rounded-full"
              >
                ✕
              </Button>
            </div>

            {successMsg ? (
              <div className="py-8 text-center space-y-2">
                <CheckCircle2 className="w-10 h-10 text-emerald-500 mx-auto animate-bounce" />
                <p className="text-sm font-semibold text-emerald-500">{successMsg}</p>
              </div>
            ) : (
              <form onSubmit={handleSubmit} noValidate className="space-y-4 text-xs sm:text-sm">
                <div className="space-y-1.5">
                  <label className="font-semibold text-foreground">نام و نام خانوادگی</label>
                  <Input
                    required
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    placeholder="مثال: رضا کریمی"
                    className="bg-background"
                  />
                </div>

                <div className="space-y-1.5">
                  <label className="font-semibold text-foreground">ایمیل سازمانی</label>
                  <Input
                    required
                    type="email"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder="reza@company.com"
                    className="bg-background"
                  />
                </div>

                <div className="space-y-1.5">
                  <label className="font-semibold text-foreground">نام کاربری GitHub (اختیاری)</label>
                  <div className="relative">
                    <GithubIcon className="absolute end-3 top-1/2 -translate-y-1/2 text-muted-foreground size-4" />
                    <Input
                      value={github}
                      onChange={(e) => setGithub(e.target.value)}
                      placeholder="اکانت گیت‌هاب (مثال: reza-dev)"
                      className="bg-background pe-9"
                    />
                  </div>
                </div>

                <div className="space-y-1.5">
                  <label className="font-semibold text-foreground">نقش در سازمان</label>
                  <Select
                    value={role}
                    disabled={editingMember?.id === profile.id}
                    onValueChange={(val: "admin" | "member" | "intern") => setRole(val)}
                  >
                    <SelectTrigger className="bg-background">
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="member">مهندس فنی (Member)</SelectItem>
                      <SelectItem value="intern">کارآموز (Intern)</SelectItem>
                      <SelectItem value="admin">مدیر ارشد (Admin)</SelectItem>
                    </SelectContent>
                  </Select>
                </div>

                <div className="flex items-center justify-end gap-2 pt-3 border-t border-border/60">
                  <Button
                    type="button"
                    variant="outline"
                    onClick={() => setModalOpen(false)}
                  >
                    انصراف
                  </Button>
                  <Button type="submit" className="gap-1.5">
                    {editingMember ? "ذخیره تغییرات" : "افزودن عضو"}
                  </Button>
                </div>
              </form>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
