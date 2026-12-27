"use client";

import { create } from "zustand";

export interface RippleState {
  id: number;
  kind: "theme" | "lang";
  accent: "gold" | "steel";
}

interface TransitionStore {
  ripple: RippleState | null;
  triggerRipple: (kind: "theme" | "lang", onMidpoint: () => void) => void;
}

let swapTimer: ReturnType<typeof setTimeout> | null = null;
let endTimer: ReturnType<typeof setTimeout> | null = null;

export const useTransitionStore = create<TransitionStore>((set) => ({
  ripple: null,
  triggerRipple: (kind, onMidpoint) => {
    if (typeof window === "undefined") {
      onMidpoint();
      return;
    }

    const reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    if (reduced) {
      onMidpoint();
      return;
    }

    if (swapTimer) clearTimeout(swapTimer);
    if (endTimer) clearTimeout(endTimer);

    set({
      ripple: {
        id: Date.now(),
        kind,
        accent: kind === "theme" ? "gold" : "steel",
      },
    });

    // Execute state flip right when center radial wave covers viewport
    swapTimer = setTimeout(() => {
      onMidpoint();
    }, 280);

    // Cleanly remove overlay after wave completes
    endTimer = setTimeout(() => {
      set({ ripple: null });
    }, 700);
  },
}));
