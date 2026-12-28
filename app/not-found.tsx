/* eslint-disable @next/next/no-img-element */
import Link from "next/link";
import { Home, LayoutGrid } from "lucide-react";

export default function NotFound() {
  return (
    <div className="relative min-h-screen w-full flex flex-col items-center justify-center bg-[var(--bg-shell)] px-4 py-16 overflow-hidden">
      <div
        aria-hidden="true"
        className="pointer-events-none absolute -top-36 -end-36 h-96 w-96 rounded-full opacity-30 blur-3xl"
        style={{ background: "radial-gradient(circle, #6b8fd9 0%, transparent 70%)" }}
      />
      <div
        aria-hidden="true"
        className="pointer-events-none absolute -bottom-36 -start-36 h-96 w-96 rounded-full opacity-25 blur-3xl"
        style={{ background: "radial-gradient(circle, #6d849f 0%, transparent 70%)" }}
      />

      <div className="fd-card relative z-10 max-w-md w-full p-8 text-center space-y-6 border border-[var(--border-hairline)]">
        <div className="mx-auto flex size-14 items-center justify-center rounded-2xl border border-[#8fb0f4]/30 bg-[#8fb0f4]/12">
          <img
            src="/flowdeck-mark.png"
            alt="FlowDeck"
            className="size-9 object-contain dark:invert-0 invert"
          />
        </div>

        <div>
          <h1 className="text-7xl font-light tracking-[-0.04em] text-[var(--text-primary)] leading-none">
            404
          </h1>
          <h2 className="mt-3 text-[18px] font-semibold text-[var(--text-primary)]">
            صفحه مورد نظر یافت نشد
          </h2>
          <p className="mt-1.5 text-[13px] text-[var(--text-muted)] leading-relaxed">
            این مسیر در FlowDeck وجود ندارد یا جابه‌جا شده است.
          </p>
        </div>

        <div className="flex flex-col sm:flex-row items-center justify-center gap-2.5 pt-2">
          <Link
            href="/projects"
            className="fd-btn-white inline-flex w-full sm:w-auto items-center justify-center gap-2 px-5 py-2.5 text-[13px]"
          >
            <LayoutGrid className="size-4" />
            <span>داشبورد پروژه‌ها</span>
          </Link>
          <Link
            href="/"
            className="fd-btn-glass inline-flex w-full sm:w-auto items-center justify-center gap-2 px-5 py-2.5 text-[13px]"
          >
            <Home className="size-4" />
            <span>صفحه اصلی</span>
          </Link>
        </div>
      </div>
    </div>
  );
}
