import { createClient } from "@/lib/supabase/server";
import type { User } from "@supabase/supabase-js";

export type SessionResult = {
  user: User;
  profileId: string;
};

export class AuthError extends Error {
  readonly status: number;
  constructor(message: string, status = 401) {
    super(message);
    this.name = "AuthError";
    this.status = status;
  }
}

/**
 * دریافت نشست کاربر فعلی — صرفاً از روی توکن تأییدشده Supabase Auth.
 * در صورت نبود نشست معتبر، AuthError(401) پرتاب می‌کند.
 */
export async function getSession(): Promise<SessionResult> {
  try {
    const supabase = await createClient();
    const {
      data: { user },
      error,
    } = await supabase.auth.getUser();

    if (!error && user) {
      return { user, profileId: user.id };
    }
  } catch {
    // خطای ارتباط با سرور احراز هویت سوپابیس
  }

  throw new AuthError("نشست معتبر نیست — لطفاً ابتدا وارد حساب کاربری خود شوید.", 401);
}

/** نشست اختیاری — اگر نبود null برمی‌گرداند. */
export async function getOptionalSession(): Promise<SessionResult | null> {
  try {
    return await getSession();
  } catch {
    return null;
  }
}
