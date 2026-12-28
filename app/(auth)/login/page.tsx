/* eslint-disable @next/next/no-img-element */
"use client";

import { Suspense, useState, useEffect } from "react";
import { createPortal } from "react-dom";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import {
  Eye,
  EyeOff,
  Mail,
  Lock,
  AlertCircle,
  Loader2,
  CheckCircle2,
  ArrowLeft,
  ArrowRight,
  HelpCircle,
} from "lucide-react";
import { GithubIcon } from "@/components/ui/github-icon";
import { LanguageToggle } from "@/components/language-toggle";
import { FlowDeckLoader } from "@/components/FlowDeckLoader";
import { createClient } from "@/lib/supabase/client";
import { useUserRole } from "@/lib/role-context";
import { useI18n } from "@/lib/i18n/context";
import { syncUserProfile } from "@/app/actions/auth";

function LoginForm() {
  const searchParams = useSearchParams();
  const rawRedirect = searchParams.get("redirectTo");
  const redirectTo = rawRedirect && /^\/(?!\/|\\)/.test(rawRedirect) ? rawRedirect : "/projects";
  const urlError = searchParams.get("error");

  const supabase = createClient();
  const { setUserSession } = useUserRole();
  const { t, locale, dir } = useI18n();

  const [mounted, setMounted] = useState(false);
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [loading, setLoading] = useState(false);
  const [oauthLoading, setOauthLoading] = useState(false);
  const [error, setError] = useState(urlError ?? "");

  // Forgot password state
  const [showForgotModal, setShowForgotModal] = useState(false);
  const [forgotEmail, setForgotEmail] = useState("");
  const [forgotLoading, setForgotLoading] = useState(false);
  const [forgotSuccess, setForgotSuccess] = useState(false);
  const [forgotError, setForgotError] = useState("");

  useEffect(() => {
    setMounted(true);
  }, []);

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();

    if (!email.trim() || !password) {
      setError(
        locale === "fa"
          ? "لطفاً ایمیل و رمز عبور خود را وارد کنید."
          : "Please enter your email and password."
      );
      return;
    }

    const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
    if (!emailRegex.test(email.trim())) {
      setError(locale === "fa" ? "فرمت ایمیل وارد شده صحیح نیست." : "Invalid email address format.");
      return;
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
      const { data, error: authError } = await supabase.auth.signInWithPassword({
        email: email.trim(),
        password,
      });

      if (authError) {
        let msg = locale === "fa" ? "خطا در ورود به حساب کاربری." : "Failed to sign in.";
        if (authError.message.includes("Invalid login credentials")) {
          msg = locale === "fa" ? "ایمیل یا رمز عبور اشتباه است." : "Invalid email or password.";
        } else if (authError.message.includes("Email not confirmed")) {
          msg =
            locale === "fa"
              ? "ایمیل شما هنوز تأیید نشده است. لطفاً صندوق ورودی خود را بررسی کنید."
              : "Your email is not confirmed yet.";
        } else if (authError.message.includes("Too many requests")) {
          msg =
            locale === "fa"
              ? "تلاش‌های ناموفق بیش از حد مجاز. لطفاً دقایقی دیگر تلاش کنید."
              : "Too many attempts. Please try again later.";
        } else {
          msg = authError.message;
        }
        setError(msg);
        setLoading(false);
        return;
      }

      if (data?.user) {
        const userMeta = data.user.user_metadata || {};
        const userName = userMeta.name || userMeta.full_name || email.split("@")[0];

        setUserSession({
          id: data.user.id,
          email: data.user.email || email.trim(),
          name: userName,
          avatar: userMeta.avatar_url || userMeta.picture,
          github: userMeta.user_name || userMeta.github_login,
        });

        try {
          await syncUserProfile({
            id: data.user.id,
            email: data.user.email || email.trim(),
            name: userName,
            avatarUrl: userMeta.avatar_url || userMeta.picture,
            githubLogin: userMeta.user_name || userMeta.github_login,
          });
        } catch (syncErr) {
          console.warn("[Login] syncUserProfile non-fatal note:", syncErr);
        }

        window.location.href = redirectTo;
      }
    } catch (err: unknown) {
      const message =
        err instanceof Error
          ? err.message
          : "خطایی در برقراری ارتباط رخ داد. لطفاً اتصال اینترنت خود را بررسی نمایید.";
      setError(message);
      setLoading(false);
    }
  };

  const handleGithubOAuth = async () => {
    setOauthLoading(true);
    setError("");
    try {
      const inviteCode = searchParams.get("code") || searchParams.get("invite") || "";
      const callbackUrl = inviteCode
        ? `${window.location.origin}/callback?invite=${encodeURIComponent(inviteCode)}`
        : `${window.location.origin}/callback`;

      const { error: oauthErr } = await supabase.auth.signInWithOAuth({
        provider: "github",
        options: {
          redirectTo: callbackUrl,
          scopes: "read:user user:email repo",
        },
      });

      if (oauthErr) {
        setError("خطا در اتصال به حساب GitHub: " + oauthErr.message);
        setOauthLoading(false);
      }
    } catch {
      setError("خطا در شروع فرایند ورود با GitHub.");
      setOauthLoading(false);
    }
  };

  const handleForgotPassword = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!forgotEmail.trim()) {
      setForgotError(
        locale === "fa" ? "لطفاً ایمیل خود را وارد نمایید." : "Please enter your email."
      );
      return;
    }

    setForgotLoading(true);
    setForgotError("");

    try {
      const { error: resetErr } = await supabase.auth.resetPasswordForEmail(forgotEmail.trim(), {
        redirectTo: `${window.location.origin}/callback?next=/projects/settings`,
      });

      if (resetErr) setForgotError(resetErr.message);
      else setForgotSuccess(true);
    } catch {
      setForgotError(
        locale === "fa" ? "خطا در ارسال ایمیل بازیابی رمز عبور." : "Failed to send reset email."
      );
    } finally {
      setForgotLoading(false);
    }
  };

  const ForwardArrow = dir === "rtl" ? ArrowLeft : ArrowRight;
  const BackArrow = dir === "rtl" ? ArrowRight : ArrowLeft;

  return (
    <main dir={dir} className="min-h-screen w-full">
      {/* ======================================================
          MOBILE LAYOUT (< lg): Atmospheric Cobalt Mesh + Dark Squircle Bottom Sheet
          ====================================================== */}
      <div className="flex min-h-screen flex-col lg:hidden bg-[#0a0a0a]">
        {/* Top Atmospheric Cobalt Mesh */}
        <div className="fd-mobile-mesh relative flex min-h-[30vh] flex-col justify-between px-5 pt-5 pb-12">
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

        {/* Bottom Dark Obsidian Squircle Sheet (R_top = 32px, padding = 20px -> R_inner = 12px) */}
        <section className="fd-mobile-sheet relative z-10 -mt-8 flex flex-1 flex-col px-5 pt-3.5 pb-8">
          <div aria-hidden="true" className="mx-auto mb-5 h-1 w-10 rounded-full bg-white/15" />

          <div className="mx-auto mb-4 flex size-11 items-center justify-center fd-control border border-[var(--accent-pop-border)] bg-[var(--accent-pop-soft)] text-[#f16001]">
            <Mail size={18} />
          </div>

          <div className="mb-6 text-center">
            <h1 className="text-[22px] font-semibold tracking-[-0.02em] text-white">
              {locale === "fa" ? (
                <>
                  ورود به <span className="text-[#f16001]">FlowDeck</span>
                </>
              ) : (
                <>
                  Sign in to <span className="text-[#f16001]">FlowDeck</span>
                </>
              )}
            </h1>
            <p className="mt-1.5 text-[12.5px] text-[var(--text-muted)]">
              {locale === "fa"
                ? "ایمیل و رمز عبور خود را برای ورود به فضای کاری وارد کنید"
                : "Enter your credentials to access your workspace"}
            </p>
          </div>

          {error && (
            <div className="mb-4 fd-control flex items-start gap-2 border border-rose-500/25 bg-rose-500/10 p-3 text-[12px] text-rose-300">
              <AlertCircle className="size-4 shrink-0 mt-0.5 text-rose-400" />
              <span>{error}</span>
            </div>
          )}

          <form onSubmit={handleLogin} noValidate className="space-y-3">
            <input
              type="email"
              dir="ltr"
              autoComplete="username email"
              value={email}
              onChange={(e) => {
                setEmail(e.target.value);
                if (error) setError("");
              }}
              placeholder={locale === "fa" ? "ایمیل (name@company.com)" : "Email address"}
              required
              className="fd-control h-12 w-full border border-[var(--border-hairline)] bg-[#141414] px-4 text-left text-[13.5px] font-medium text-white placeholder-[#646464] transition-colors focus:border-[#e85002]/75 focus:ring-2 focus:ring-[#e85002]/25 focus:outline-none"
            />

            <div className="relative" dir="ltr">
              <input
                type={showPassword ? "text" : "password"}
                dir="ltr"
                autoComplete="current-password"
                value={password}
                onChange={(e) => {
                  setPassword(e.target.value);
                  if (error) setError("");
                }}
                placeholder={locale === "fa" ? "رمز عبور" : "Password"}
                required
                className="fd-control h-12 w-full border border-[var(--border-hairline)] bg-[#141414] pl-4 pr-11 text-left text-[13.5px] font-medium text-white placeholder-[#646464] transition-colors focus:border-[#e85002]/75 focus:ring-2 focus:ring-[#e85002]/25 focus:outline-none"
              />
              <button
                type="button"
                onClick={() => setShowPassword((v) => !v)}
                aria-label={showPassword ? "Hide password" : "Show password"}
                className="absolute right-3 top-1/2 -translate-y-1/2 p-1.5 text-[#6c778e] hover:text-white cursor-pointer"
              >
                {showPassword ? <EyeOff size={16} /> : <Eye size={16} />}
              </button>
            </div>

            <button
              type="submit"
              disabled={loading || oauthLoading}
              className="fd-btn-white mt-2 flex h-12 w-full items-center justify-center gap-2 text-[14px] disabled:opacity-50 cursor-pointer"
            >
              {loading ? (
                <>
                  <Loader2 className="size-4 animate-spin" />
                  <span>{t.common.loading}</span>
                </>
              ) : (
                <span>{t.auth.loginButton}</span>
              )}
            </button>
          </form>

          <button
            type="button"
            onClick={handleGithubOAuth}
            disabled={oauthLoading || loading}
            className="mt-3 flex h-11 w-full items-center justify-center gap-2 rounded-full border border-[var(--border-hairline)] bg-white/[0.04] text-[13px] font-semibold text-[var(--text-primary)] hover:bg-white/[0.08] transition-colors disabled:opacity-50 cursor-pointer"
          >
            {oauthLoading ? <Loader2 className="size-4 animate-spin" /> : <GithubIcon size={16} />}
            <span>{locale === "fa" ? "ورود با GitHub" : "Continue with GitHub"}</span>
          </button>

          <div className="mt-auto pt-6 flex flex-col items-center gap-2.5 text-[12.5px]">
            <button
              type="button"
              onClick={() => {
                setShowForgotModal(true);
                setForgotSuccess(false);
                setForgotError("");
              }}
              className="font-medium text-[var(--text-secondary)] hover:text-white transition-colors cursor-pointer"
            >
              {locale === "fa" ? "فراموشی رمز عبور؟" : "Forgot password?"}
            </button>
            <p className="text-[var(--text-muted)]">
              {t.auth.noAccount}{" "}
              <Link href="/register" className="font-semibold text-[#f16001] hover:text-white">
                {t.auth.createAccountLink}
              </Link>
            </p>
          </div>
        </section>
      </div>

      {/* ======================================================
          DESKTOP LAYOUT (>= lg): Split-Screen Matching Reference Image 2
          in Midnight Obsidian + Sapphire Ice Dashboard Palette
          ====================================================== */}
      <div className="fd-ambient-backdrop relative hidden min-h-screen w-full items-center justify-center px-8 py-10 lg:flex">
        <div className="fixed top-6 end-6 z-20">
          <LanguageToggle />
        </div>

        <div className="grid w-full max-w-[1060px] grid-cols-12 items-center gap-12">
          {/* Left Visual Showcase Card (Squircle R = 32px, Branding Orange + Black Palette) */}
          <section className="fd-shell relative col-span-5 flex min-h-[600px] flex-col justify-between overflow-hidden border border-[var(--border-hairline)] bg-[#000000] p-7 shadow-[0_32px_90px_-24px_rgba(0,0,0,0.92)]">
            <img
              src="/images/fd-auth-orange.jpg"
              alt=""
              aria-hidden="true"
              className="pointer-events-none absolute inset-0 size-full object-cover object-center"
            />
            <div
              aria-hidden="true"
              className="pointer-events-none absolute inset-0 bg-gradient-to-t from-black/75 via-transparent to-black/25"
            />

            {/* Top Brand Mark (matches "Gen [AI]" minimal badge) */}
            <div className="relative z-10 flex items-center gap-2">
              <span className="text-[20px] font-semibold tracking-tight text-white">FlowDeck</span>
              <span className="fd-chip border border-white/35 bg-white/10 px-1.5 py-0.5 text-[10px] font-bold tracking-wider text-white backdrop-blur-md">
                PM
              </span>
            </div>

            <div className="relative z-10">
              <p className="text-[11px] text-white/60">
                {locale === "fa"
                  ? "فضای کاری یکپارچه مدیریت پروژه و تیم‌های مهندسی FlowDeck"
                  : "FlowDeck Engineering & Project Management Workspace"}
              </p>
            </div>
          </section>

          {/* Right Form Column */}
          <section className="col-span-7 flex flex-col justify-center">
            <div className="mx-auto w-full max-w-[400px]">
              {/* Display Heading */}
              <h1 className="text-[32px] font-semibold tracking-[-0.025em] leading-[1.2] text-[var(--text-primary)]">
                {locale === "fa"
                  ? "وارد فضای کاری خود شوید"
                  : "Sign in to Your Workspace"}
              </h1>

              {/* Back Button + Switch Auth Link Row */}
              <div className="mt-7 mb-5 flex items-center justify-between gap-3">
                <Link
                  href="/register"
                  aria-label={locale === "fa" ? "ساخت حساب" : "Create account"}
                  className="flex size-9 items-center justify-center rounded-full border border-[var(--border-hairline)] bg-white/[0.08] text-[var(--text-primary)] hover:bg-white/[0.14] transition-colors"
                >
                  <BackArrow size={15} />
                </Link>

                <div className="flex items-center gap-2.5 text-[12.5px]">
                  <span className="text-[var(--text-muted)]">{t.auth.noAccount}</span>
                  <Link
                    href="/register"
                    className="fd-chip border border-[var(--border-strong)] bg-white/[0.04] px-3 py-1 font-medium text-[var(--text-primary)] hover:bg-white/[0.1] transition-colors"
                  >
                    {locale === "fa" ? "ثبت‌نام" : "Sign up"}
                  </Link>
                </div>
              </div>

              {error && (
                <div className="mb-4 fd-control flex items-start gap-2 border border-rose-500/25 bg-rose-500/10 p-3 text-[12px] text-rose-300">
                  <AlertCircle className="size-4 shrink-0 mt-0.5 text-rose-400" />
                  <span>{error}</span>
                </div>
              )}

              <form onSubmit={handleLogin} noValidate className="space-y-3">
                <div>
                  <label htmlFor="desktop-email" className="sr-only">
                    {t.auth.emailLabel}
                  </label>
                  <input
                    id="desktop-email"
                    name="email"
                    type="email"
                    dir="ltr"
                    autoComplete="username email"
                    value={email}
                    onChange={(e) => {
                      setEmail(e.target.value);
                      if (error) setError("");
                    }}
                    placeholder={locale === "fa" ? "ایمیل (name@company.com)" : "Email address"}
                    autoFocus
                    required
                    className="fd-control h-[50px] w-full border border-[var(--border-hairline)] bg-[#141414]/95 px-4 text-left text-[13.5px] font-medium text-[var(--text-primary)] placeholder-[#646464] transition-all focus:border-[#e85002]/75 focus:bg-[#1a1a1a] focus:ring-2 focus:ring-[#e85002]/25 focus:outline-none"
                  />
                </div>

                <div className="relative" dir="ltr">
                  <label htmlFor="desktop-password" className="sr-only">
                    {t.auth.passwordLabel}
                  </label>
                  <input
                    id="desktop-password"
                    name="password"
                    type={showPassword ? "text" : "password"}
                    dir="ltr"
                    autoComplete="current-password"
                    value={password}
                    onChange={(e) => {
                      setPassword(e.target.value);
                      if (error) setError("");
                    }}
                    placeholder={locale === "fa" ? "رمز عبور" : "Password"}
                    required
                    className="fd-control h-[50px] w-full border border-[var(--border-hairline)] bg-[#141414]/95 pl-4 pr-20 text-left text-[13.5px] font-medium text-[var(--text-primary)] placeholder-[#646464] transition-all focus:border-[#e85002]/75 focus:bg-[#1a1a1a] focus:ring-2 focus:ring-[#e85002]/25 focus:outline-none"
                  />
                  <div className="absolute right-3 top-1/2 -translate-y-1/2 flex items-center gap-1">
                    <button
                      type="button"
                      onClick={() => setShowPassword((v) => !v)}
                      aria-label={showPassword ? "Hide password" : "Show password"}
                      className="p-1.5 text-[#6c778e] hover:text-white transition-colors cursor-pointer"
                    >
                      {showPassword ? <EyeOff size={15} /> : <Eye size={15} />}
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setShowForgotModal(true);
                        setForgotSuccess(false);
                        setForgotError("");
                      }}
                      title={locale === "fa" ? "فراموشی رمز عبور؟" : "Forgot password?"}
                      aria-label={locale === "fa" ? "فراموشی رمز عبور؟" : "Forgot password?"}
                      className="p-1.5 text-[#646464] hover:text-[#f16001] transition-colors cursor-pointer"
                    >
                      <HelpCircle size={15} />
                    </button>
                  </div>
                </div>

                {/* Full-width Pill CTA with Embedded Circular Trailing Arrow (Reference Image 2) */}
                <button
                  type="submit"
                  disabled={loading || oauthLoading}
                  className="fd-btn-ice relative mt-3 flex h-[52px] w-full items-center justify-center px-14 text-[14px] disabled:opacity-50 cursor-pointer"
                >
                  {loading ? (
                    <span className="inline-flex items-center gap-2">
                      <Loader2 className="size-4 animate-spin" />
                      <span>{t.common.loading}</span>
                    </span>
                  ) : (
                    <span>{t.auth.loginButton}</span>
                  )}
                  <span
                    aria-hidden="true"
                    className="absolute end-1.5 top-1/2 -translate-y-1/2 flex size-9 items-center justify-center rounded-full bg-[#090c13] text-[#e8f0ff] shadow-md"
                  >
                    <ForwardArrow size={15} />
                  </span>
                </button>
              </form>

              <div className="relative my-5 flex items-center gap-3 text-[11px] text-[var(--text-muted)]">
                <span className="h-px flex-1 bg-[var(--border-hairline)]" />
                <span>{locale === "fa" ? "یا ادامه با" : "or continue with"}</span>
                <span className="h-px flex-1 bg-[var(--border-hairline)]" />
              </div>

              <button
                type="button"
                onClick={handleGithubOAuth}
                disabled={oauthLoading || loading}
                className="fd-control flex h-11 w-full items-center justify-center gap-2.5 border border-[var(--border-hairline)] bg-white/[0.04] px-4 text-[13px] font-semibold text-[var(--text-primary)] transition-all hover:border-[var(--border-strong)] hover:bg-white/[0.08] disabled:opacity-50 cursor-pointer"
              >
                {oauthLoading ? <Loader2 className="size-4 animate-spin" /> : <GithubIcon size={17} />}
                <span>{locale === "fa" ? "ورود با GitHub" : "Continue with GitHub"}</span>
              </button>

              <p className="mt-6 text-[11px] leading-relaxed text-[var(--text-muted)]">
                {locale === "fa"
                  ? "با ورود به سامانه، قوانین استفاده و سیاست حفظ حریم خصوصی FlowDeck را می‌پذیرید."
                  : "By signing in, you agree to FlowDeck's Terms of Service and Privacy Policy."}
              </p>
            </div>
          </section>
        </div>
      </div>

      {/* Forgot Password Modal */}
      {mounted &&
        showForgotModal &&
        createPortal(
          <div
            className="fixed inset-0 z-[100] flex items-center justify-center bg-black/75 backdrop-blur-md p-4"
            onClick={() => !forgotLoading && setShowForgotModal(false)}
          >
            <div
              className="fd-card w-full max-w-[400px] border border-[var(--border-strong)] p-6 shadow-2xl"
              onClick={(e) => e.stopPropagation()}
              dir={dir}
            >
              <div className="mb-3 flex items-center gap-2 text-white">
                <Lock className="size-4 text-[#f16001]" />
                <h2 className="text-[16px] font-bold">
                  {locale === "fa" ? "بازیابی رمز عبور" : "Reset password"}
                </h2>
              </div>

              {forgotSuccess ? (
                <div className="space-y-4">
                  <div className="fd-control flex items-start gap-2 border border-emerald-500/25 bg-emerald-500/10 p-3 text-[12px] text-emerald-300">
                    <CheckCircle2 className="size-4 shrink-0 mt-0.5" />
                    <span>
                      {locale === "fa"
                        ? "لینک بازیابی رمز عبور به ایمیل شما ارسال شد."
                        : "Password reset link has been sent to your email."}
                    </span>
                  </div>
                  <button
                    type="button"
                    className="fd-btn-glass w-full py-2 text-[12px] cursor-pointer"
                    onClick={() => setShowForgotModal(false)}
                  >
                    {locale === "fa" ? "بستن" : "Close"}
                  </button>
                </div>
              ) : (
                <form onSubmit={handleForgotPassword} noValidate className="space-y-4">
                  <p className="text-[12px] text-[var(--text-muted)] leading-relaxed">
                    {locale === "fa"
                      ? "ایمیل حساب خود را وارد کنید تا لینک بازیابی ارسال شود."
                      : "Enter your account email to receive a reset link."}
                  </p>
                  {forgotError && (
                    <div className="fd-control flex items-start gap-2 border border-rose-500/25 bg-rose-500/10 p-2.5 text-[12px] text-rose-300">
                      <AlertCircle className="size-4 shrink-0 mt-0.5" />
                      <span>{forgotError}</span>
                    </div>
                  )}
                  <input
                    type="email"
                    dir="ltr"
                    value={forgotEmail}
                    onChange={(e) => setForgotEmail(e.target.value)}
                    placeholder="name@company.com"
                    autoFocus
                    required
                    className="fd-control h-11 w-full border border-[var(--border-hairline)] bg-[var(--bg-recessed)] px-3.5 text-left text-[13px] text-white placeholder-[#646464] focus:border-[#e85002]/75 focus:ring-2 focus:ring-[#e85002]/25 focus:outline-none"
                  />
                  <div className="flex items-center gap-2 pt-1">
                    <button
                      type="submit"
                      disabled={forgotLoading}
                      className="fd-btn-white flex-1 py-2.5 text-[12px] disabled:opacity-50 cursor-pointer"
                    >
                      {forgotLoading
                        ? locale === "fa"
                          ? "در حال ارسال…"
                          : "Sending…"
                        : locale === "fa"
                          ? "ارسال لینک"
                          : "Send Link"}
                    </button>
                    <button
                      type="button"
                      onClick={() => setShowForgotModal(false)}
                      disabled={forgotLoading}
                      className="fd-btn-glass px-4 py-2.5 text-[12px] cursor-pointer"
                    >
                      {locale === "fa" ? "انصراف" : "Cancel"}
                    </button>
                  </div>
                </form>
              )}
            </div>
          </div>,
          document.body
        )}
    </main>
  );
}

export default function LoginPage() {
  return (
    <Suspense fallback={<FlowDeckLoader fullScreen />}>
      <LoginForm />
    </Suspense>
  );
}
