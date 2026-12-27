import { NextResponse, type NextRequest } from "next/server";
import { and, desc, eq, or, ilike } from "drizzle-orm";
import { db } from "@/lib/db";
import { profiles, workspaces, workspaceMembers } from "@/lib/db/schema";
import { AuthError, getSession } from "@/lib/auth/session";
import { isUserAdminEmail } from "@/lib/auth/admin-check";

export const dynamic = "force-dynamic";

const UUID_REGEX = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const VALID_ROLES = new Set(["owner", "admin", "member", "viewer"]);

export async function GET() {
  try {
    const session = await getSession();
    const userEmail = session.user.email || "";
    const userId = session.profileId;
    const isAdmin = isUserAdminEmail(userEmail);

    let targetWorkspaceId: string | null = null;

    if (isAdmin) {
      const [adminWs] = await db
        .select({ id: workspaces.id })
        .from(workspaces)
        .where(
          or(
            eq(workspaces.ownerId, userId),
            ilike(workspaces.name, "%FlowDeck%")
          )
        )
        .limit(1);

      if (adminWs) {
        targetWorkspaceId = adminWs.id;
      }
    } else {
      const [userWs] = await db
        .select({ workspaceId: workspaceMembers.workspaceId })
        .from(workspaceMembers)
        .where(eq(workspaceMembers.userId, userId))
        .limit(1);

      if (userWs) {
        targetWorkspaceId = userWs.workspaceId;
      }
    }

    if (!targetWorkspaceId) {
      return NextResponse.json({ data: [] });
    }

    const membersList = await db
      .select({
        id: profiles.id,
        displayName: profiles.displayName,
        email: profiles.email,
        avatarUrl: profiles.avatarUrl,
        githubLogin: profiles.githubLogin,
        createdAt: profiles.createdAt,
        role: workspaceMembers.role,
        joinedAt: workspaceMembers.joinedAt,
      })
      .from(workspaceMembers)
      .innerJoin(profiles, eq(workspaceMembers.userId, profiles.id))
      .where(eq(workspaceMembers.workspaceId, targetWorkspaceId))
      .orderBy(desc(workspaceMembers.joinedAt));

    const uniqueMembers = Array.from(
      new Map(membersList.map((m) => [m.id, m])).values()
    );

    return NextResponse.json({ data: uniqueMembers });
  } catch (err) {
    if (err instanceof AuthError) {
      return NextResponse.json({ error: err.message }, { status: err.status });
    }
    console.warn("[members-api-error]", err);
    return NextResponse.json({ error: "خطا در دریافت لیست اعضا" }, { status: 500 });
  }
}

export async function POST(request: NextRequest) {
  try {
    const session = await getSession();
    const userEmail = session.user.email || "";
    const userId = session.profileId;
    const isAdmin = isUserAdminEmail(userEmail);

    if (!isAdmin) {
      return NextResponse.json({ error: "دسترسی غیرمجاز" }, { status: 403 });
    }

    let body: Record<string, unknown>;
    try {
      body = (await request.json()) as Record<string, unknown>;
    } catch {
      return NextResponse.json({ error: "فرمت JSON نامعتبر است." }, { status: 400 });
    }

    const displayName =
      (typeof body.displayName === "string" && body.displayName.trim()) ||
      (typeof body.name === "string" && body.name.trim()) ||
      "";
    const email = typeof body.email === "string" ? body.email.trim().toLowerCase() : "";
    const githubLogin = typeof body.githubLogin === "string" ? body.githubLogin.trim() || null : null;
    const rawRole = typeof body.role === "string" ? body.role : "member";
    const role = (VALID_ROLES.has(rawRole) ? rawRole : "member") as "owner" | "admin" | "member" | "viewer";

    if (!displayName && !email) {
      return NextResponse.json({ error: "نام یا ایمیل الزامی است." }, { status: 400 });
    }

    // یافتن پروفایل موجود با UUID معتبر یا ایمیل (profiles.id دارای FK به auth.users است)
    const rawId = typeof body.id === "string" ? body.id : "";
    let targetProfile = null;
    if (UUID_REGEX.test(rawId)) {
      const [found] = await db.select().from(profiles).where(eq(profiles.id, rawId)).limit(1);
      targetProfile = found ?? null;
    }
    if (!targetProfile && email) {
      const [found] = await db.select().from(profiles).where(ilike(profiles.email, email)).limit(1);
      targetProfile = found ?? null;
    }

    if (!targetProfile) {
      return NextResponse.json(
        { error: "کاربری با این ایمیل هنوز در سامانه ثبت‌نام نکرده است. لطفاً کد دعوت سازمان را برای او ارسال کنید." },
        { status: 404 }
      );
    }

    if (targetProfile.id === session.profileId && role !== "admin" && role !== "owner") {
      return NextResponse.json(
        { error: "مدیرعامل نمی‌تواند نقش مدیریتی خود را تنزل دهد." },
        { status: 400 }
      );
    }

    const [updated] = await db
      .update(profiles)
      .set({
        displayName: displayName || targetProfile.displayName,
        email: email || targetProfile.email,
        githubLogin: githubLogin !== null ? githubLogin : targetProfile.githubLogin,
        updatedAt: new Date(),
      })
      .where(eq(profiles.id, targetProfile.id))
      .returning();

    // اتصال یا بروزرسانی نقش در ورک‌اسپیس ادمین
    const [adminWs] = await db
      .select({ id: workspaces.id })
      .from(workspaces)
      .where(
        or(
          eq(workspaces.ownerId, userId),
          ilike(workspaces.name, "%FlowDeck%")
        )
      )
      .limit(1);

    if (adminWs && updated) {
      await db
        .insert(workspaceMembers)
        .values({
          workspaceId: adminWs.id,
          userId: updated.id,
          role,
        })
        .onConflictDoUpdate({
          target: [workspaceMembers.workspaceId, workspaceMembers.userId],
          set: { role, updatedAt: new Date() },
        });
    }

    return NextResponse.json({ data: { ...updated, role } }, { status: 200 });
  } catch (err: unknown) {
    if (err instanceof AuthError) {
      return NextResponse.json({ error: err.message }, { status: err.status });
    }
    console.error("[create-member-error]", err);
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "خطا در ذخیره عضو" },
      { status: 500 }
    );
  }
}

export async function DELETE(request: NextRequest) {
  try {
    const session = await getSession();
    if (!isUserAdminEmail(session.user.email)) {
      return NextResponse.json({ error: "دسترسی غیرمجاز" }, { status: 403 });
    }

    const { searchParams } = new URL(request.url);
    const memberId = searchParams.get("id");
    if (!memberId || !UUID_REGEX.test(memberId)) {
      return NextResponse.json({ error: "شناسه عضو نامعتبر است." }, { status: 400 });
    }
    if (memberId === session.profileId) {
      return NextResponse.json(
        { error: "امکان حذف حساب کاربری خودتان از سازمان وجود ندارد." },
        { status: 400 }
      );
    }

    const [adminWs] = await db
      .select({ id: workspaces.id })
      .from(workspaces)
      .where(
        or(
          eq(workspaces.ownerId, session.profileId),
          ilike(workspaces.name, "%FlowDeck%")
        )
      )
      .limit(1);

    if (adminWs) {
      await db
        .delete(workspaceMembers)
        .where(
          and(
            eq(workspaceMembers.workspaceId, adminWs.id),
            eq(workspaceMembers.userId, memberId)
          )
        );
    }

    return NextResponse.json({ ok: true });
  } catch (err: unknown) {
    if (err instanceof AuthError) {
      return NextResponse.json({ error: err.message }, { status: err.status });
    }
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "خطا در حذف عضو" },
      { status: 500 }
    );
  }
}
