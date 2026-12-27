"use client";

import React, { useEffect, useState } from "react";
import { createPortal } from "react-dom";
import { useTransitionStore } from "@/lib/transition-store";

/**
 * Center-origin radial wave transition overlay for Theme and Language switches.
 * Expands smoothly from the center of the viewport, flips state at peak cover, then dissipates.
 */
export function RippleTransitionOverlay() {
  const ripple = useTransitionStore((s) => s.ripple);
  const [mounted, setMounted] = useState(false);

  useEffect(() => {
    setMounted(true);
  }, []);

  if (!mounted || !ripple) return null;

  const isGold = ripple.accent === "gold";
  const ringBorder = isGold ? "rgba(245, 184, 65, 0.45)" : "rgba(157, 176, 199, 0.45)";
  const coreGlow = isGold
    ? "radial-gradient(circle, rgba(245, 184, 65, 0.22) 0%, rgba(12, 14, 19, 0.96) 38%, rgba(5, 5, 7, 0.99) 75%)"
    : "radial-gradient(circle, rgba(157, 176, 199, 0.24) 0%, rgba(12, 14, 19, 0.96) 38%, rgba(5, 5, 7, 0.99) 75%)";

  return createPortal(
    <div
      key={ripple.id}
      aria-hidden="true"
      className="pointer-events-none fixed inset-0 z-[250] flex items-center justify-center overflow-hidden"
    >
      <div
        className="fd-center-wave size-[160vmax] rounded-full will-change-transform"
        style={{
          background: coreGlow,
          boxShadow: `inset 0 0 0 2px ${ringBorder}, 0 0 90px ${ringBorder}`,
        }}
      />
    </div>,
    document.body
  );
}
