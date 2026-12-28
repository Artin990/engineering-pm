import type { Metadata } from "next";
import { ThemeProvider } from "next-themes";

import { manrope, estedad, jetbrainsMono } from "./fonts";
import "./globals.css";

import { RoleProvider } from "@/lib/role-context";
import { I18nProvider } from "@/lib/i18n/context";
import { RippleTransitionOverlay } from "@/components/ui/ripple-transition-overlay";

export const metadata: Metadata = {
  title: "FlowDeck — Engineering & Project Management",
  description: "سامانه یکپارچه مدیریت پروژه، مدیریت مهندسی و هوش گیت‌هاب FlowDeck",
  icons: {
    icon: "/flowdeck-icon.png",
    shortcut: "/flowdeck-icon.png",
    apple: "/flowdeck-icon.png",
  },
};

export default function RootLayout({
  children,
}: Readonly<{ children: React.ReactNode }>) {
  return (
    <html
      lang="fa"
      dir="rtl"
      className={`dark ${manrope.variable} ${estedad.variable} ${jetbrainsMono.variable}`}
      suppressHydrationWarning
    >
      <body className="antialiased bg-[var(--bg-shell)] text-[var(--text-primary)]">
        <ThemeProvider attribute="class" forcedTheme="dark" defaultTheme="dark" enableSystem={false}>
          <I18nProvider>
            <RoleProvider>
              {children}
              <RippleTransitionOverlay />
            </RoleProvider>
          </I18nProvider>
        </ThemeProvider>
      </body>
    </html>
  );
}
