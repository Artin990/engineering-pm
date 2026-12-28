import { Manrope, JetBrains_Mono } from "next/font/google";
import localFont from "next/font/local";

/**
 * English geometric neo-grotesk font (Manrope) — crisp SaaS headings & tabular numerals.
 */
export const manrope = Manrope({
  subsets: ["latin"],
  weight: ["300", "400", "500", "600", "700", "800"],
  variable: "--font-english",
  display: "swap",
});

/**
 * Persian Estedad static fonts bundled via next/font/local
 * (all 9 weights synced from Estedad/static).
 */
export const estedad = localFont({
  src: [
    { path: "../public/fonts/Estedad/Estedad-Thin.ttf", weight: "100", style: "normal" },
    { path: "../public/fonts/Estedad/Estedad-ExtraLight.ttf", weight: "200", style: "normal" },
    { path: "../public/fonts/Estedad/Estedad-Light.ttf", weight: "300", style: "normal" },
    { path: "../public/fonts/Estedad/Estedad-Regular.ttf", weight: "400", style: "normal" },
    { path: "../public/fonts/Estedad/Estedad-Medium.ttf", weight: "500", style: "normal" },
    { path: "../public/fonts/Estedad/Estedad-SemiBold.ttf", weight: "600", style: "normal" },
    { path: "../public/fonts/Estedad/Estedad-Bold.ttf", weight: "700", style: "normal" },
    { path: "../public/fonts/Estedad/Estedad-ExtraBold.ttf", weight: "800", style: "normal" },
    { path: "../public/fonts/Estedad/Estedad-Black.ttf", weight: "900", style: "normal" },
  ],
  variable: "--font-estedad",
  display: "swap",
});

export const jetbrainsMono = JetBrains_Mono({
  subsets: ["latin"],
  weight: ["400", "500", "600", "700"],
  variable: "--font-mono-code",
  display: "swap",
});
