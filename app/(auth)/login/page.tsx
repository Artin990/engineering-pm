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

  const ArrowIcon = dir === "rtl" ? ArrowLeft : ArrowRight;

  return (
    <main
      dir={dir}
      className="relative flex min-h-screen w-full items-center justify-center px-4 py-10 sm:px-6"
      style={{
        background:
          "radial-gradient(50% 45% at 78% 14%, rgba(245, 184, 65, 0.11) 0%, transparent 70%), radial-gradient(48% 50% at 18% 88%, rgba(125, 156, 196, 0.1) 0%, transparent 70%), #050507",
      }}
    >
      {/* Top Language Pill */}
      <div className="fixed top-5 end-5 z-20">
        <LanguageToggle />
      </div>

      {/* Outer Frame (Nested radii: R_outer = 28px, padding = 10px, R_inner = 18px) */}
      <div className="fd-shell relative z-10 grid w-full max-w-[940px] grid-cols-1 gap-2.5 border border-white/[0.08] bg-[#0a0c10] p-2.5 shadow-[0_32px_90px_-30px_rgba(0,0,0,0.92)] lg:grid-cols-12">
        {/* Form Column */}
        <section className="flex flex-col justify-center rounded-[18px] bg-[#0d0f14] px-6 py-9 sm:px-10 sm:py-11 lg:col-span-7">
          <div className="mx-auto w-full max-w-[360px]">
            {/* Brand Header */}
            <div className="mb-7 flex items-center gap-3">
              <div
                className="flex size-10 shrink-0 items-center justify-center rounded-xl"
                style={{
                  background:
                    "radial-gradient(90% 90% at 30% 25%, rgba(245,184,65,0.28) 0%, rgba(16,18,24,0.96) 75%)",
                  border: "1px solid rgba(245,184,65,0.3)",
                }}
              >
                <img src="/flowdeck-mark.png" alt="FlowDeck" className="size-6 object-contain" />
              </div>
              <div>
                <p className="text-[15px] font-bold tracking-tight text-white leading-none">
                  FlowDeck
                </p>
                <p className="mt-1 text-[11px] text-[#767f8e] leading-none">
                  {locale === "fa" ? "فضای کاری مهندسی" : "Engineering Workspace"}
                </p>
              </div>
            </div>

            <div className="mb-6">
              <h1 className="text-[24px] font-semibold tracking-[-0.02em] text-white leading-snug">
                {locale === "fa" ? "ورود به حساب کاربری" : "Welcome back"}
              </h1>
              <p className="mt-1.5 text-[13px] text-[#7e8797]">
                {locale === "fa"
                  ? "برای ادامه مدیریت پروژه‌ها وارد حساب خود شوید."
                  : "Sign in to stay on track across your projects."}
              </p>
            </div>

            {/* GitHub OAuth */}
            <button
              type="button"
              onClick={handleGithubOAuth}
              disabled={oauthLoading || loading}
              className="flex h-11 w-full items-center justify-center gap-2.5 rounded-xl border border-white/[0.1] bg-white/[0.04] px-4 text-[13px] font-semibold text-[#f3f4f6] transition-all hover:border-white/20 hover:bg-white/[0.08] disabled:opacity-50 cursor-pointer"
            >
              {oauthLoading ? <Loader2 className="size-4 animate-spin" /> : <GithubIcon size={17} />}
              <span>{locale === "fa" ? "ورود با GitHub" : "Continue with GitHub"}</span>
            </button>

            <div className="relative my-5 flex items-center gap-3 text-[11px] text-[#6d7686]">
              <span className="h-px flex-1 bg-white/[0.07]" />
              <span>{locale === "fa" ? "یا با ایمیل" : "or with email"}</span>
              <span className="h-px flex-1 bg-white/[0.07]" />
            </div>

            {error && (
              <div className="mb-4 flex items-start gap-2 rounded-xl border border-rose-500/25 bg-rose-500/10 p-3 text-[12px] text-rose-300">
                <AlertCircle className="size-4 shrink-0 mt-0.5 text-rose-400" />
                <span>{error}</span>
              </div>
            )}

            <form onSubmit={handleLogin} noValidate className="space-y-4">
              <div>
                <label
                  htmlFor="email"
                  className="mb-1.5 block text-[12px] font-medium text-[#b7beca]"
                >
                  {t.auth.emailLabel}
                </label>
                <div className="relative" dir="ltr">
                  <Mail className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 size-4 text-[#6d7686]" />
                  <input
                    id="email"
                    name="email"
                    type="email"
                    dir="ltr"
                    autoComplete="username email"
                    value={email}
                    onChange={(e) => {
                      setEmail(e.target.value);
                      if (error) setError("");
                    }}
                    placeholder="name@company.com"
                    autoFocus
                    required
                    className="h-11 w-full rounded-xl border border-white/[0.09] bg-[#13161d] pl-10 pr-3.5 text-left text-[13px] font-medium text-white placeholder-[#5c6472] transition-colors focus:border-[#f5b841]/60 focus:ring-1 focus:ring-[#f5b841]/40 focus:outline-none"
                  />
                </div>
              </div>

              <div>
                <div className="mb-1.5 flex items-center justify-between">
                  <label
                    htmlFor="password"
                    className="block text-[12px] font-medium text-[#b7beca]"
                  >
                    {t.auth.passwordLabel}
                  </label>
                  <button
                    type="button"
                    onClick={() => {
                      setShowForgotModal(true);
                      setForgotSuccess(false);
                      setForgotError("");
                    }}
                    className="text-[11px] font-medium text-[#f5b841] hover:text-[#ffcb63] transition-colors cursor-pointer"
                  >
                    {locale === "fa" ? "فراموشی رمز؟" : "Forgot password?"}
                  </button>
                </div>
                <div className="relative" dir="ltr">
                  <Lock className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 size-4 text-[#6d7686]" />
                  <input
                    id="password"
                    name="password"
                    type={showPassword ? "text" : "password"}
                    dir="ltr"
                    autoComplete="current-password"
                    value={password}
                    onChange={(e) => {
                      setPassword(e.target.value);
                      if (error) setError("");
                    }}
                    placeholder="••••••••"
                    required
                    className="h-11 w-full rounded-xl border border-white/[0.09] bg-[#13161d] pl-10 pr-10 text-left text-[13px] font-medium text-white placeholder-[#5c6472] transition-colors focus:border-[#f5b841]/60 focus:ring-1 focus:ring-[#f5b841]/40 focus:outline-none"
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword((v) => !v)}
                    aria-label={
                      showPassword
                        ? locale === "fa"
                          ? "مخفی کردن رمز"
                          : "Hide password"
                        : locale === "fa"
                          ? "نمایش رمز"
                          : "Show password"
                    }
                    className="absolute right-3 top-1/2 -translate-y-1/2 p-1 text-[#6d7686] hover:text-white transition-colors cursor-pointer"
                  >
                    {showPassword ? <EyeOff size={15} /> : <Eye size={15} />}
                  </button>
                </div>
              </div>

              <label className="flex w-fit items-center gap-2 text-[12px] text-[#8d96a6] cursor-pointer select-none">
                <input
                  type="checkbox"
                  name="remember"
                  defaultChecked
                  className="size-4 rounded border-white/15 bg-[#13161d] accent-[#f5b841]"
                />
                <span>{locale === "fa" ? "مرا به خاطر بسپار" : "Remember me"}</span>
              </label>

              <button
                type="submit"
                disabled={loading || oauthLoading}
                className="flex h-11 w-full items-center justify-center gap-2 rounded-full bg-white text-[13px] font-bold text-[#0b0d12] shadow-[0_12px_30px_-14px_rgba(255,255,255,0.45)] transition-all hover:bg-[#eef0f3] active:scale-[0.985] disabled:opacity-50 cursor-pointer"
              >
                {loading ? (
                  <>
                    <Loader2 className="size-4 animate-spin" />
                    <span>{t.common.loading}</span>
                  </>
                ) : (
                  <>
                    <span>{t.auth.loginButton}</span>
                    <ArrowIcon size={15} />
                  </>
                )}
              </button>
            </form>

            <p className="mt-6 text-center text-[12px] text-[#767f8e]">
              {t.auth.noAccount}{" "}
              <Link
                href="/register"
                className="font-semibold text-white hover:text-[#f5b841] transition-colors"
              >
                {t.auth.createAccountLink}
              </Link>
            </p>
          </div>
        </section>

        {/* Visual Atmosphere Panel (Nested rounded-[18px] inside p-2.5 outer frame) */}
        <section
          className="relative hidden flex-col justify-between overflow-hidden rounded-[18px] border border-white/[0.1] p-8 lg:col-span-5 lg:flex"
          style={{
            background:
              "radial-gradient(75% 60% at 80% 18%, rgba(255, 224, 140, 0.85) 0%, rgba(226, 138, 18, 0.55) 28%, rgba(44, 22, 6, 0.35) 55%, transparent 78%), radial-gradient(80% 70% at 18% 92%, rgba(125, 156, 196, 0.3) 0%, transparent 65%), #090b0f",
          }}
        >
          {/* Subtle vertical frosted glass slats */}
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-y-0 start-8 w-14 opacity-20"
            style={{
              background:
                "repeating-linear-gradient(90deg, rgba(255,255,255,0.3) 0px, rgba(255,255,255,0.3) 2px, transparent 2px, transparent 6px)",
            }}
          />

          <div className="relative z-10 flex items-center justify-between">
            <span className="inline-flex items-center gap-1.5 rounded-full border border-white/20 bg-black/35 px-3 py-1 text-[11px] font-medium text-white backdrop-blur-md">
              <span className="size-1.5 rounded-full bg-[#f5b841]" />
              {locale === "fa" ? "نسخه زنده" : "Live Workspace"}
            </span>
          </div>

          <div className="relative z-10 space-y-3 text-start">
            <h2 className="text-[28px] font-light leading-[1.25] tracking-[-0.02em] text-white">
              {locale === "fa"
                ? "همه پروژه‌ها، در یک مسیر شفاف."
                : "Stay on track across every sprint."}
            </h2>
            <p className="text-[13px] leading-relaxed text-white/75">
              {locale === "fa"
                ? "مدیریت اسپرینت‌ها، بورد تسک‌ها، اتصال مستقیم به گیت‌هاب و هماهنگی تیمی در یک فضای آرام و متمرکز."
                : "Sprint boards, GitHub sync, analytics, and team chat unified in one focused obsidian workspace."}
            </p>
          </div>

          <div className="relative z-10 flex items-center justify-between border-t border-white/15 pt-4 text-[11px] text-white/65">
            <span>FlowDeck</span>
            <span className="font-mono">v1.0</span>
          </div>
        </section>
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
              className="fd-card w-full max-w-[400px] border border-white/12 p-6 shadow-2xl"
              onClick={(e) => e.stopPropagation()}
              dir={dir}
            >
              <div className="mb-3 flex items-center gap-2 text-white">
                <Lock className="size-4 text-[#f5b841]" />
                <h2 className="text-[16px] font-bold">
                  {locale === "fa" ? "بازیابی رمز عبور" : "Reset password"}
                </h2>
              </div>

              {forgotSuccess ? (
                <div className="space-y-4">
                  <div className="flex items-start gap-2 rounded-xl border border-emerald-500/25 bg-emerald-500/10 p-3 text-[12px] text-emerald-300">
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
                  <p className="text-[12px] text-[#7e8797] leading-relaxed">
                    {locale === "fa"
                      ? "ایمیل حساب خود را وارد کنید تا لینک بازیابی ارسال شود."
                      : "Enter your account email to receive a reset link."}
                  </p>
                  {forgotError && (
                    <div className="flex items-start gap-2 rounded-xl border border-rose-500/25 bg-rose-500/10 p-2.5 text-[12px] text-rose-300">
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
                    className="h-11 w-full rounded-xl border border-white/[0.09] bg-[#13161d] px-3.5 text-left text-[13px] text-white placeholder-[#5c6472] focus:border-[#f5b841]/60 focus:ring-1 focus:ring-[#f5b841]/40 focus:outline-none"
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
