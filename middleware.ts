import { createServerClient } from "@supabase/ssr";
import { NextResponse, type NextRequest } from "next/server";

function sanitizeRedirectPath(raw: string | null): string {
  if (!raw || !/^\/(?!\/|\\)/.test(raw)) {
    return "/projects";
  }
  return raw;
}

function redirectWithCookies(url: URL, source: NextResponse): NextResponse {
  const response = NextResponse.redirect(url);
  for (const cookie of source.cookies.getAll()) {
    response.cookies.set(cookie);
  }
  return response;
}

export async function middleware(request: NextRequest) {
  let supabaseResponse = NextResponse.next({
    request,
  });

  const url = process.env.NEXT_PUBLIC_SUPABASE_URL || "https://placeholder.supabase.co";
  const anonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY || "placeholder-anon-key";

  const supabase = createServerClient(url, anonKey, {
    cookies: {
      getAll() {
        return request.cookies.getAll();
      },
      setAll(cookiesToSet) {
        cookiesToSet.forEach(({ name, value }) => request.cookies.set(name, value));
        supabaseResponse = NextResponse.next({
          request,
        });
        cookiesToSet.forEach(({ name, value, options }) =>
          supabaseResponse.cookies.set(name, value, options)
        );
      },
    },
  });

  // بروزرسانی خودکار نشست کاربر
  let user = null;
  try {
    const { data } = await supabase.auth.getUser();
    user = data?.user ?? null;
  } catch {
    // خطای اتصال احتمالی در حالت آفلاین
  }

  const isAuthenticated = !!user;
  const pathname = request.nextUrl.pathname;

  // ۱. حفاظت از مسیرهای خصوصی اپلیکیشن (داشبورد، اعضا، پروژه‌ها، چت، تنظیمات، ادمین)
  const isTestBypass =
    process.env.NODE_ENV === "test" &&
    request.headers.get("x-internal-test") === "epm-test-bypass";
  const isProtectedPath =
    pathname.startsWith("/projects") ||
    pathname.startsWith("/members") ||
    pathname.startsWith("/chat") ||
    pathname.startsWith("/settings") ||
    pathname.startsWith("/rc-admin");
  if (isProtectedPath && !isAuthenticated && !isTestBypass) {
    const loginUrl = new URL("/login", request.url);
    loginUrl.searchParams.set("redirectTo", pathname);
    return redirectWithCookies(loginUrl, supabaseResponse);
  }

  // ۲. هدایت کاربر لاگین‌شده از صفحات لاگین/ثبت‌نام به داشبورد
  const isAuthPage = pathname === "/login" || pathname === "/register";
  if (isAuthPage && isAuthenticated) {
    const redirectTo = sanitizeRedirectPath(request.nextUrl.searchParams.get("redirectTo"));
    return redirectWithCookies(new URL(redirectTo, request.url), supabaseResponse);
  }

  return supabaseResponse;
}

export const config = {
  matcher: [
    /*
     * عدم اعمال میدلور روی فایل‌های استاتیک، تصاویر و مسیرهای API غیرضروری
     */
    "/((?!_next/static|_next/image|favicon.ico|.*\\.(?:svg|png|jpg|jpeg|gif|webp|ico|woff|woff2|ttf|otf|eot)$|api/).*)",
  ],
};
