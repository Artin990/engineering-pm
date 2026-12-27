"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { ArrowLeft, BookOpen, ShieldCheck, Terminal } from "lucide-react";
import { Button } from "@/components/ui/button";

export default function SwaggerDocsPage() {
  const [loadError, setLoadError] = useState(false);

  useEffect(() => {
    // Dynamically inject Swagger UI CSS and JS
    const cssLink = document.createElement("link");
    cssLink.rel = "stylesheet";
    cssLink.href = "https://unpkg.com/swagger-ui-dist@5.18.2/swagger-ui.css";
    document.head.appendChild(cssLink);

    // Custom overrides for sleek dark/light theme with accessible dark-mode contrast
    const styleEl = document.createElement("style");
    styleEl.innerHTML = `
      .swagger-ui .topbar { display: none !important; }
      .swagger-ui { font-family: inherit !important; }
      .swagger-ui .info { margin: 24px 0 !important; }
      .swagger-ui .scheme-container { background: transparent !important; box-shadow: none !important; padding: 12px 0 !important; }
      .swagger-ui .opblock { border-radius: 12px !important; margin: 0 0 16px !important; box-shadow: 0 1px 3px rgba(0,0,0,0.05) !important; }
      .swagger-ui .opblock-summary { border-radius: 12px !important; }
      .swagger-ui .btn { border-radius: 8px !important; font-weight: 500 !important; }
      .swagger-ui input[type=text], .swagger-ui textarea { border-radius: 8px !important; }
      .swagger-ui select { border-radius: 8px !important; }

      /* Dark mode high-contrast overrides */
      html.dark .swagger-ui,
      html.dark .swagger-ui .info .title,
      html.dark .swagger-ui .info p,
      html.dark .swagger-ui .info li,
      html.dark .swagger-ui .info table,
      html.dark .swagger-ui .opblock-tag,
      html.dark .swagger-ui .opblock-tag a,
      html.dark .swagger-ui .opblock-tag span,
      html.dark .swagger-ui h1,
      html.dark .swagger-ui h2,
      html.dark .swagger-ui h3,
      html.dark .swagger-ui h4,
      html.dark .swagger-ui h5,
      html.dark .swagger-ui label,
      html.dark .swagger-ui .parameter__name,
      html.dark .swagger-ui .response-col_status,
      html.dark .swagger-ui .model-title,
      html.dark .swagger-ui .model,
      html.dark .swagger-ui section.models h4 {
        color: #f4f4f5 !important;
      }
      html.dark .swagger-ui .opblock-tag {
        border-bottom-color: #27272a !important;
      }
      html.dark .swagger-ui .opblock-tag small,
      html.dark .swagger-ui .opblock-description-wrapper p,
      html.dark .swagger-ui .opblock-summary-description,
      html.dark .swagger-ui .response-col_description,
      html.dark .swagger-ui .parameter__in,
      html.dark .swagger-ui table thead tr th,
      html.dark .swagger-ui table thead tr td,
      html.dark .swagger-ui .tab li button.tablinks {
        color: #a1a1aa !important;
      }
      html.dark .swagger-ui .opblock-summary-path,
      html.dark .swagger-ui .opblock-summary-path__deprecated {
        color: #e4e4e7 !important;
      }
      html.dark .swagger-ui .opblock-tag svg,
      html.dark .swagger-ui .opblock-summary-control svg,
      html.dark .swagger-ui .expand-operation svg,
      html.dark .swagger-ui .arrow {
        fill: #e4e4e7 !important;
      }
      html.dark .swagger-ui .opblock {
        background: #18181b !important;
        border-color: #27272a !important;
      }
      html.dark .swagger-ui .opblock .opblock-section-header {
        background: #27272a !important;
        color: #f4f4f5 !important;
      }
      html.dark .swagger-ui .opblock-body,
      html.dark .swagger-ui .responses-inner,
      html.dark .swagger-ui section.models {
        background: #09090b !important;
        border-color: #27272a !important;
      }
      html.dark .swagger-ui .btn {
        color: #f4f4f5 !important;
        border-color: #3f3f46 !important;
        background: #27272a !important;
      }
      html.dark .swagger-ui .btn.execute {
        background: #155dfc !important;
        border-color: #155dfc !important;
        color: #ffffff !important;
      }
      html.dark .swagger-ui input[type=text],
      html.dark .swagger-ui textarea,
      html.dark .swagger-ui select {
        background: #09090b !important;
        color: #f4f4f5 !important;
        border-color: #3f3f46 !important;
      }
      html.dark .swagger-ui .microlight,
      html.dark .swagger-ui pre {
        background: #09090b !important;
        color: #e4e4e7 !important;
        border: 1px solid #27272a !important;
      }
    `;
    document.head.appendChild(styleEl);

    const loadTimeout = setTimeout(() => {
      // @ts-expect-error SwaggerUIBundle is global
      if (!window.SwaggerUIBundle) {
        setLoadError(true);
      }
    }, 10000);

    const scriptBundle = document.createElement("script");
    scriptBundle.src = "https://unpkg.com/swagger-ui-dist@5.18.2/swagger-ui-bundle.js";
    scriptBundle.async = true;
    scriptBundle.onload = () => {
      clearTimeout(loadTimeout);
      // @ts-expect-error SwaggerUIBundle is global
      if (window.SwaggerUIBundle) {
        try {
          // @ts-expect-error SwaggerUIBundle is global
          window.SwaggerUIBundle({
            url: "/api/openapi.json",
            dom_id: "#swagger-ui-container",
            deepLinking: true,
            presets: [
              // @ts-expect-error SwaggerUIBundle is global
              window.SwaggerUIBundle.presets.apis,
            ],
            layout: "BaseLayout",
          });
        } catch {
          setLoadError(true);
        }
      }
    };
    scriptBundle.onerror = () => {
      clearTimeout(loadTimeout);
      setLoadError(true);
    };
    document.body.appendChild(scriptBundle);

    return () => {
      clearTimeout(loadTimeout);
      if (document.head.contains(cssLink)) document.head.removeChild(cssLink);
      if (document.head.contains(styleEl)) document.head.removeChild(styleEl);
      if (document.body.contains(scriptBundle)) document.body.removeChild(scriptBundle);
    };
  }, []);

  return (
    <div className="min-h-screen bg-background text-foreground flex flex-col" dir="ltr">
      {/* Top Header */}
      <header className="sticky top-0 z-50 border-b bg-card/95 backdrop-blur px-6 py-3 flex items-center justify-between">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-xl bg-primary/10 text-primary flex items-center justify-center font-bold">
            <Terminal className="w-5 h-5" />
          </div>
          <div>
            <div className="flex items-center gap-2">
              <h1 className="text-lg font-bold">FlowDeck API Docs</h1>
              <span className="px-2 py-0.5 text-xs font-semibold rounded-full bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 border border-emerald-500/20">
                v1.0.1 (OpenAPI 3.0)
              </span>
            </div>
            <p className="text-xs text-muted-foreground">
              مستندات تعاملی REST API پلتفرم مدیریت مهندسی
            </p>
          </div>
        </div>

        <div className="flex items-center gap-3">
          <Button variant="outline" size="sm" className="text-xs h-8" asChild>
            <Link href="/api/openapi.json" target="_blank">
              <BookOpen className="w-3.5 h-3.5 mr-1.5" />
              Raw OpenAPI JSON
            </Link>
          </Button>
          <Button size="sm" className="text-xs h-8" asChild>
            <Link href="/projects">
              <ArrowLeft className="w-3.5 h-3.5 mr-1.5" />
              بازگشت به داشبورد
            </Link>
          </Button>
        </div>
      </header>

      {/* Main Swagger UI Container */}
      <main className="flex-1 max-w-7xl w-full mx-auto p-6 md:p-8">
        <div className="mb-6 bg-card border rounded-2xl p-6 shadow-sm">
          <div className="flex flex-wrap items-center justify-between gap-4">
            <div>
              <h2 className="text-base font-semibold mb-1 flex items-center gap-2">
                <ShieldCheck className="w-4 h-4 text-primary" />
                احراز هویت و تست تعاملی (Interactive Testing)
              </h2>
              <p className="text-sm text-muted-foreground">
                برای تست اندپوینت‌های نیازمند احراز هویت، می‌توانید ابتدا در سامانه لاگین نموده یا از کوکی‌های سشن استفاده نمایید.
              </p>
            </div>
            <div className="flex items-center gap-2 text-xs font-mono bg-muted/60 px-3 py-1.5 rounded-lg border">
              <span className="w-2 h-2 rounded-full bg-emerald-500 animate-pulse" />
              Spec-Kit Standard: Active
            </div>
          </div>
        </div>

        {/* Swagger Root */}
        {loadError ? (
          <div className="bg-card border rounded-2xl p-6 text-sm text-destructive">
            بارگذاری Swagger UI از CDN با خطا مواجه شد. می‌توانید فایل خام OpenAPI را از لینک بالا مشاهده کنید.
          </div>
        ) : (
          <div id="swagger-ui-container" className="bg-card border rounded-2xl p-6 shadow-sm overflow-hidden" />
        )}
      </main>
    </div>
  );
}
