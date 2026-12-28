/* eslint-disable @next/next/no-img-element */
"use client";

import { useState, useEffect, Suspense } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import {
  Eye,
  EyeOff,
  User,
  Mail,
  Lock,
  AlertCircle,
  CheckCircle2,
  Loader2,
  ShieldCheck,
  Building2,
} from "lucide-react";
import { GithubIcon } from "@/components/ui/github-icon";
import { LanguageToggle } from "@/components/language-toggle";
import { FlowDeckLoader } from "@/components/FlowDeckLoader";
import { createClient } from "@/lib/supabase/client";
import { useUserRole } from "@/lib/role-context";
import { useI18n } from "@/lib/i18n/context";
import { syncUserProfile } from "@/app/actions/auth";
import { isValidIranianNationalId } from "@/lib/validators/national-id";
import { isUserAdminEmail } from "@/lib/auth/admin-check";

function RegisterForm() {
  const searchParams = useSearchParams();
  const supabase = createClient();
  const { setUserSession } = useUserRole();
  const { t, locale, dir } = useI18n();

  const [isCeo, setIsCeo] = useState(false);
  const [nationalId, setNationalId] = useState("");
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [inviteCode, setInviteCode] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [loading, setLoading] = useState(false);
  const [oauthLoading, setOauthLoading] = useState(false);
  const [error, setError] = useState("");
  const [registeredEmail, setRegisteredEmail] = useState("");
  const [isEmailConfirmationPending, setIsEmailConfirmationPending] = useState(false);
  const [isCeoPendingVerification, setIsCeoPendingVerification] = useState(false);

  useEffect(() => {
    const roleParam = searchParams.get("role") || searchParams.get("type");
    if (roleParam === "ceo" || roleParam === "admin") setIsCeo(true);
    const errParam = searchParams.get("error");
    if (errParam) setError(errParam);
    const codeParam =
      searchParams.get("code") || searchParams.get("invite") || searchParams.get("ref");
    if (codeParam) setInviteCode(codeParam.toUpperCase());
  }, [searchParams]);

  const handleRegister = async (e: React.FormEvent) => {
    e.preventDefault();

    const trimmedName = name.trim();
    const trimmedEmail = email.trim();
    const trimmedCode = inviteCode.trim().toUpperCase();

    if (!trimmedName || !trimmedEmail || !password) {
      setError(
        locale === "fa"
          ? "لطفاً تمامی فیلدهای الزامی را تکمیل نمایید."
          : "Please fill in all required fields."
      );
      return;
    }
    if (trimmedName.length < 2) {
      setError(
        locale === "fa"
          ? "نام و نام خانوادگی باید حداقل ۲ کاراکتر باشد."
          : "Name must be at least 2 characters."
      );
      return;
    }
    const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
    if (!emailRegex.test(trimmedEmail)) {
      setError(locale === "fa" ? "فرمت ایمیل وارد شده نامعتبر است." : "Invalid email address.");
      return;
    }
    if (password.length < 6) {
      setError(
        locale === "fa"
          ? "کلمه عبور باید حداقل ۶ کاراکتر باشد."
          : "Password must be at least 6 characters."
      );
      return;
    }
    if (confirmPassword && password !== confirmPassword) {
      setError(
        locale === "fa"
          ? "کلمه عبور با تکرار آن یکسان نیست."
          : "Passwords do not match."
      );
      return;
    }
    if (isCeo) {
      const cleanNationalId = nationalId.replace(/\D/g, "");
      if (!isValidIranianNationalId(cleanNationalId)) {
        setError("کد ملی ۱۰ رقمی مدیرعامل نامعتبر است.");
        return;
      }
    }
    if (
      !process.env.NEXT_PUBLIC_SUPABASE_URL ||
      process.env.NEXT_PUBLIC_SUPABASE_URL.includes("placeholder")
    ) {
      setError(
        "متغیرهای محیطی اتصال به Supabase در پنل ورسل تنظیم نشده‌اند (NEXT_PUBLIC_SUPABASE_URL)."
      );
      return;
    }

    setLoading(true);
    setError("");

    try {
      const { data, error: signUpError } = await supabase.auth.signUp({
        email: trimmedEmail,
        password,
        options: {
          data: {
            name: trimmedName,
            full_name: trimmedName,
            display_name: trimmedName,
            invite_code: isCeo ? undefined : trimmedCode || undefined,
            national_id: isCeo ? nationalId.trim() : undefined,
            role: isCeo ? "admin" : "member",
          },
        },
      });

      if (signUpError) {
        let msg = "خطا در ایجاد حساب کاربری.";
        if (signUpError.message.includes("already registered")) {
          msg = "حساب کاربری با این ایمیل قبلاً ایجاد شده است. لطفاً وارد شوید.";
        } else if (signUpError.message.includes("Password should be")) {
          msg = "کلمه عبور انتخابی بیش از حد ساده یا کوتاه است.";
        } else {
          msg = signUpError.message;
        }
        setError(msg);
        setLoading(false);
        return;
      }

      if (data?.user) {
        const isAdmin = isUserAdminEmail(trimmedEmail);

        if (data.session) {
          const syncRes = await syncUserProfile({
            id: data.user.id,
            email: trimmedEmail,
            name: trimmedName,
            inviteCode: isCeo ? null : trimmedCode || null,
            nationalId: isCeo ? nationalId.trim() : null,
            isCeo,
          });
          if (!syncRes.ok) {
            setError(syncRes.error || "خطا در همگام‌سازی اطلاعات حساب کاربری.");
            setLoading(false);
            return;
          }
        }

        if (isCeo && !isAdmin) {
          setRegisteredEmail(trimmedEmail);
          setIsCeoPendingVerification(true);
          setLoading(false);
          return;
        }

        if (data.session) {
          setUserSession({ id: data.user.id, name: trimmedName, email: trimmedEmail });
          window.location.href = "/projects";
          return;
        }

        setRegisteredEmail(trimmedEmail);
        setIsEmailConfirmationPending(true);
        setLoading(false);
      }
    } catch {
      setError("خطایی در ایجاد حساب کاربری رخ داد. لطفاً مجدداً تلاش نمایید.");
      setLoading(false);
    }
  };

  const handleGithubOAuth = async () => {
    setOauthLoading(true);
    setError("");
    try {
      const codeToPass = inviteCode.trim().toUpperCase();
      const callbackUrl = codeToPass
        ? `${window.location.origin}/callback?invite=${encodeURIComponent(codeToPass)}`
        : `${window.location.origin}/callback`;

      const { error: oauthErr } = await supabase.auth.signInWithOAuth({
        provider: "github",
        options: {
          redirectTo: callbackUrl,
          scopes: "read:user user:email repo",
        },
      });

      if (oauthErr) {
        setError("خطا در ثبت‌نام با GitHub: " + oauthErr.message);
        setOauthLoading(false);
      }
    } catch {
      setError("خطا در شروع فرایند ثبت‌نام با GitHub.");
      setOauthLoading(false);
    }
  };

  return (
    <main
      dir={dir}
      className="relative flex min-h-screen w-full items-center justify-center px-4 py-10 sm:px-6"
      style={{
        background:
          "radial-gradient(50% 45% at 78% 14%, rgba(245, 184, 65, 0.11) 0%, transparent 70%), radial-gradient(48% 50% at 18% 88%, rgba(125, 156, 196, 0.1) 0%, transparent 70%), #050507",
      }}
    >
      <div className="fixed top-5 end-5 z-20">
        <LanguageToggle />
      </div>

      {/* Nested Radii Outer Shell */}
      <div className="fd-shell relative z-10 grid w-full max-w-[960px] grid-cols-1 gap-2.5 border border-white/[0.08] bg-[#0a0c10] p-2.5 shadow-[0_32px_90px_-30px_rgba(0,0,0,0.92)] lg:grid-cols-12">
        {/* Form Column */}
        <section className="flex flex-col justify-center rounded-[18px] bg-[#0d0f14] px-6 py-8 sm:px-10 sm:py-9 lg:col-span-7">
          <div className="mx-auto w-full max-w-[400px]">
            {/* Brand + Sign In link */}
            <div className="mb-5 flex items-center justify-between">
              <div className="flex items-center gap-2.5">
                <div
                  className="flex size-9 shrink-0 items-center justify-center rounded-xl"
                  style={{
                    background:
                      "radial-gradient(90% 90% at 30% 25%, rgba(245,184,65,0.28) 0%, rgba(16,18,24,0.96) 75%)",
                    border: "1px solid rgba(245,184,65,0.3)",
                  }}
                >
                  <img src="/flowdeck-mark.png" alt="FlowDeck" className="size-5 object-contain" />
                </div>
                <span className="text-[15px] font-bold tracking-tight text-white">FlowDeck</span>
              </div>
              <Link
                href="/login"
                className="text-[12px] font-semibold text-[#f5b841] hover:text-[#ffcb63] transition-colors"
              >
                {locale === "fa" ? "ورود به حساب" : "Sign in"}
              </Link>
            </div>

            <div className="mb-5">
              <h1 className="text-[22px] font-semibold tracking-[-0.02em] text-white">
                {t.auth.registerTitle}
              </h1>
              <p className="mt-1 text-[12px] text-[#7e8797]">
                {t.auth.registerSubtitle}
              </p>
            </div>

            {isCeoPendingVerification ? (
              <div className="space-y-4 rounded-2xl border border-amber-500/25 bg-amber-500/10 p-6 text-center">
                <div className="mx-auto flex size-12 items-center justify-center rounded-full bg-amber-500/20 text-amber-400">
                  <ShieldCheck className="size-6" />
                </div>
                <h2 className="text-[16px] font-bold text-white">
                  مدارک در انتظار تایید هویت
                </h2>
                <p className="text-[13px] text-[#b7beca] leading-relaxed">
                  اطلاعات شما ثبت شد. حساب‌های مدیرعامل پس از تایید هویت فعال می‌شوند.
                </p>
                <div className="rounded-xl bg-[#13161d] p-2.5 text-xs text-[#8d96a6] font-mono" dir="ltr">
                  {registeredEmail}
                </div>
                <Link
                  href="/login"
                  className="fd-btn-white inline-flex w-full justify-center py-2.5 text-[13px]"
                >
                  بازگشت به صفحه ورود
                </Link>
              </div>
            ) : isEmailConfirmationPending ? (
              <div className="space-y-4 rounded-2xl border border-emerald-500/25 bg-emerald-500/10 p-6 text-center">
                <div className="mx-auto flex size-12 items-center justify-center rounded-full bg-emerald-500/20 text-emerald-400">
                  <CheckCircle2 className="size-6" />
                </div>
                <h2 className="text-[16px] font-bold text-white">
                  ثبت‌نام با موفقیت انجام شد!
                </h2>
                <p className="text-[13px] text-[#b7beca] leading-relaxed">
                  لینک فعال‌سازی به{" "}
                  <span className="font-semibold text-white" dir="ltr">
                    {registeredEmail}
                  </span>{" "}
                  ارسال شد.
                </p>
                <Link
                  href="/login"
                  className="fd-btn-white inline-flex w-full justify-center py-2.5 text-[13px]"
                >
                  رفتن به صفحه ورود
                </Link>
              </div>
            ) : (
              <>
                <div className="mb-4 flex rounded-full border border-white/[0.08] bg-[#13161d] p-1">
                  <button
                    type="button"
                    onClick={() => {
                      setIsCeo(false);
                      setError("");
                    }}
                    className={`flex-1 rounded-full py-1.5 text-[11px] font-semibold transition-all cursor-pointer ${
                      !isCeo ? "bg-white text-[#0b0d12]" : "text-[#7e8797] hover:text-white"
                    }`}
                  >
                    {locale === "fa" ? "عضو تیم (کد دعوت)" : "Team Member"}
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setIsCeo(true);
                      setError("");
                    }}
                    className={`flex-1 rounded-full py-1.5 text-[11px] font-semibold transition-all cursor-pointer ${
                      isCeo ? "bg-white text-[#0b0d12]" : "text-[#7e8797] hover:text-white"
                    }`}
                  >
                    {locale === "fa" ? "مدیرعامل / کارفرما" : "Admin / Lead"}
                  </button>
                </div>

                <button
                  type="button"
                  onClick={handleGithubOAuth}
                  disabled={oauthLoading || loading}
                  className="flex h-10 w-full items-center justify-center gap-2 rounded-xl border border-white/[0.1] bg-white/[0.04] text-[13px] font-semibold text-[#f3f4f6] transition-all hover:border-white/20 hover:bg-white/[0.08] disabled:opacity-50 cursor-pointer"
                >
                  {oauthLoading ? <Loader2 className="size-4 animate-spin" /> : <GithubIcon size={16} />}
                  <span>{locale === "fa" ? "ثبت‌نام سریع با GitHub" : "Sign up with GitHub"}</span>
                </button>

                <div className="relative my-4 flex items-center gap-3 text-[11px] text-[#6d7686]">
                  <span className="h-px flex-1 bg-white/[0.07]" />
                  <span>{locale === "fa" ? "یا با ایمیل" : "or with email"}</span>
                  <span className="h-px flex-1 bg-white/[0.07]" />
                </div>

                {error && (
                  <div className="mb-3 flex items-start gap-2 rounded-xl border border-rose-500/25 bg-rose-500/10 p-2.5 text-[12px] text-rose-300">
                    <AlertCircle className="size-4 shrink-0 mt-0.5 text-rose-400" />
                    <span>{error}</span>
                  </div>
                )}

                <form onSubmit={handleRegister} noValidate className="space-y-3">
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <div>
                      <label htmlFor="reg-name" className="mb-1 block text-[11px] font-medium text-[#b7beca]">
                        {locale === "fa" ? "نام و نام خانوادگی" : "Full Name"}
                      </label>
                      <div className="relative">
                        <User className="pointer-events-none absolute start-3 top-1/2 -translate-y-1/2 size-3.5 text-[#6d7686]" />
                        <input
                          id="reg-name"
                          name="name"
                          value={name}
                          onChange={(e) => {
                            setName(e.target.value);
                            if (error) setError("");
                          }}
                          placeholder={locale === "fa" ? "علی رضایی" : "Alex Morgan"}
                          required
                          className="h-10 w-full rounded-xl border border-white/[0.09] bg-[#13161d] ps-9 pe-3 text-[13px] text-white placeholder-[#5c6472] transition-colors focus:border-[#f5b841]/60 focus:ring-1 focus:ring-[#f5b841]/40 focus:outline-none"
                        />
                      </div>
                    </div>

                    <div>
                      <label htmlFor="reg-email" className="mb-1 block text-[11px] font-medium text-[#b7beca]">
                        {locale === "fa" ? "ایمیل سازمانی" : "Work Email"}
                      </label>
                      <div className="relative" dir="ltr">
                        <Mail className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 size-3.5 text-[#6d7686]" />
                        <input
                          id="reg-email"
                          name="email"
                          type="email"
                          dir="ltr"
                          value={email}
                          onChange={(e) => {
                            setEmail(e.target.value);
                            if (error) setError("");
                          }}
                          placeholder="name@company.com"
                          required
                          className="h-10 w-full rounded-xl border border-white/[0.09] bg-[#13161d] pl-9 pr-3 text-left text-[13px] text-white placeholder-[#5c6472] transition-colors focus:border-[#f5b841]/60 focus:ring-1 focus:ring-[#f5b841]/40 focus:outline-none"
                        />
                      </div>
                    </div>
                  </div>

                  {isCeo ? (
                    <div>
                      <label htmlFor="reg-national-id" className="mb-1 block text-[11px] font-medium text-[#b7beca]">
                        کد ملی ۱۰ رقمی مدیرعامل
                      </label>
                      <div className="relative" dir="ltr">
                        <ShieldCheck className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 size-3.5 text-[#6d7686]" />
                        <input
                          id="reg-national-id"
                          name="nationalId"
                          dir="ltr"
                          maxLength={10}
                          value={nationalId}
                          onChange={(e) => {
                            setNationalId(e.target.value.replace(/\D/g, ""));
                            if (error) setError("");
                          }}
                          placeholder="0012345678"
                          required
                          className="h-10 w-full rounded-xl border border-white/[0.09] bg-[#13161d] pl-9 pr-3 text-left font-mono tracking-widest text-[13px] text-white placeholder-[#5c6472] transition-colors focus:border-[#f5b841]/60 focus:ring-1 focus:ring-[#f5b841]/40 focus:outline-none"
                        />
                      </div>
                    </div>
                  ) : (
                    <div>
                      <label htmlFor="reg-code" className="mb-1 block text-[11px] font-medium text-[#b7beca]">
                        {locale === "fa" ? "کد دعوت سازمان (اختیاری)" : "Invite Code (optional)"}
                      </label>
                      <div className="relative" dir="ltr">
                        <Building2 className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 size-3.5 text-[#6d7686]" />
                        <input
                          id="reg-code"
                          name="inviteCode"
                          dir="ltr"
                          value={inviteCode}
                          onChange={(e) => {
                            setInviteCode(e.target.value.toUpperCase());
                            if (error) setError("");
                          }}
                          placeholder="INVITE CODE"
                          className="h-10 w-full rounded-xl border border-white/[0.09] bg-[#13161d] pl-9 pr-3 text-left font-mono text-[13px] text-white placeholder-[#5c6472] transition-colors focus:border-[#f5b841]/60 focus:ring-1 focus:ring-[#f5b841]/40 focus:outline-none"
                        />
                      </div>
                    </div>
                  )}

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <div>
                      <label htmlFor="reg-password" className="mb-1 block text-[11px] font-medium text-[#b7beca]">
                        {locale === "fa" ? "کلمه عبور" : "Password"}
                      </label>
                      <div className="relative" dir="ltr">
                        <Lock className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 size-3.5 text-[#6d7686]" />
                        <input
                          id="reg-password"
                          name="password"
                          type={showPassword ? "text" : "password"}
                          dir="ltr"
                          value={password}
                          onChange={(e) => {
                            setPassword(e.target.value);
                            if (error) setError("");
                          }}
                          placeholder="••••••••"
                          required
                          className="h-10 w-full rounded-xl border border-white/[0.09] bg-[#13161d] pl-9 pr-9 text-left text-[13px] text-white placeholder-[#5c6472] transition-colors focus:border-[#f5b841]/60 focus:ring-1 focus:ring-[#f5b841]/40 focus:outline-none"
                        />
                        <button
                          type="button"
                          onClick={() => setShowPassword((v) => !v)}
                          aria-label={showPassword ? "Hide password" : "Show password"}
                          className="absolute right-2.5 top-1/2 -translate-y-1/2 p-1 text-[#6d7686] hover:text-white cursor-pointer"
                        >
                          {showPassword ? <EyeOff size={14} /> : <Eye size={14} />}
                        </button>
                      </div>
                    </div>

                    <div>
                      <label htmlFor="reg-confirm-password" className="mb-1 block text-[11px] font-medium text-[#b7beca]">
                        {locale === "fa" ? "تکرار کلمه عبور" : "Confirm Password"}
                      </label>
                      <div className="relative" dir="ltr">
                        <Lock className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 size-3.5 text-[#6d7686]" />
                        <input
                          id="reg-confirm-password"
                          name="confirmPassword"
                          type={showPassword ? "text" : "password"}
                          dir="ltr"
                          value={confirmPassword}
                          onChange={(e) => {
                            setConfirmPassword(e.target.value);
                            if (error) setError("");
                          }}
                          placeholder="••••••••"
                          required
                          className="h-10 w-full rounded-xl border border-white/[0.09] bg-[#13161d] pl-9 pr-3 text-left text-[13px] text-white placeholder-[#5c6472] transition-colors focus:border-[#f5b841]/60 focus:ring-1 focus:ring-[#f5b841]/40 focus:outline-none"
                        />
                      </div>
                    </div>
                  </div>

                  <button
                    type="submit"
                    disabled={loading || oauthLoading}
                    className="flex h-11 w-full items-center justify-center gap-2 rounded-full bg-white text-[13px] font-bold text-[#0b0d12] shadow-[0_12px_30px_-14px_rgba(255,255,255,0.45)] transition-all hover:bg-[#eef0f3] active:scale-[0.985] disabled:opacity-50 cursor-pointer mt-2"
                  >
                    {loading ? (
                      <>
                        <Loader2 className="size-4 animate-spin" />
                        <span>{locale === "fa" ? "در حال ایجاد حساب…" : "Creating account…"}</span>
                      </>
                    ) : locale === "fa" ? (
                      "تأیید و ساخت حساب کاربری"
                    ) : (
                      "Create Account"
                    )}
                  </button>
                </form>
              </>
            )}
          </div>
        </section>

        {/* Visual Atmosphere Panel (Nested rounded-[18px] inside p-2.5 outer frame) */}
        <section className="relative hidden flex-col justify-between overflow-hidden rounded-[18px] border border-white/[0.1] bg-[#07090d] p-8 lg:col-span-5 lg:flex">
          <img
            src="/images/fd-auth.webp"
            alt=""
            aria-hidden="true"
            className="pointer-events-none absolute inset-0 size-full object-cover object-center opacity-95"
          />
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-0 bg-gradient-to-t from-black/85 via-black/35 to-black/50"
          />
          <div className="relative z-10 flex items-center justify-between">
            <span className="inline-flex items-center gap-1.5 rounded-full border border-white/20 bg-black/35 px-3 py-1 text-[11px] font-medium text-white backdrop-blur-md">
              <ShieldCheck size={12} className="text-emerald-400" />
              {locale === "fa" ? "امنیت RLS" : "Row-Level Security"}
            </span>
          </div>

          <div className="relative z-10 space-y-3 text-start">
            <h2 className="text-[26px] font-light leading-[1.28] tracking-[-0.02em] text-white">
              {locale === "fa"
                ? "ساخت فضای کاری مهندسی در چند ثانیه."
                : "Set up your workspace in seconds."}
            </h2>
            <p className="text-[13px] leading-relaxed text-white/75">
              {locale === "fa"
                ? "با کد دعوت سازمان به تیم بپیوندید یا به عنوان مدیرعامل فضای کاری خود را ایجاد کنید."
                : "Join an existing team with an invite code or register your own workspace."}
            </p>
          </div>

          <div className="relative z-10 flex items-center justify-between border-t border-white/15 pt-4 text-[11px] text-white/65">
            <span>FlowDeck</span>
            <span className="font-mono">v1.0</span>
          </div>
        </section>
      </div>
    </main>
  );
}

export default function RegisterPage() {
  return (
    <Suspense fallback={<FlowDeckLoader fullScreen />}>
      <RegisterForm />
    </Suspense>
  );
}
