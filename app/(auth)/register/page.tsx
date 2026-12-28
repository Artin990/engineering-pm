/* eslint-disable @next/next/no-img-element */
"use client";

import { useState, useEffect, Suspense } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import {
  Eye,
  EyeOff,
  Mail,
  AlertCircle,
  Loader2,
  ShieldCheck,
  ArrowLeft,
  ArrowRight,
  UserPlus,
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

  const ForwardArrow = dir === "rtl" ? ArrowLeft : ArrowRight;
  const BackArrow = dir === "rtl" ? ArrowRight : ArrowLeft;

  const inputCls =
    "fd-control h-[46px] w-full border border-[var(--border-hairline)] bg-[#141926]/90 px-4 text-[13px] font-medium text-[var(--text-primary)] placeholder-[#667189] transition-all focus:border-[#8fb0f4]/70 focus:bg-[#171d2c] focus:ring-2 focus:ring-[#8fb0f4]/20 focus:outline-none";

  const renderStatusCard = () => {
    if (isCeoPendingVerification) {
      return (
        <div className="space-y-4 text-center py-4">
          <div className="mx-auto flex size-12 items-center justify-center fd-control border border-[#8fb0f4]/30 bg-[#8fb0f4]/15 text-[#c5d7fa]">
            <ShieldCheck className="size-6" />
          </div>
          <h2 className="text-[20px] font-semibold text-white">
            {locale === "fa" ? "مدارک در انتظار تایید هویت" : "Verification Pending"}
          </h2>
          <p className="text-[13px] text-[var(--text-muted)] leading-relaxed">
            {locale === "fa"
              ? "اطلاعات شما ثبت شد. حساب‌های مدیرعامل پس از تایید هویت فعال می‌شوند."
              : "Your details were submitted. Admin accounts activate after identity verification."}
          </p>
          <p className="text-[13px] font-medium text-[var(--text-primary)] font-mono" dir="ltr">
            {registeredEmail}
          </p>
          <Link
            href="/login"
            className="fd-btn-white inline-flex h-12 w-full items-center justify-center text-[13.5px]"
          >
            {locale === "fa" ? "بازگشت به صفحه ورود" : "Back to Sign in"}
          </Link>
        </div>
      );
    }

    if (isEmailConfirmationPending) {
      return (
        <div className="space-y-4 text-center py-4">
          <div className="mx-auto flex size-12 items-center justify-center fd-control border border-[var(--border-hairline)] bg-[#171d2c] text-[#c5d7fa]">
            <Mail className="size-5" />
          </div>
          <h2 className="text-[22px] font-semibold text-white">
            {locale === "fa" ? (
              <>
                ایمیل خود را <span className="text-[#9bb6f0]">بررسی کنید</span>
              </>
            ) : (
              <>
                Check your <span className="text-[#9bb6f0]">email</span>
              </>
            )}
          </h2>
          <p className="text-[13px] text-[var(--text-muted)] leading-relaxed">
            {locale === "fa"
              ? "لینک فعال‌سازی حساب کاربری به ایمیل شما ارسال شد:"
              : "We've sent a confirmation link to your email:"}
            <br />
            <span className="font-semibold text-[var(--text-primary)] font-mono" dir="ltr">
              {registeredEmail}
            </span>
          </p>
          <Link
            href="/login"
            className="fd-btn-white inline-flex h-12 w-full items-center justify-center text-[14px]"
          >
            {locale === "fa" ? "رفتن به صفحه ورود" : "Continue to Sign in"}
          </Link>
        </div>
      );
    }

    return null;
  };

  const renderFormFields = (isMobile = false) => (
    <>
      <div className="mb-3.5 fd-control flex border border-[var(--border-hairline)] bg-[#121723] p-1">
        <button
          type="button"
          onClick={() => {
            setIsCeo(false);
            setError("");
          }}
          className={`fd-chip flex-1 py-1.5 text-[11.5px] font-semibold transition-all cursor-pointer ${
            !isCeo
              ? "bg-[#8fb0f4]/18 text-[#e8f0ff] border border-[#8fb0f4]/30"
              : "text-[var(--text-muted)] hover:text-white"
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
          className={`fd-chip flex-1 py-1.5 text-[11.5px] font-semibold transition-all cursor-pointer ${
            isCeo
              ? "bg-[#8fb0f4]/18 text-[#e8f0ff] border border-[#8fb0f4]/30"
              : "text-[var(--text-muted)] hover:text-white"
          }`}
        >
          {locale === "fa" ? "مدیرعامل / کارفرما" : "Admin / Lead"}
        </button>
      </div>

      {error && (
        <div className="mb-3 fd-control flex items-start gap-2 border border-rose-500/25 bg-rose-500/10 p-2.5 text-[12px] text-rose-300">
          <AlertCircle className="size-4 shrink-0 mt-0.5 text-rose-400" />
          <span>{error}</span>
        </div>
      )}

      <form onSubmit={handleRegister} noValidate className="space-y-2.5">
        <input
          name="name"
          value={name}
          onChange={(e) => {
            setName(e.target.value);
            if (error) setError("");
          }}
          placeholder={locale === "fa" ? "نام و نام خانوادگی" : "Full name"}
          required
          className={inputCls}
        />

        <input
          name="email"
          type="email"
          dir="ltr"
          value={email}
          onChange={(e) => {
            setEmail(e.target.value);
            if (error) setError("");
          }}
          placeholder={locale === "fa" ? "ایمیل سازمانی (name@company.com)" : "Email address"}
          required
          className={`${inputCls} text-left`}
        />

        {isCeo ? (
          <input
            name="nationalId"
            dir="ltr"
            maxLength={10}
            value={nationalId}
            onChange={(e) => {
              setNationalId(e.target.value.replace(/\D/g, ""));
              if (error) setError("");
            }}
            placeholder={locale === "fa" ? "کد ملی ۱۰ رقمی مدیرعامل" : "10-digit National ID"}
            required
            className={`${inputCls} text-left font-mono tracking-widest`}
          />
        ) : (
          <input
            name="inviteCode"
            dir="ltr"
            value={inviteCode}
            onChange={(e) => {
              setInviteCode(e.target.value.toUpperCase());
              if (error) setError("");
            }}
            placeholder={locale === "fa" ? "کد دعوت سازمان (اختیاری)" : "Invite code (optional)"}
            className={`${inputCls} text-left font-mono`}
          />
        )}

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
          <div className="relative" dir="ltr">
            <input
              name="password"
              type={showPassword ? "text" : "password"}
              dir="ltr"
              value={password}
              onChange={(e) => {
                setPassword(e.target.value);
                if (error) setError("");
              }}
              placeholder={locale === "fa" ? "کلمه عبور" : "Password"}
              required
              className={`${inputCls} text-left pr-10`}
            />
            <button
              type="button"
              onClick={() => setShowPassword((v) => !v)}
              aria-label={showPassword ? "Hide password" : "Show password"}
              className="absolute right-3 top-1/2 -translate-y-1/2 p-1 text-[#6c778e] hover:text-white cursor-pointer"
            >
              {showPassword ? <EyeOff size={15} /> : <Eye size={15} />}
            </button>
          </div>

          <input
            name="confirmPassword"
            type={showPassword ? "text" : "password"}
            dir="ltr"
            value={confirmPassword}
            onChange={(e) => {
              setConfirmPassword(e.target.value);
              if (error) setError("");
            }}
            placeholder={locale === "fa" ? "تکرار کلمه عبور" : "Confirm password"}
            required
            className={`${inputCls} text-left`}
          />
        </div>

        {isMobile ? (
          <button
            type="submit"
            disabled={loading || oauthLoading}
            className="fd-btn-white mt-2 flex h-12 w-full items-center justify-center gap-2 text-[14px] disabled:opacity-50 cursor-pointer"
          >
            {loading ? (
              <>
                <Loader2 className="size-4 animate-spin" />
                <span>{locale === "fa" ? "در حال ایجاد حساب…" : "Creating…"}</span>
              </>
            ) : (
              <span>{locale === "fa" ? "ایجاد حساب کاربری" : "Create Account"}</span>
            )}
          </button>
        ) : (
          <button
            type="submit"
            disabled={loading || oauthLoading}
            className="fd-btn-ice relative mt-3 flex h-[52px] w-full items-center justify-center px-14 text-[14px] disabled:opacity-50 cursor-pointer"
          >
            {loading ? (
              <span className="inline-flex items-center gap-2">
                <Loader2 className="size-4 animate-spin" />
                <span>{locale === "fa" ? "در حال ایجاد حساب…" : "Creating account…"}</span>
              </span>
            ) : (
              <span>{locale === "fa" ? "شروع کار با FlowDeck" : "Start Creating"}</span>
            )}
            <span
              aria-hidden="true"
              className="absolute end-1.5 top-1/2 -translate-y-1/2 flex size-9 items-center justify-center rounded-full bg-[#090c13] text-[#e8f0ff] shadow-md"
            >
              <ForwardArrow size={15} />
            </span>
          </button>
        )}
      </form>

      <div className="relative my-4 flex items-center gap-3 text-[11px] text-[var(--text-muted)]">
        <span className="h-px flex-1 bg-[var(--border-hairline)]" />
        <span>{locale === "fa" ? "یا با" : "or with"}</span>
        <span className="h-px flex-1 bg-[var(--border-hairline)]" />
      </div>

      <button
        type="button"
        onClick={handleGithubOAuth}
        disabled={oauthLoading || loading}
        className="fd-control flex h-11 w-full items-center justify-center gap-2 border border-[var(--border-hairline)] bg-white/[0.04] text-[13px] font-semibold text-[var(--text-primary)] hover:border-[var(--border-strong)] hover:bg-white/[0.08] transition-colors disabled:opacity-50 cursor-pointer"
      >
        {oauthLoading ? <Loader2 className="size-4 animate-spin" /> : <GithubIcon size={16} />}
        <span>{locale === "fa" ? "ثبت‌نام سریع با GitHub" : "Sign up with GitHub"}</span>
      </button>
    </>
  );

  return (
    <main dir={dir} className="min-h-screen w-full">
      {/* ======================================================
          MOBILE LAYOUT (< lg): Atmospheric Cobalt Mesh + Dark Squircle Bottom Sheet
          ====================================================== */}
      <div className="flex min-h-screen flex-col lg:hidden bg-[#0b0e16]">
        <div className="fd-mobile-mesh relative flex min-h-[24vh] flex-col justify-between px-5 pt-5 pb-12">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              <div className="fd-chip flex size-8 items-center justify-center border border-white/20 bg-black/25 backdrop-blur-md">
                <img src="/flowdeck-mark.png" alt="FlowDeck" className="size-4.5 object-contain" />
              </div>
              <span className="text-[14px] font-bold tracking-tight text-white">FlowDeck</span>
            </div>
            <LanguageToggle className="bg-black/25 border-white/15 backdrop-blur-md" />
          </div>
        </div>

        <section className="fd-mobile-sheet relative z-10 -mt-8 flex flex-1 flex-col px-5 pt-3.5 pb-8">
          <div aria-hidden="true" className="mx-auto mb-4 h-1 w-10 rounded-full bg-white/15" />

          {isCeoPendingVerification || isEmailConfirmationPending ? (
            renderStatusCard()
          ) : (
            <>
              <div className="mx-auto mb-3 flex size-11 items-center justify-center fd-control border border-[var(--border-hairline)] bg-[#171d2c] text-[#c5d7fa]">
                <UserPlus size={18} />
              </div>
              <div className="mb-5 text-center">
                <h1 className="text-[21px] font-semibold tracking-[-0.02em] text-white">
                  {t.auth.registerTitle}
                </h1>
                <p className="mt-1 text-[12px] text-[var(--text-muted)]">
                  {t.auth.registerSubtitle}
                </p>
              </div>
              {renderFormFields(true)}
              <p className="mt-5 text-center text-[12.5px] text-[var(--text-muted)]">
                {locale === "fa" ? "حساب کاربری دارید؟" : "Already have an account?"}{" "}
                <Link href="/login" className="font-semibold text-[#b5ccf9] hover:text-white">
                  {locale === "fa" ? "ورود" : "Log in"}
                </Link>
              </p>
            </>
          )}
        </section>
      </div>

      {/* ======================================================
          DESKTOP LAYOUT (>= lg): Split-Screen Matching Reference Image 2
          ====================================================== */}
      <div className="fd-ambient-backdrop relative hidden min-h-screen w-full items-center justify-center px-8 py-10 lg:flex">
        <div className="fixed top-6 end-6 z-20">
          <LanguageToggle />
        </div>

        <div className="grid w-full max-w-[1060px] grid-cols-12 items-center gap-12">
          {/* Left Visual Showcase Card */}
          <section className="fd-shell relative col-span-5 flex min-h-[620px] flex-col justify-between overflow-hidden border border-[var(--border-hairline)] bg-[#0b101b] p-7 shadow-[0_32px_90px_-24px_rgba(0,0,0,0.9)]">
            <img
              src="/images/fd-auth-midnight.jpg"
              alt=""
              aria-hidden="true"
              className="pointer-events-none absolute inset-0 size-full object-cover object-center"
            />
            <div
              aria-hidden="true"
              className="pointer-events-none absolute inset-0 bg-gradient-to-t from-[#060911]/85 via-transparent to-[#060911]/45"
            />

            <div className="relative z-10 flex items-center gap-2">
              <span className="text-[20px] font-semibold tracking-tight text-white">FlowDeck</span>
              <span className="fd-chip border border-white/35 bg-white/10 px-1.5 py-0.5 text-[10px] font-bold tracking-wider text-white backdrop-blur-md">
                PM
              </span>
            </div>

            <div className="relative z-10">
              <p className="text-[11px] text-white/60">
                {locale === "fa"
                  ? "امنیت سازمانی RLS · همگام‌سازی زنده GitHub و مدیریت اسپرینت"
                  : "Row-Level Security · Live GitHub Sync & Sprint Management"}
              </p>
            </div>
          </section>

          {/* Right Form Column */}
          <section className="col-span-7 flex flex-col justify-center">
            <div className="mx-auto w-full max-w-[420px]">
              {isCeoPendingVerification || isEmailConfirmationPending ? (
                <div className="fd-card p-8">{renderStatusCard()}</div>
              ) : (
                <>
                  <h1 className="text-[31px] font-semibold tracking-[-0.025em] leading-[1.2] text-[var(--text-primary)]">
                    {locale === "fa"
                      ? "ساخت حساب کاربری در FlowDeck"
                      : "Create Your Account to Unleash Your Team"}
                  </h1>

                  <div className="mt-6 mb-5 flex items-center justify-between gap-3">
                    <Link
                      href="/login"
                      aria-label={locale === "fa" ? "بازگشت به ورود" : "Back to login"}
                      className="flex size-9 items-center justify-center rounded-full border border-[var(--border-hairline)] bg-white/[0.08] text-[var(--text-primary)] hover:bg-white/[0.14] transition-colors"
                    >
                      <BackArrow size={15} />
                    </Link>

                    <div className="flex items-center gap-2.5 text-[12.5px]">
                      <span className="text-[var(--text-muted)]">
                        {locale === "fa" ? "قبلاً ثبت‌نام کرده‌اید؟" : "Already have an account?"}
                      </span>
                      <Link
                        href="/login"
                        className="fd-chip border border-[var(--border-strong)] bg-white/[0.04] px-3 py-1 font-medium text-[var(--text-primary)] hover:bg-white/[0.1] transition-colors"
                      >
                        {locale === "fa" ? "ورود" : "Log in"}
                      </Link>
                    </div>
                  </div>

                  {renderFormFields(false)}

                  <p className="mt-5 text-[11px] leading-relaxed text-[var(--text-muted)]">
                    {locale === "fa"
                      ? "با ساخت حساب کاربری، قوانین استفاده و حریم خصوصی FlowDeck را می‌پذیرید."
                      : "By signing up, you agree to FlowDeck's Terms of Service and Privacy Policy."}
                  </p>
                </>
              )}
            </div>
          </section>
        </div>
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
