import { Plus_Jakarta_Sans, JetBrains_Mono } from "next/font/google";

/**
 * English geometric grotesk font (matches the crisp reference dashboard).
 * Paired with local Estedad static fonts loaded via @font-face in globals.css for Persian.
 */
export const plusJakartaSans = Plus_Jakarta_Sans({
  subsets: ["latin"],
  weight: ["300", "400", "500", "600", "700", "800"],
  variable: "--font-english",
  display: "swap",
});

export const jetbrainsMono = JetBrains_Mono({
  subsets: ["latin"],
  weight: ["400", "500", "600", "700"],
  variable: "--font-mono-code",
  display: "swap",
});
