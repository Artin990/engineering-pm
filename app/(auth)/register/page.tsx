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
  Sparkles,
} from "lucide-react";
import { GithubIcon } from "@/components/ui/github-icon";
import { Input } from "@/components/ui/input";
import { ThemeToggle } from "@/components/theme-toggle";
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
      setError("لطفاً تمامی فیلدهای الزامی را تکمیل نمایید.");
      return;
    }
    if (trimmedName.length < 2) {
      setError("نام و نام خانوادگی باید حداقل ۲ کاراکتر باشد.");
      return;
    }
    const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
    if (!emailRegex.test(trimmedEmail)) {
      setError("فرمت ایمیل وارد شده نامعتبر است.");
      return;
    }
    if (password.length < 6) {
      setError("کلمه عبور باید حداقل ۶ کاراکتر باشد.");
      return;
    }
    if (confirmPassword && password !== confirmPassword) {
      setError("کلمه عبور با تکرار آن یکسان نیست.");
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
      className="relative flex min-h-screen w-full items-center justify-center bg-[var(--bg-shell)] p-4 sm:p-6 overflow-hidden"
      dir={dir}
    >
      <div
        aria-hidden="true"
        className="pointer-events-none absolute -top-40 -end-40 h-[420px] w-[420px] rounded-full opacity-35 blur-3xl"
        style={{ background: "radial-gradient(circle, #f5b841 0%, transparent 70%)" }}
      />
      <div
        aria-hidden="true"
        className="pointer-events-none absolute -bottom-44 -start-44 h-[460px] w-[460px] rounded-full opacity-25 blur-3xl"
        style={{ background: "radial-gradient(circle, #6d849f 0%, transparent 70%)" }}
      />

      <div className="fixed top-5 start-5 z-20 flex items-center gap-2">
        <LanguageToggle />
        <ThemeToggle />
      </div>

      <div className="fd-shell relative z-10 grid w-full max-w-[1000px] grid-cols-1 overflow-hidden border border-[var(--border-hairline)] bg-[var(--bg-card)] shadow-[0_32px_90px_-30px_rgba(0,0,0,0.85)] lg:grid-cols-12">
        {/* Left/Start Atmosphere Panel */}
        <section className="fd-card-spotlight relative hidden flex-col justify-between p-9 lg:col-span-5 lg:flex rounded-none border-0">
          <div className="relative z-10 flex items-center gap-3">
            <div className="flex size-10 items-center justify-center rounded-xl border border-[#f5b841]/30 bg-[#f5b841]/10 backdrop-blur-md">
              <img src="/flowdeck-mark.png" alt="FlowDeck" className="size-6 object-contain" />
            </div>
            <span className="text-[18px] font-bold tracking-tight text-white">FlowDeck</span>
          </div>

          <div className="relative z-10 space-y-4">
            <span className="inline-flex items-center gap-1.5 rounded-full border border-white/15 bg-white/[0.06] px-3 py-1 text-[11px] font-semibold text-white/90 backdrop-blur-md">
              <Sparkles size={12} className="text-[#f5b841]" />
              {locale === "fa" ? "شروع کار با تیم" : "Join your team"}
            </span>
            <h2 className="text-[28px] font-light leading-[1.25] tracking-[-0.02em] text-white">
              {locale === "fa"
                ? "ساخت فضای کاری مهندسی در چند ثانیه."
                : "Set up your engineering workspace in seconds."}
            </h2>
            <p className="text-[13px] leading-relaxed text-white/75">
              {locale === "fa"
                ? "با کد دعوت سازمان به تیم بپیوندید یا به عنوان مدیرعامل فضای کاری خود را بسازید."
                : "Join an existing organization with an invite code or register as workspace lead."}
            </p>
          </div>

          <div className="relative z-10 flex items-center gap-2 text-[11px] text-white/70">
            <ShieldCheck size={14} className="text-emerald-400" />
            <span>{locale === "fa" ? "امنیت RLS و رمزنگاری استاندارد" : "Protected by PostgreSQL RLS"}</span>
          </div>
        </section>

        {/* Form Column */}
        <section className="flex flex-col justify-center p-6 sm:p-8 lg:col-span-7 bg-[var(--bg-card)]">
          <div className="mx-auto w-full max-w-md">
            <div className="mb-4 flex items-center justify-between gap-2">
              <div>
                <h1 className="text-[22px] font-semibold tracking-[-0.02em] text-[var(--text-primary)]">
                  {t.auth.registerTitle}
                </h1>
                <p className="mt-0.5 text-[12px] text-[var(--text-muted)]">
                  {t.auth.registerSubtitle}
                </p>
              </div>
              <Link
                href="/login"
                className="shrink-0 text-[12px] font-semibold text-[#f5b841] hover:underline"
              >
                {locale === "fa" ? "ورود" : "Sign In"}
              </Link>
            </div>

            {isCeoPendingVerification ? (
              <div className="fd-inner space-y-4 bg-amber-500/10 border-amber-500/25 p-6 text-center">
                <div className="mx-auto flex size-12 items-center justify-center rounded-full bg-amber-500/20 text-amber-400">
                  <ShieldCheck className="size-6" />
                </div>
                <h2 className="text-[16px] font-bold text-[var(--text-primary)]">
                  مدارک در انتظار تایید هویت
                </h2>
                <p className="text-[13px] text-[var(--text-secondary)] leading-relaxed">
                  اطلاعات شما ثبت شد. حساب‌های مدیرعامل پس از تایید هویت فعال می‌شوند.
                </p>
                <div className="fd-control p-2.5 bg-[var(--bg-recessed)] text-xs text-[var(--text-muted)] font-mono" dir="ltr">
                  {registeredEmail}
                </div>
                <Link href="/login" className="fd-btn-white inline-flex w-full justify-center py-2.5 text-[13px]">
                  بازگشت به صفحه ورود
                </Link>
              </div>
            ) : isEmailConfirmationPending ? (
              <div className="fd-inner space-y-4 bg-emerald-500/10 border-emerald-500/25 p-6 text-center">
                <div className="mx-auto flex size-12 items-center justify-center rounded-full bg-emerald-500/20 text-emerald-400">
                  <CheckCircle2 className="size-6" />
                </div>
                <h2 className="text-[16px] font-bold text-[var(--text-primary)]">
                  ثبت‌نام با موفقیت انجام شد!
                </h2>
                <p className="text-[13px] text-[var(--text-secondary)] leading-relaxed">
                  لینک فعال‌سازی به{" "}
                  <span className="font-semibold text-[var(--text-primary)]" dir="ltr">
                    {registeredEmail}
                  </span>{" "}
                  ارسال شد.
                </p>
                <Link href="/login" className="fd-btn-white inline-flex w-full justify-center py-2.5 text-[13px]">
                  رفتن به صفحه ورود
                </Link>
              </div>
            ) : (
              <>
                <div className="flex rounded-full bg-[var(--bg-recessed)] p-1 border border-[var(--border-hairline)] mb-4">
                  <button
                    type="button"
                    onClick={() => {
                      setIsCeo(false);
                      setError("");
                    }}
                    className={`flex-1 rounded-full py-1.5 text-[11px] font-semibold transition-all cursor-pointer ${
                      !isCeo
                        ? "bg-white text-[#0b0d12] shadow-xs"
                        : "text-[var(--text-muted)] hover:text-[var(--text-primary)]"
                    }`}
                  >
                    عضو تیم (کد دعوت)
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setIsCeo(true);
                      setError("");
                    }}
                    className={`flex-1 rounded-full py-1.5 text-[11px] font-semibold transition-all cursor-pointer ${
                      isCeo
                        ? "bg-white text-[#0b0d12] shadow-xs"
                        : "text-[var(--text-muted)] hover:text-[var(--text-primary)]"
                    }`}
                  >
                    مدیرعامل / کارفرما
                  </button>
                </div>

                <button
                  type="button"
                  onClick={handleGithubOAuth}
                  disabled={oauthLoading || loading}
                  className="fd-btn-glass flex w-full items-center justify-center gap-2 py-2 text-[13px] cursor-pointer disabled:opacity-50"
                >
                  {oauthLoading ? <Loader2 className="size-4 animate-spin" /> : <GithubIcon size={17} />}
                  <span>ثبت‌نام سریع با GitHub</span>
                </button>

                <div className="relative my-3.5 text-center text-[11px] text-[var(--text-muted)]">
                  <div className="absolute inset-0 flex items-center">
                    <span className="w-full border-t border-[var(--border-hairline)]" />
                  </div>
                  <span className="relative bg-[var(--bg-card)] px-3">یا با ایمیل</span>
                </div>

                {error && (
                  <div className="mb-3 fd-control flex items-start gap-2 bg-rose-500/10 border border-rose-500/25 p-2.5 text-[12px] text-rose-400">
                    <AlertCircle className="size-4 shrink-0 mt-0.5" />
                    <span>{error}</span>
                  </div>
                )}

                <form onSubmit={handleRegister} noValidate className="space-y-3">
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <div>
                      <label htmlFor="reg-name" className="block text-[11px] font-medium text-[var(--text-secondary)] mb-1">
                        نام و نام خانوادگی
                      </label>
                      <div className="relative">
                        <User className="pointer-events-none absolute end-3 top-1/2 -translate-y-1/2 size-3.5 text-[var(--text-muted)]" />
                        <Input
                          id="reg-name"
                          name="name"
                          value={name}
                          onChange={(e) => {
                            setName(e.target.value);
                            if (error) setError("");
                          }}
                          placeholder="علی رضایی"
                          className="fd-control pe-8 bg-[var(--bg-recessed)] border-[var(--border-hairline)] text-[13px]"
                          required
                        />
                      </div>
                    </div>

                    <div>
                      <label htmlFor="reg-email" className="block text-[11px] font-medium text-[var(--text-secondary)] mb-1">
                        ایمیل سازمانی
                      </label>
                      <div className="relative">
                        <Mail className="pointer-events-none absolute end-3 top-1/2 -translate-y-1/2 size-3.5 text-[var(--text-muted)]" />
                        <Input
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
                          className="fd-control pe-8 text-start bg-[var(--bg-recessed)] border-[var(--border-hairline)] text-[13px]"
                          required
                        />
                      </div>
                    </div>
                  </div>

                  {isCeo ? (
                    <div>
                      <label htmlFor="reg-national-id" className="block text-[11px] font-medium text-[var(--text-secondary)] mb-1">
                        کد ملی ۱۰ رقمی مدیرعامل
                      </label>
                      <div className="relative">
                        <ShieldCheck className="pointer-events-none absolute end-3 top-1/2 -translate-y-1/2 size-3.5 text-[var(--text-muted)]" />
                        <Input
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
                          className="fd-control pe-8 text-start font-mono tracking-widest bg-[var(--bg-recessed)] border-[var(--border-hairline)] text-[13px]"
                          required
                        />
                      </div>
                    </div>
                  ) : (
                    <div>
                      <label htmlFor="reg-code" className="block text-[11px] font-medium text-[var(--text-secondary)] mb-1">
                        کد دعوت سازمان (اختیاری)
                      </label>
                      <div className="relative">
                        <Building2 className="pointer-events-none absolute end-3 top-1/2 -translate-y-1/2 size-3.5 text-[var(--text-muted)]" />
                        <Input
                          id="reg-code"
                          name="inviteCode"
                          dir="ltr"
                          value={inviteCode}
                          onChange={(e) => {
                            setInviteCode(e.target.value.toUpperCase());
                            if (error) setError("");
                          }}
                          placeholder="INVITE CODE"
                          className="fd-control pe-8 text-start font-mono bg-[var(--bg-recessed)] border-[var(--border-hairline)] text-[13px]"
                        />
                      </div>
                    </div>
                  )}

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <div>
                      <label htmlFor="reg-password" className="block text-[11px] font-medium text-[var(--text-secondary)] mb-1">
                        کلمه عبور
                      </label>
                      <div className="relative">
                        <button
                          type="button"
                          onClick={() => setShowPassword((v) => !v)}
                          aria-label={showPassword ? "مخفی کردن رمز" : "نمایش رمز"}
                          className="absolute end-3 top-1/2 -translate-y-1/2 text-[var(--text-muted)] hover:text-[var(--text-primary)] cursor-pointer"
                        >
                          {showPassword ? <EyeOff size={15} /> : <Eye size={15} />}
                        </button>
                        <Input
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
                          className="fd-control pe-8 bg-[var(--bg-recessed)] border-[var(--border-hairline)] text-[13px]"
                          required
                        />
                      </div>
                    </div>

                    <div>
                      <label htmlFor="reg-confirm-password" className="block text-[11px] font-medium text-[var(--text-secondary)] mb-1">
                        تکرار کلمه عبور
                      </label>
                      <div className="relative">
                        <Lock className="pointer-events-none absolute end-3 top-1/2 -translate-y-1/2 size-3.5 text-[var(--text-muted)]" />
                        <Input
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
                          className="fd-control pe-8 bg-[var(--bg-recessed)] border-[var(--border-hairline)] text-[13px]"
                          required
                        />
                      </div>
                    </div>
                  </div>

                  <button
                    type="submit"
                    disabled={loading || oauthLoading}
                    className="fd-btn-white mt-2 flex w-full items-center justify-center gap-2 py-2.5 text-[13px] disabled:opacity-50 cursor-pointer"
                  >
                    {loading ? (
                      <>
                        <Loader2 className="size-4 animate-spin" />
                        <span>در حال ایجاد حساب…</span>
                      </>
                    ) : (
                      "تأیید و ساخت حساب کاربری"
                    )}
                  </button>
                </form>

                <p className="mt-4 text-center text-[12px] text-[var(--text-muted)]">
                  قبلاً حساب داشته‌اید؟{" "}
                  <Link href="/login" className="font-semibold text-[var(--text-primary)] hover:text-[#f5b841]">
                    وارد شوید
                  </Link>
                </p>
              </>
            )}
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
