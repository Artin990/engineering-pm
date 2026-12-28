/* eslint-disable @next/next/no-img-element */
"use client";

import { useState, useEffect, useMemo } from "react";
import Link from "next/link";
import {
  User,
  Shield,
  KeyRound,
  Trash2,
  Save,
  CheckCircle2,
  AlertCircle,
  Mail,
  Sparkles,
  Building2,
  LogOut,
  Copy,
  Check,
  Users,
  ArrowRightLeft,
  Loader2,
  Languages,
} from "lucide-react";
import { GithubIcon } from "@/components/ui/github-icon";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { useUserRole } from "@/lib/role-context";
import { useI18n } from "@/lib/i18n/context";
import { createClient } from "@/lib/supabase/client";
import { deleteUserAccountAction } from "@/app/actions/auth";
import {
  getOrganizationInfo,
  joinOrganizationByCode,
  leaveCurrentOrgAction,
  type OrgInfoResult,
} from "@/app/actions/organization";

export default function UserSettingsPage() {
  const { profile, isAdmin, isLoading, updateProfile, logout } = useUserRole();
  const { t, locale, dir, setLocale } = useI18n();
  const isEn = locale === "en";
  const supabase = useMemo(() => createClient(), []);

  // Profile Form State
  const [name, setName] = useState(profile.name || "");
  const [roleTitle, setRoleTitle] = useState(profile.roleTitle || "");
  const [github, setGithub] = useState(profile.github || "");
  const [avatarUrl, setAvatarUrl] = useState(
    profile.avatar && profile.avatar.startsWith("http") ? profile.avatar : ""
  );

  // Status feedback
  const [profileSaving, setProfileSaving] = useState(false);
  const [profileSuccess, setProfileSuccess] = useState(false);
  const [profileError, setProfileError] = useState("");

  // Password Change State
  const [newPassword, setNewPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [passwordSaving, setPasswordSaving] = useState(false);
  const [passwordSuccess, setPasswordSuccess] = useState(false);
  const [passwordError, setPasswordError] = useState("");

  // Organization & Subordinate State
  const [orgInfo, setOrgInfo] = useState<OrgInfoResult | null>(null);
  const [newOrgCode, setNewOrgCode] = useState("");
  const [isJoiningOrg, setIsJoiningOrg] = useState(false);
  const [isLeavingOrg, setIsLeavingOrg] = useState(false);
  const [orgMessage, setOrgMessage] = useState<{ type: "success" | "error"; text: string } | null>(null);
  const [copiedOrgCode, setCopiedOrgCode] = useState(false);

  // Self Account Deletion State
  const [deleteModalOpen, setDeleteModalOpen] = useState(false);
  const [deleteConfirmationText, setDeleteConfirmationText] = useState("");
  const [isDeletingAccount, setIsDeletingAccount] = useState(false);
  const [deleteError, setDeleteError] = useState("");

  const fetchOrg = async () => {
    try {
      const res = await getOrganizationInfo();
      if (res.ok) setOrgInfo(res);
    } catch {
      // ignore
    }
  };

  useEffect(() => {
    setName(profile.name || "");
    setRoleTitle(profile.roleTitle || "");
    setGithub(profile.github || "");
    setAvatarUrl(profile.avatar && profile.avatar.startsWith("http") ? profile.avatar : "");
  }, [profile]);

  useEffect(() => {
    fetchOrg();
  }, []);

  const handleFetchGithubAvatar = () => {
    if (!github.trim()) return;
    const cleanGh = github.trim().replace(/^@/, "");
    setAvatarUrl(`https://github.com/${cleanGh}.png`);
  };

  const handleSaveProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    setProfileSaving(true);
    setProfileError("");
    setProfileSuccess(false);

    try {
      const finalAvatar =
        avatarUrl.trim() ||
        (github.trim()
          ? `https://github.com/${github.trim().replace(/^@/, "")}.png`
          : name.charAt(0) || "U");

      const res = await updateProfile({
        name: name.trim() || (isEn ? "FlowDeck User" : "کاربر FlowDeck"),
        roleTitle:
          roleTitle.trim() ||
          (isAdmin
            ? isEn
              ? "Admin & Workspace Lead"
              : "مدیرعامل و ادمین ارشد"
            : isEn
              ? "Engineer / Member"
              : "توسعه‌دهنده / کاربر عادی"),
        github: github.trim().replace(/^@/, "") || undefined,
        avatar: finalAvatar,
      });

      if (res.ok) {
        setProfileSuccess(true);
        setTimeout(() => setProfileSuccess(false), 3500);
      } else {
        setProfileError(res.error || (isEn ? "Failed to save profile." : "خطا در ذخیره‌سازی اطلاعات"));
      }
    } catch (err: unknown) {
      setProfileError(
        err instanceof Error
          ? err.message
          : isEn
            ? "System error while saving profile."
            : "خطای سیستمی در ذخیره اطلاعات"
      );
    } finally {
      setProfileSaving(false);
    }
  };

  const handleUpdatePassword = async (e: React.FormEvent) => {
    e.preventDefault();
    setPasswordError("");
    setPasswordSuccess(false);

    if (newPassword.length < 6) {
      setPasswordError(
        isEn
          ? "New password must be at least 6 characters."
          : "کلمه عبور جدید باید حداقل ۶ کاراکتر باشد."
      );
      return;
    }

    if (newPassword !== confirmPassword) {
      setPasswordError(
        isEn
          ? "Password confirmation does not match."
          : "تکرار کلمه عبور با کلمه عبور جدید یکسان نیست."
      );
      return;
    }

    setPasswordSaving(true);
    try {
      const { error } = await supabase.auth.updateUser({
        password: newPassword,
      });

      if (error) {
        setPasswordError(error.message || (isEn ? "Failed to update password." : "خطا در تغییر رمز عبور"));
      } else {
        setPasswordSuccess(true);
        setNewPassword("");
        setConfirmPassword("");
        setTimeout(() => setPasswordSuccess(false), 4000);
      }
    } catch (err: unknown) {
      setPasswordError(
        err instanceof Error
          ? err.message
          : isEn
            ? "Network error while updating password."
            : "خطای ارتباط با سرور"
      );
    } finally {
      setPasswordSaving(false);
    }
  };

  const handleJoinOrganization = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newOrgCode.trim()) return;

    setIsJoiningOrg(true);
    setOrgMessage(null);

    try {
      const res = await joinOrganizationByCode(newOrgCode.trim());
      if (res.ok) {
        setOrgMessage({
          type: "success",
          text: isEn
            ? `Successfully joined "${res.workspaceName || "New Organization"}" (Lead: ${res.ownerName || "Admin"}).`
            : `با موفقیت به سازمان «${res.workspaceName || "جدید"}» (مدیرعامل: ${res.ownerName || "مدیر ارشد"}) پیوستید.`,
        });
        setNewOrgCode("");
        await fetchOrg();
      } else {
        setOrgMessage({
          type: "error",
          text: res.error || (isEn ? "Invalid organization invite code." : "کد زیرمجموعه‌گیری نامعتبر است."),
        });
      }
    } catch {
      setOrgMessage({
        type: "error",
        text: isEn
          ? "Connection error. Please try again."
          : "خطایی در برقراری ارتباط رخ داد. لطفاً مجدداً تلاش کنید.",
      });
    } finally {
      setIsJoiningOrg(false);
    }
  };

  const handleLeaveOrganization = async () => {
    if (
      !confirm(
        isEn
          ? "Are you sure you want to leave this organization? You will lose access to its projects and team chat."
          : "آیا از خروج از این سازمان اطمینان دارید؟ با خروج، پروژه‌ها و گفتگوهای این مجموعه از دسترس شما خارج می‌شود."
      )
    ) {
      return;
    }

    setIsLeavingOrg(true);
    setOrgMessage(null);

    try {
      const res = await leaveCurrentOrgAction();
      if (res.ok) {
        setOrgMessage({
          type: "success",
          text: isEn
            ? "You have left the organization. You can now join another organization with an invite code."
            : "با موفقیت از مجموعه خارج شدید. اکنون می‌توانید با کد جدید به سازمان دیگری بپیوندید.",
        });
        await fetchOrg();
      } else {
        setOrgMessage({
          type: "error",
          text: res.error || (isEn ? "Failed to leave organization." : "خطا در خروج از سازمان"),
        });
      }
    } catch {
      setOrgMessage({
        type: "error",
        text: isEn ? "System error processing your request." : "خطای سیستمی در پردازش درخواست خروج.",
      });
    } finally {
      setIsLeavingOrg(false);
    }
  };

  const effectiveAvatar =
    avatarUrl.trim() ||
    (github.trim()
      ? `https://github.com/${github.trim().replace(/^@/, "")}.png`
      : null);

  if (isLoading) {
    return (
      <div className="max-w-4xl mx-auto space-y-5 py-4 fd-page-in">
        <div className="fd-skeleton h-14 w-64" />
        <div className="fd-skeleton h-[260px] w-full rounded-2xl" />
        <div className="fd-skeleton h-[180px] w-full rounded-2xl" />
      </div>
    );
  }

  return (
    <div dir={dir} className="max-w-4xl mx-auto space-y-6 pb-16 fd-page-in">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 border-b border-[var(--border-hairline)] pb-6">
        <div>
          <div className="flex items-center gap-2.5">
            <h1 className="text-2xl font-semibold tracking-tight text-[var(--text-primary)]">
              {isEn ? "Account Settings" : "تنظیمات حساب کاربری"}
            </h1>
            <Badge
              variant={isAdmin ? "default" : "secondary"}
              className="gap-1 text-xs"
            >
              <Shield className="size-3" />
              {isAdmin
                ? isEn
                  ? "Admin"
                  : "مدیرعامل (Admin)"
                : isEn
                  ? "Member"
                  : "کاربر عادی (Member)"}
            </Badge>
          </div>
          <p className="text-sm text-[var(--text-muted)] mt-1">
            {isEn
              ? "Manage your profile, organization membership, language, and password"
              : "مدیریت مشخصات شخصی، وضعیت سازمان، زبان و رمز عبور"}
          </p>
        </div>

        <Button
          variant="outline"
          size="sm"
          onClick={logout}
          className="gap-1.5 text-xs text-[var(--text-secondary)] hover:text-rose-400 hover:border-rose-500/30"
        >
          <LogOut className="size-3.5" />
          {isEn ? "Sign Out" : "خروج از حساب کاربری"}
        </Button>
      </div>

      {/* Profile Information */}
      <Card>
        <CardHeader>
          <CardTitle className="text-base flex items-center gap-2">
            <User className="size-4 text-[var(--primary)]" />
            {isEn ? "Profile Information" : "مشخصات فردی و پروفایل عمومی"}
          </CardTitle>
          <CardDescription>
            {isEn
              ? "Visible to your teammates across project boards, chat, and member lists."
              : "این اطلاعات در بورد پروژه‌ها، لیست اعضا و بخش نظرات برای همکاران نمایش داده می‌شود."}
          </CardDescription>
        </CardHeader>
        <CardContent>
          <form onSubmit={handleSaveProfile} className="space-y-6">
            {profileError && (
              <div className="fd-control p-3 bg-red-500/10 border border-red-500/30 text-red-400 text-xs flex items-center gap-2">
                <AlertCircle className="size-4 shrink-0" />
                {profileError}
              </div>
            )}
            {profileSuccess && (
              <div className="fd-control p-3 bg-emerald-500/10 border border-emerald-500/30 text-emerald-400 text-xs flex items-center gap-2">
                <CheckCircle2 className="size-4 shrink-0" />
                {isEn
                  ? "Profile information saved and synced successfully."
                  : "اطلاعات حساب کاربری شما با موفقیت ذخیره و همگام گردید."}
              </div>
            )}

            {/* Avatar & Display Preview */}
            <div className="fd-inner flex items-center gap-4 p-4">
              <div className="relative size-16 shrink-0 rounded-full overflow-hidden bg-[var(--accent-pop-soft)] border-2 border-[var(--accent-pop-border)] flex items-center justify-center text-xl font-bold text-[var(--primary)]">
                {effectiveAvatar ? (
                  <img
                    src={effectiveAvatar}
                    alt={name}
                    className="size-full object-cover"
                    onError={(e) => {
                      (e.target as HTMLElement).style.display = "none";
                    }}
                  />
                ) : (
                  name.charAt(0) || "U"
                )}
              </div>
              <div className="min-w-0 flex-1">
                <h3 className="font-semibold text-sm text-[var(--text-primary)] truncate">
                  {name || (isEn ? "FlowDeck User" : "کاربر FlowDeck")}
                </h3>
                <p className="text-xs text-[var(--text-muted)] font-mono truncate">
                  {profile.email}
                </p>
                <div className="flex items-center gap-2 mt-1">
                  <Badge variant="outline" className="text-[10px] py-0 px-2">
                    {roleTitle || (isEn ? "Developer" : "توسعه‌دهنده")}
                  </Badge>
                  {github && (
                    <span className="text-[11px] text-[var(--text-muted)] flex items-center gap-1 font-mono">
                      <GithubIcon size={12} /> @{github}
                    </span>
                  )}
                </div>
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div className="space-y-1.5">
                <label className="text-xs font-medium text-[var(--text-primary)]">
                  {isEn ? "Full Name" : "نام و نام خانوادگی"}
                </label>
                <Input
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder={isEn ? "e.g. Alex Morgan" : "مثال: علی رضایی"}
                  required
                />
              </div>

              <div className="space-y-1.5">
                <label className="text-xs font-medium text-[var(--text-primary)]">
                  {isEn ? "Job Title / Role" : "عنوان شغلی / تخصصی"}
                </label>
                <Input
                  value={roleTitle}
                  onChange={(e) => setRoleTitle(e.target.value)}
                  placeholder="Senior Frontend Engineer"
                />
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div className="space-y-1.5">
                <label className="text-xs font-medium text-[var(--text-primary)] flex items-center justify-between">
                  <span>{isEn ? "Account Email (read-only)" : "ایمیل حساب (غیرقابل تغییر)"}</span>
                  <Mail className="size-3.5 text-[var(--text-muted)]" />
                </label>
                <Input
                  value={profile.email}
                  disabled
                  dir="ltr"
                  className="opacity-70 cursor-not-allowed font-mono text-xs text-left"
                />
              </div>

              <div className="space-y-1.5">
                <label className="text-xs font-medium text-[var(--text-primary)] flex items-center justify-between">
                  <span>{isEn ? "GitHub Username" : "نام کاربری GitHub"}</span>
                  {github && (
                    <button
                      type="button"
                      onClick={handleFetchGithubAvatar}
                      className="text-[10px] text-[var(--primary)] hover:underline cursor-pointer"
                    >
                      {isEn ? "Fetch avatar" : "دریافت خودکار آواتار"}
                    </button>
                  )}
                </label>
                <div className="relative">
                  <Input
                    value={github}
                    onChange={(e) => setGithub(e.target.value)}
                    placeholder="username"
                    dir="ltr"
                    className="font-mono text-xs pe-8 text-left"
                  />
                  <GithubIcon className="size-3.5 absolute end-2.5 top-3 text-[var(--text-muted)]" />
                </div>
              </div>
            </div>

            <div className="space-y-1.5">
              <label className="text-xs font-medium text-[var(--text-primary)]">
                {isEn ? "Avatar Image URL (optional)" : "آدرس مستقیم تصویر آواتار (اختیاری)"}
              </label>
              <Input
                value={avatarUrl}
                onChange={(e) => setAvatarUrl(e.target.value)}
                placeholder="https://avatars.githubusercontent.com/u/..."
                dir="ltr"
                className="font-mono text-xs text-left"
              />
            </div>

            <div className="flex justify-end pt-2">
              <Button type="submit" disabled={profileSaving} className="gap-2">
                {profileSaving ? (
                  isEn ? "Saving..." : "در حال ذخیره..."
                ) : (
                  <>
                    <Save className="size-4" />{" "}
                    {isEn ? "Save Profile Changes" : "ذخیره تغییرات پروفایل"}
                  </>
                )}
              </Button>
            </div>
          </form>
        </CardContent>
      </Card>

      {/* Organization & Referral Code Section */}
      <Card>
        <CardHeader>
          <CardTitle className="text-base flex items-center gap-2">
            <Building2 className="size-4 text-[var(--primary)]" />
            {isEn ? "Organization & Team Membership" : "سازمان و زیرمجموعه"}
          </CardTitle>
          <CardDescription>
            {isAdmin
              ? isEn
                ? "Your organization details and invite code for onboarding team members."
                : "اطلاعات سازمان و کد زیرمجموعه‌گیری مدیرعامل جهت عضویت پرسنل تیم"
              : isEn
                ? "Manage your current organization membership or join a new workspace."
                : "مدیریت عضویت در مجموعه، خروج از سازمان یا انتقال به سازمان جدید"}
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-5">
          {orgMessage && (
            <div
              className={`fd-control p-3 text-xs flex items-center gap-2 ${
                orgMessage.type === "success"
                  ? "bg-emerald-500/10 border border-emerald-500/30 text-emerald-400"
                  : "bg-red-500/10 border border-red-500/30 text-red-400"
              }`}
            >
              {orgMessage.type === "success" ? (
                <CheckCircle2 className="size-4 shrink-0" />
              ) : (
                <AlertCircle className="size-4 shrink-0" />
              )}
              {orgMessage.text}
            </div>
          )}

          {isAdmin ? (
            <div className="fd-inner bg-gradient-to-r from-[var(--accent-pop-soft)] to-transparent p-5 border-[var(--accent-pop-border)] space-y-4">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                <div>
                  <div className="text-xs text-[var(--text-muted)] font-medium">
                    {isEn
                      ? "Your organization invite code (share with team members):"
                      : "کد زیرمجموعه‌گیری اختصاصی شما (جهت ارائه به پرسنل):"}
                  </div>
                  <div className="text-2xl font-mono font-bold text-[var(--primary)] tracking-wider mt-1">
                    {orgInfo?.inviteCode || (isEn ? "Loading..." : "در حال بارگذاری...")}
                  </div>
                </div>

                <div className="flex items-center gap-2">
                  <Button
                    size="sm"
                    variant="outline"
                    disabled={!orgInfo?.inviteCode}
                    onClick={async () => {
                      if (!orgInfo?.inviteCode) return;
                      try {
                        await navigator.clipboard.writeText(orgInfo.inviteCode);
                        setCopiedOrgCode(true);
                        setTimeout(() => setCopiedOrgCode(false), 2000);
                      } catch {
                        // ignore clipboard denial
                      }
                    }}
                    className="gap-1.5 text-xs"
                  >
                    {copiedOrgCode ? (
                      <Check className="size-3.5 text-emerald-500" />
                    ) : (
                      <Copy className="size-3.5" />
                    )}
                    {copiedOrgCode
                      ? isEn
                        ? "Copied"
                        : "کپی شد"
                      : isEn
                        ? "Copy Code"
                        : "کپی کد"}
                  </Button>
                  <Button asChild size="sm" className="gap-1.5 text-xs">
                    <Link href="/members">
                      <Users className="size-3.5" />
                      {isEn ? "View Team Members" : "مشاهده اعضای زیرمجموعه"}
                    </Link>
                  </Button>
                </div>
              </div>
              <p className="text-xs text-[var(--text-secondary)] leading-relaxed">
                {isEn
                  ? "Team members who enter this code during registration will automatically join your workspace with access to assigned projects and team chat."
                  : "پرسنل با وارد کردن این کد در هنگام ثبت‌نام، به طور مستقیم به این سازمان ملحق می‌شوند و پروژه‌ها، چت روم و تسک‌های مربوطه برای آن‌ها نمایش داده خواهد شد."}
              </p>
            </div>
          ) : (
            <div className="space-y-5">
              <div className="fd-inner flex flex-col sm:flex-row sm:items-center justify-between gap-4 p-4">
                <div className="space-y-1">
                  <div className="text-xs text-[var(--text-muted)]">
                    {isEn ? "Active Workspace:" : "مجموعه فعال شما:"}
                  </div>
                  <div className="text-base font-bold text-[var(--text-primary)]">
                    {orgInfo?.workspaceName ||
                      (isEn ? "FlowDeck Engineering" : "سازمان مهندسی FlowDeck")}
                  </div>
                  <div className="text-xs text-[var(--text-secondary)]">
                    {isEn ? "Workspace Lead: " : "مدیرعامل / رهبر سازمان: "}
                    <span className="font-semibold text-[var(--text-primary)]">
                      {orgInfo?.ownerName || (isEn ? "Admin" : "مدیر ارشد")}
                    </span>{" "}
                    {orgInfo?.ownerEmail && (
                      <span className="text-[var(--text-muted)] font-mono">
                        ({orgInfo.ownerEmail})
                      </span>
                    )}
                  </div>
                </div>

                <Button
                  variant="outline"
                  size="sm"
                  onClick={handleLeaveOrganization}
                  disabled={isLeavingOrg}
                  className="shrink-0 gap-1.5 text-xs text-rose-400 hover:bg-rose-500/10 hover:border-rose-500/30"
                >
                  {isLeavingOrg ? (
                    <Loader2 className="size-3.5 animate-spin" />
                  ) : (
                    <LogOut className="size-3.5" />
                  )}
                  {isEn ? "Leave Organization" : "خروج از این مجموعه"}
                </Button>
              </div>

              <form
                onSubmit={handleJoinOrganization}
                className="fd-inner border-dashed p-4 space-y-3"
              >
                <div className="flex items-center gap-2 text-sm font-semibold text-[var(--text-primary)]">
                  <ArrowRightLeft className="size-4 text-[var(--primary)]" />
                  {isEn ? "Join Another Organization" : "پیوستن به مجموعه یا سازمان جدید"}
                </div>
                <p className="text-xs text-[var(--text-muted)] leading-relaxed">
                  {isEn
                    ? "If you received a new invite code from an admin, enter it below to switch workspaces:"
                    : "اگر کد زیرمجموعه‌گیری جدیدی از کارفرما یا مدیرعامل دریافت کرده‌اید، آن را وارد کرده و تأیید نمایید:"}
                </p>

                <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2 pt-1">
                  <div className="relative flex-1">
                    <Building2 className="absolute end-3 top-1/2 -translate-y-1/2 size-4 text-[var(--text-muted)] pointer-events-none" />
                    <Input
                      dir="ltr"
                      value={newOrgCode}
                      onChange={(e) => setNewOrgCode(e.target.value.toUpperCase())}
                      placeholder={isEn ? "ORGANIZATION INVITE CODE" : "کد دعوت سازمان"}
                      className="pe-9 font-mono uppercase text-left"
                    />
                  </div>
                  <Button
                    type="submit"
                    disabled={isJoiningOrg || !newOrgCode.trim()}
                    className="shrink-0 gap-1.5 text-xs"
                  >
                    {isJoiningOrg ? (
                      <Loader2 className="size-3.5 animate-spin" />
                    ) : (
                      <Sparkles className="size-3.5" />
                    )}
                    {isEn ? "Join Organization" : "اعمال و پیوستن به سازمان"}
                  </Button>
                </div>
              </form>
            </div>
          )}
        </CardContent>
      </Card>

      {/* Language & Regional Settings */}
      <Card>
        <CardHeader>
          <CardTitle className="text-base flex items-center gap-2">
            <Languages className="size-4 text-[var(--primary)]" />
            {t.settings.languageTab}
          </CardTitle>
          <CardDescription>
            {isEn
              ? "Choose your preferred language for the application interface."
              : "زبان مورد نظر خود را برای نمایش کل سامانه انتخاب کنید."}
          </CardDescription>
        </CardHeader>
        <CardContent>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <button
              type="button"
              onClick={() => setLocale("fa")}
              className={`fd-inner flex items-center justify-between p-4 transition-all text-start cursor-pointer ${
                locale === "fa"
                  ? "border-[var(--accent-pop-border)] bg-[var(--accent-pop-soft)] text-[var(--text-primary)]"
                  : "text-[var(--text-secondary)] hover:border-[var(--border-strong)]"
              }`}
            >
              <div className="flex items-center gap-3">
                <span className="fd-chip bg-white/10 px-2 py-1 text-xs font-bold">FA</span>
                <div>
                  <div className="text-sm font-bold">فارسی (Persian)</div>
                  <div className="text-xs text-[var(--text-muted)]">
                    {isEn ? "Right-to-Left (RTL)" : "راست‌چین (RTL)"}
                  </div>
                </div>
              </div>
              {locale === "fa" && <Check className="size-4 text-[var(--primary)]" />}
            </button>

            <button
              type="button"
              onClick={() => setLocale("en")}
              className={`fd-inner flex items-center justify-between p-4 transition-all text-start cursor-pointer ${
                locale === "en"
                  ? "border-[var(--accent-pop-border)] bg-[var(--accent-pop-soft)] text-[var(--text-primary)]"
                  : "text-[var(--text-secondary)] hover:border-[var(--border-strong)]"
              }`}
            >
              <div className="flex items-center gap-3">
                <span className="fd-chip bg-white/10 px-2 py-1 text-xs font-bold">EN</span>
                <div>
                  <div className="text-sm font-bold">English (US/UK)</div>
                  <div className="text-xs text-[var(--text-muted)]">Left-to-Right (LTR)</div>
                </div>
              </div>
              {locale === "en" && <Check className="size-4 text-[var(--primary)]" />}
            </button>
          </div>
        </CardContent>
      </Card>

      {/* Security & Password */}
      <Card>
        <CardHeader>
          <CardTitle className="text-base flex items-center gap-2">
            <KeyRound className="size-4 text-[var(--primary)]" />
            {isEn ? "Security & Password" : "امنیت و تغییر کلمه عبور"}
          </CardTitle>
          <CardDescription>
            {isEn
              ? "Update your password to keep your account secure."
              : "جهت افزایش امنیت حساب خود، می‌توانید کلمه عبور جدید تعیین نمایید."}
          </CardDescription>
        </CardHeader>
        <CardContent>
          <form onSubmit={handleUpdatePassword} className="space-y-4">
            {passwordError && (
              <div className="fd-control p-3 bg-red-500/10 border border-red-500/30 text-red-400 text-xs flex items-center gap-2">
                <AlertCircle className="size-4 shrink-0" />
                {passwordError}
              </div>
            )}
            {passwordSuccess && (
              <div className="fd-control p-3 bg-emerald-500/10 border border-emerald-500/30 text-emerald-400 text-xs flex items-center gap-2">
                <CheckCircle2 className="size-4 shrink-0" />
                {isEn ? "Your password has been updated." : "رمز عبور شما با موفقیت تغییر یافت."}
              </div>
            )}

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div className="space-y-1.5">
                <label className="text-xs font-medium text-[var(--text-primary)]">
                  {isEn ? "New Password" : "کلمه عبور جدید"}
                </label>
                <Input
                  type="password"
                  dir="ltr"
                  value={newPassword}
                  onChange={(e) => setNewPassword(e.target.value)}
                  placeholder={isEn ? "At least 6 characters" : "حداقل ۶ کاراکتر"}
                />
              </div>

              <div className="space-y-1.5">
                <label className="text-xs font-medium text-[var(--text-primary)]">
                  {isEn ? "Confirm New Password" : "تکرار کلمه عبور جدید"}
                </label>
                <Input
                  type="password"
                  dir="ltr"
                  value={confirmPassword}
                  onChange={(e) => setConfirmPassword(e.target.value)}
                  placeholder={isEn ? "Repeat password" : "تکرار کلمه عبور"}
                />
              </div>
            </div>

            <div className="flex justify-end pt-2">
              <Button
                type="submit"
                variant="outline"
                disabled={passwordSaving || !newPassword}
                className="gap-2"
              >
                {passwordSaving ? (
                  isEn ? "Updating..." : "در حال بروزرسانی..."
                ) : (
                  <>
                    <KeyRound className="size-4" />{" "}
                    {isEn ? "Update Password" : "بروزرسانی رمز عبور"}
                  </>
                )}
              </Button>
            </div>
          </form>
        </CardContent>
      </Card>

      {/* Danger Zone: Delete Account */}
      <Card className="border-rose-500/30 bg-rose-500/[0.02]">
        <CardHeader>
          <CardTitle className="text-base text-rose-400 flex items-center gap-2">
            <Trash2 className="size-4" />
            {isEn ? "Danger Zone — Delete Account" : "ناحیه خطرناک — حذف حساب کاربری"}
          </CardTitle>
          <CardDescription>
            {isEn
              ? "Deleting your account permanently removes your profile, project memberships, and access."
              : "با حذف حساب، تمام اطلاعات کاربری، عضویت در پروژه‌ها و دسترسی‌های شما به طور برگشت‌ناپذیر از پایگاه‌داده حذف خواهند شد."}
          </CardDescription>
        </CardHeader>
        <CardContent>
          <div className="fd-inner flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 p-4 bg-rose-500/5 border-rose-500/20">
            <div>
              <div className="text-sm font-semibold text-rose-400">
                {isEn
                  ? `Permanently delete account (${profile.email})`
                  : `حذف دائمی حساب کاربری (${profile.email})`}
              </div>
              <p className="text-xs text-[var(--text-muted)] mt-0.5">
                {isEn
                  ? "You will be signed out immediately and your data cannot be recovered."
                  : "پس از حذف، بلافاصله از سیستم خارج شده و اطلاعات شما قابل بازیابی نخواهد بود."}
              </p>
            </div>
            <Button
              variant="destructive"
              onClick={() => {
                setDeleteConfirmationText("");
                setDeleteError("");
                setDeleteModalOpen(true);
              }}
              className="shrink-0 gap-1.5"
            >
              <Trash2 size={14} />
              {isEn ? "Delete My Account" : "حذف حساب کاربری من"}
            </Button>
          </div>
        </CardContent>
      </Card>

      {/* Delete Account Modal */}
      {deleteModalOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 backdrop-blur-md p-4"
          onClick={() => setDeleteModalOpen(false)}
        >
          <div
            className="fd-card w-full max-w-md border-rose-500/40 p-6 shadow-2xl space-y-4 fd-page-in"
            onClick={(e) => e.stopPropagation()}
            dir={dir}
          >
            <div className="flex items-center gap-3 text-rose-400">
              <div className="p-2.5 rounded-full bg-rose-500/10 border border-rose-500/30">
                <Trash2 className="size-6" />
              </div>
              <div>
                <h3 className="font-bold text-base text-[var(--text-primary)]">
                  {isEn ? "Confirm Account Deletion" : "تأیید نهایی حذف حساب کاربری"}
                </h3>
                <p className="text-xs text-[var(--text-muted)]">
                  {isEn ? "This action cannot be undone" : "این عملیات غیرقابل بازگشت است"}
                </p>
              </div>
            </div>

            <p className="text-xs text-[var(--text-secondary)] leading-relaxed">
              {isEn ? (
                <>
                  Are you sure you want to permanently delete{" "}
                  <strong className="text-[var(--text-primary)]">{profile.email}</strong>?
                </>
              ) : (
                <>
                  آیا مطمئن هستید که می‌خواهید حساب کاربری{" "}
                  <strong className="text-[var(--text-primary)]">{profile.email}</strong> را به طور کامل از سیستم حذف کنید؟
                </>
              )}
            </p>

            {deleteError && (
              <div className="fd-control p-2.5 bg-rose-500/10 border border-rose-500/30 text-rose-400 text-xs">
                {deleteError}
              </div>
            )}

            <div className="space-y-2">
              <label className="text-xs font-medium text-[var(--text-primary)]">
                {isEn ? (
                  <>
                    Type <span className="font-bold text-rose-400 font-mono">DELETE</span> to confirm:
                  </>
                ) : (
                  <>
                    جهت تأیید، کلمه <span className="font-bold text-rose-400 font-mono">حذف</span> یا{" "}
                    <span className="font-bold text-rose-400 font-mono">DELETE</span> را تایپ کنید:
                  </>
                )}
              </label>
              <Input
                value={deleteConfirmationText}
                onChange={(e) => setDeleteConfirmationText(e.target.value)}
                placeholder={isEn ? "DELETE" : "حذف"}
                className="text-center font-bold border-rose-500/40 focus-visible:ring-rose-500"
                autoFocus
              />
            </div>

            <div className="flex items-center justify-end gap-2 pt-2 border-t border-[var(--border-hairline)]">
              <Button
                variant="outline"
                size="sm"
                onClick={() => setDeleteModalOpen(false)}
                disabled={isDeletingAccount}
              >
                {isEn ? "Cancel" : "انصراف"}
              </Button>
              <Button
                variant="destructive"
                size="sm"
                disabled={
                  isDeletingAccount ||
                  (deleteConfirmationText.trim().toLowerCase() !== "حذف" &&
                    deleteConfirmationText.trim().toUpperCase() !== "DELETE")
                }
                onClick={async () => {
                  setIsDeletingAccount(true);
                  setDeleteError("");
                  try {
                    const res = await deleteUserAccountAction();
                    if (res.ok) {
                      await logout();
                      window.location.href = "/login?deleted=true";
                    } else {
                      setDeleteError(
                        res.error ||
                          (isEn ? "Failed to delete account." : "خطا در حذف حساب کاربری")
                      );
                      setIsDeletingAccount(false);
                    }
                  } catch (err: unknown) {
                    const message =
                      err instanceof Error
                        ? err.message
                        : isEn
                          ? "System error deleting account."
                          : "خطای سیستمی در حذف اکانت";
                    setDeleteError(message);
                    setIsDeletingAccount(false);
                  }
                }}
              >
                {isDeletingAccount
                  ? isEn
                    ? "Deleting..."
                    : "در حال حذف..."
                  : isEn
                    ? "Delete Permanently"
                    : "تأیید و حذف دائمی اکانت"}
              </Button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
