/* eslint-disable @next/next/no-img-element */
"use client";

import { Suspense, useState, useEffect } from "react";
import { createPortal } from "react-dom";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { Eye, EyeOff, Mail, Lock, AlertCircle, Loader2, CheckCircle2, Sparkles } from "lucide-react";
import { GithubIcon } from "@/components/ui/github-icon";
import { Input } from "@/components/ui/input";
import { ThemeToggle } from "@/components/theme-toggle";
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
        let msg = "خطا در ورود به حساب کاربری.";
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
      setForgotError("لطفاً ایمیل خود را وارد نمایید.");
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
      setForgotError("خطا در ارسال ایمیل بازیابی رمز عبور.");
    } finally {
      setForgotLoading(false);
    }
  };

  return (
    <main
      className="relative flex min-h-screen w-full items-center justify-center bg-[var(--bg-shell)] p-4 sm:p-6 overflow-hidden"
      dir={dir}
    >
      {/* Ambient spotlight glows matching the dashboard reference */}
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

      {/* Top controls */}
      <div className="fixed top-5 start-5 z-20 flex items-center gap-2">
        <LanguageToggle />
        <ThemeToggle />
      </div>

      <div className="fd-shell relative z-10 grid w-full max-w-[980px] grid-cols-1 overflow-hidden border border-[var(--border-hairline)] bg-[var(--bg-card)] shadow-[0_32px_90px_-30px_rgba(0,0,0,0.85)] lg:grid-cols-12">
        {/* Visual Atmosphere Panel (matches glowing gold/steel reference cards) */}
        <section className="fd-card-gold relative hidden flex-col justify-between p-9 lg:col-span-5 lg:flex rounded-none border-0">
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-y-0 end-10 w-16 opacity-20"
            style={{
              background:
                "repeating-linear-gradient(90deg, rgba(255,255,255,0.28) 0px, rgba(255,255,255,0.28) 2px, transparent 2px, transparent 7px)",
            }}
          />

          <div className="relative z-10 flex items-center gap-3">
            <div className="flex size-10 items-center justify-center rounded-xl border border-white/25 bg-black/35 backdrop-blur-md">
              <img
                src="/flowdeck-mark.png"
                alt="FlowDeck"
                className="size-6 object-contain"
              />
            </div>
            <span className="text-[18px] font-bold tracking-tight text-white">FlowDeck</span>
          </div>

          <div className="relative z-10 space-y-4">
            <span className="inline-flex items-center gap-1.5 rounded-full border border-white/25 bg-black/25 px-3 py-1 text-[11px] font-semibold text-white backdrop-blur-md">
              <Sparkles size={12} />
              {locale === "fa" ? "مدیریت هوشمند مهندسی" : "Engineering Intelligence"}
            </span>
            <h2 className="text-[30px] font-light leading-[1.2] tracking-[-0.02em] text-white">
              {locale === "fa"
                ? "همه پروژه‌ها، در یک مسیر شفاف."
                : "Stay on track across every sprint."}
            </h2>
            <p className="text-[13px] leading-relaxed text-white/85">
              {locale === "fa"
                ? "پایش زنده اسپرینت‌ها، بورد تسک‌ها، اتصال مستقیم به گیت‌هاب و هماهنگی تیمی در یک فضای کاری یکپارچه."
                : "Real-time sprint tracking, Kanban boards, GitHub sync, and team messaging inside one calm workspace."}
            </p>
          </div>

          <div className="relative z-10 flex items-center justify-between text-[11px] text-white/80">
            <span>FlowDeck Workspace</span>
            <span className="font-mono">v1.0</span>
          </div>
        </section>

        {/* Auth Form Column */}
        <section className="flex flex-col justify-center p-6 sm:p-10 lg:col-span-7 bg-[var(--bg-card)]">
          <div className="mx-auto w-full max-w-sm">
            {/* Mobile logo */}
            <div className="mb-6 flex items-center gap-2.5 lg:hidden">
              <div className="fd-control flex size-9 items-center justify-center border border-[#f5b841]/30 bg-[#f5b841]/10">
                <img
                  src="/flowdeck-mark.png"
                  alt="FlowDeck"
                  className="size-6 object-contain dark:invert-0 invert"
                />
              </div>
              <span className="text-[16px] font-bold text-[var(--text-primary)]">FlowDeck</span>
            </div>

            <div className="mb-6">
              <h1 className="text-[24px] font-semibold tracking-[-0.02em] text-[var(--text-primary)]">
                {t.auth.loginTitle}
              </h1>
              <p className="mt-1 text-[13px] text-[var(--text-muted)]">
                {t.auth.loginSubtitle}
              </p>
            </div>

            {/* GitHub OAuth Button */}
            <button
              type="button"
              onClick={handleGithubOAuth}
              disabled={oauthLoading || loading}
              className="fd-btn-glass flex w-full items-center justify-center gap-2.5 py-2.5 text-[13px] cursor-pointer disabled:opacity-50"
            >
              {oauthLoading ? <Loader2 className="size-4 animate-spin" /> : <GithubIcon size={17} />}
              <span>{locale === "fa" ? "ورود با حساب GitHub" : "Continue with GitHub"}</span>
            </button>

            <div className="relative my-5 text-center text-[11px] text-[var(--text-muted)]">
              <div className="absolute inset-0 flex items-center">
                <span className="w-full border-t border-[var(--border-hairline)]" />
              </div>
              <span className="relative bg-[var(--bg-card)] px-3">
                {locale === "fa" ? "یا با ایمیل و رمز عبور" : "Or with email & password"}
              </span>
            </div>

            {error && (
              <div className="mb-4 fd-control flex items-start gap-2 bg-rose-500/10 border border-rose-500/25 p-3 text-[12px] text-rose-400">
                <AlertCircle className="size-4 shrink-0 mt-0.5" />
                <span>{error}</span>
              </div>
            )}

            <form onSubmit={handleLogin} noValidate className="space-y-4">
              <div>
                <label
                  htmlFor="email"
                  className="block text-[12px] font-medium text-[var(--text-secondary)] mb-1.5"
                >
                  {t.auth.emailLabel}
                </label>
                <div className="relative">
                  <Mail className="pointer-events-none absolute end-3 top-1/2 -translate-y-1/2 size-4 text-[var(--text-muted)]" />
                  <Input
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
                    placeholder={t.auth.emailPlaceholder}
                    className="fd-control pe-9 bg-[var(--bg-recessed)] border-[var(--border-hairline)] focus-visible:ring-[#f5b841]"
                    autoFocus
                    required
                  />
                </div>
              </div>

              <div>
                <div className="flex items-center justify-between mb-1.5">
                  <label
                    htmlFor="password"
                    className="block text-[12px] font-medium text-[var(--text-secondary)]"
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
                    className="text-[11px] font-medium text-[#f5b841] hover:underline cursor-pointer"
                  >
                    {locale === "fa" ? "فراموشی رمز؟" : "Forgot password?"}
                  </button>
                </div>
                <div className="relative">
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
                    className="absolute end-3 top-1/2 -translate-y-1/2 text-[var(--text-muted)] hover:text-[var(--text-primary)] cursor-pointer"
                  >
                    {showPassword ? <EyeOff size={16} /> : <Eye size={16} />}
                  </button>
                  <Input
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
                    placeholder={t.auth.passwordPlaceholder}
                    className="fd-control pe-9 bg-[var(--bg-recessed)] border-[var(--border-hairline)] focus-visible:ring-[#f5b841]"
                    required
                  />
                </div>
              </div>

              <div className="flex items-center gap-2">
                <input
                  type="checkbox"
                  id="remember"
                  name="remember"
                  defaultChecked
                  className="size-4 rounded border-[var(--border-hairline)] accent-[#f5b841]"
                />
                <label
                  htmlFor="remember"
                  className="text-[12px] text-[var(--text-muted)] cursor-pointer select-none"
                >
                  {locale === "fa" ? "مرا به خاطر بسپار" : "Remember me"}
                </label>
              </div>

              <button
                type="submit"
                disabled={loading || oauthLoading}
                className="fd-btn-white mt-2 flex w-full items-center justify-center gap-2 py-2.5 text-[13px] disabled:opacity-50 cursor-pointer"
              >
                {loading ? (
                  <>
                    <Loader2 className="size-4 animate-spin" />
                    <span>{t.common.loading}</span>
                  </>
                ) : (
                  t.auth.loginButton
                )}
              </button>
            </form>

            <p className="mt-6 text-center text-[12px] text-[var(--text-muted)]">
              {t.auth.noAccount}{" "}
              <Link href="/register" className="font-semibold text-[var(--text-primary)] hover:text-[#f5b841] transition-colors">
                {t.auth.createAccountLink}
              </Link>
            </p>
          </div>
        </section>
      </div>

      {/* Forgot Password Modal (Portaled) */}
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
              <div className="flex items-center gap-2 mb-3 text-[var(--text-primary)]">
                <Lock className="size-4 text-[#f5b841]" />
                <h2 className="text-[16px] font-bold">
                  {locale === "fa" ? "بازیابی رمز عبور" : "Reset password"}
                </h2>
              </div>

              {forgotSuccess ? (
                <div className="space-y-4">
                  <div className="fd-control flex items-start gap-2 bg-emerald-500/10 border border-emerald-500/25 p-3 text-[12px] text-emerald-400">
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
                    <div className="fd-control flex items-start gap-2 bg-rose-500/10 border border-rose-500/25 p-2.5 text-[12px] text-rose-400">
                      <AlertCircle className="size-4 shrink-0 mt-0.5" />
                      <span>{forgotError}</span>
                    </div>
                  )}
                  <Input
                    type="email"
                    dir="ltr"
                    value={forgotEmail}
                    onChange={(e) => setForgotEmail(e.target.value)}
                    placeholder="name@company.com"
                    className="fd-control bg-[var(--bg-recessed)] border-[var(--border-hairline)]"
                    autoFocus
                    required
                  />
                  <div className="flex items-center gap-2 pt-1">
                    <button
                      type="submit"
                      disabled={forgotLoading}
                      className="fd-btn-white flex-1 py-2 text-[12px] disabled:opacity-50 cursor-pointer"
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
                      className="fd-btn-glass px-4 py-2 text-[12px] cursor-pointer"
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
