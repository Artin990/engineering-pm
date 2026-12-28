/* eslint-disable @next/next/no-img-element */
"use client";

const INLINE_FLOWDECK_LOGO_WEBP =
  "data:image/webp;base64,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";

interface FlowDeckLoaderProps {
  fullScreen?: boolean;
  size?: "sm" | "md";
  className?: string;
}

export function FlowDeckLoader({
  fullScreen = false,
  size = "md",
  className = "",
}: FlowDeckLoaderProps) {
  const logoSize = size === "sm" ? "size-9" : "size-12";
  const dim = size === "sm" ? 36 : 48;
  const barH = size === "sm" ? "h-4" : "h-5";

  return (
    <div
      role="status"
      aria-label="Loading FlowDeck"
      className={`flex flex-col items-center justify-center ${
        fullScreen ? "min-h-screen w-full bg-[var(--bg-shell)]" : "min-h-[50vh] w-full"
      } ${className}`}
    >
      <img
        src={INLINE_FLOWDECK_LOGO_WEBP}
        width={dim}
        height={dim}
        loading="eager"
        decoding="sync"
        alt="FlowDeck"
        className={`${logoSize} object-contain dark:invert-0 invert`}
      />
      <div className="mt-3.5 flex items-end gap-1.5" aria-hidden="true">
        <span
          className={`fd-bar w-1 ${barH} rounded-full bg-white/90 dark:bg-white/90`}
          style={{ animationDelay: "0ms" }}
        />
        <span
          className={`fd-bar w-1 ${barH} rounded-full bg-[#e85002]`}
          style={{ animationDelay: "160ms" }}
        />
        <span
          className={`fd-bar w-1 ${barH} rounded-full bg-white/90 dark:bg-white/90`}
          style={{ animationDelay: "320ms" }}
        />
      </div>
    </div>
  );
}
