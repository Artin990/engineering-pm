import { NextResponse, type NextRequest } from "next/server";
import { z } from "zod";
import { desc, isNull, eq, and, ilike, inArray } from "drizzle-orm";
import { AuthError, getSession } from "@/lib/auth/session";
import { requireWorkspaceRole } from "@/lib/auth/rbac";
import { isUserAdminEmail } from "@/lib/auth/admin-check";
import { db } from "@/lib/db";
import { workspaces, workspaceMembers, projects, profiles, projectMembers, projectInvitations } from "@/lib/db/schema";
import { listWorkspaceProjects, createProject } from "@/lib/db/queries/project";

function errJson(err: unknown) {
  if (err instanceof AuthError) {
    return NextResponse.json({ error: err.message }, { status: err.status });
  }
  if (err instanceof SyntaxError) {
    return NextResponse.json({ error: "فرمت JSON نامعتبر است" }, { status: 400 });
  }
  if (err instanceof z.ZodError) {
    return NextResponse.json(
      { error: err.issues[0]?.message ?? "ورودی نامعتبر" },
      { status: 400 }
    );
  }
  console.error("[api-error]", err);
  const errMsg = err instanceof Error ? err.message : "خطای سرور";
  return NextResponse.json({ error: errMsg }, { status: 500 });
}

export const dynamic = "force-dynamic";

export async function GET(request: NextRequest) {
  try {
    const session = await getSession();
    const userEmail = session.user.email ? session.user.email.trim().toLowerCase() : "";
    const userId = session.profileId;
    const isAdmin = isUserAdminEmail(userEmail);

    const { searchParams } = new URL(request.url);
    const workspaceId = searchParams.get("workspaceId");

    if (workspaceId) {
      await requireWorkspaceRole(workspaceId, "viewer");
      const projectList = await listWorkspaceProjects(workspaceId);
      return NextResponse.json({ data: projectList });
    }

    // ۱. اگر کاربر مدیرعامل / ادمین است: کلیه پروژه‌های شرکت برای او نمایش داده می‌شود
    if (isAdmin) {
      try {
        const allProjects = await db
          .select()
          .from(projects)
          .where(isNull(projects.deletedAt))
          .orderBy(desc(projects.createdAt));

        return NextResponse.json({ data: allProjects });
      } catch (dbErr) {
        console.warn("[db-list-warn]", dbErr);
        return NextResponse.json({ data: [] });
      }
    }

    // ۲. اگر کاربر عادی / عضو زیرمجموعه است:
    // تمام پروژه‌هایی که مستقیماً به کاربر اختصاص یافته‌اند بر اساس id یا email یا دعوت‌نامه
    try {
      const candidateUserIds = new Set<string>();
      if (userId) candidateUserIds.add(userId);

      // الف) واکشی هم‌زمان پروفایل‌ها و دعوت‌نامه‌های ایمیلی در انتظار
      const [profRows, pendingInvites] = await Promise.all([
        userEmail
          ? db
              .select({ id: profiles.id })
              .from(profiles)
              .where(ilike(profiles.email, userEmail))
          : Promise.resolve([]),
        userEmail && userId
          ? db
              .select({
                id: projectInvitations.id,
                projectId: projectInvitations.projectId,
                role: projectInvitations.role,
              })
              .from(projectInvitations)
              .where(
                and(
                  ilike(projectInvitations.email, userEmail),
                  isNull(projectInvitations.acceptedAt)
                )
              )
              .catch((invErr) => {
                console.warn("[auto-claim-in-projects-route-warn]", invErr);
                return [];
              })
          : Promise.resolve([]),
      ]);

      for (const prof of profRows) {
        if (prof.id) candidateUserIds.add(prof.id);
      }

      if (userId && pendingInvites.length > 0) {
        try {
          await Promise.all(
            pendingInvites.map(async (inv) => {
              await db
                .insert(projectMembers)
                .values({
                  projectId: inv.projectId,
                  userId: userId,
                  role: inv.role,
                })
                .onConflictDoNothing();

              await db
                .update(projectInvitations)
                .set({ acceptedAt: new Date(), status: "accepted" })
                .where(eq(projectInvitations.id, inv.id));
            })
          );
        } catch (invErr) {
          console.warn("[auto-claim-in-projects-route-warn]", invErr);
        }
      }

      const idList = Array.from(candidateUserIds);
      if (idList.length === 0) {
        return NextResponse.json({ data: [] });
      }

      // ب و ج) واکشی هم‌زمان پروژه‌های عضویت‌شده و مالکیت‌شده
      const [memberRows, ownedRows] = await Promise.all([
        db
          .select({
            id: projects.id,
            workspaceId: projects.workspaceId,
            key: projects.key,
            name: projects.name,
            description: projects.description,
            status: projects.status,
            health: projects.health,
            targetDate: projects.targetDate,
            githubRepo: projects.githubRepo,
            ownerId: projects.ownerId,
            teamId: projects.teamId,
            createdAt: projects.createdAt,
            updatedAt: projects.updatedAt,
            deletedAt: projects.deletedAt,
            archivedAt: projects.archivedAt,
            approvedBy: projects.approvedBy,
            successRate: projects.successRate,
          })
          .from(projectMembers)
          .innerJoin(projects, eq(projectMembers.projectId, projects.id))
          .where(and(inArray(projectMembers.userId, idList), isNull(projects.deletedAt)))
          .orderBy(desc(projects.createdAt)),
        db
          .select()
          .from(projects)
          .where(and(inArray(projects.ownerId, idList), isNull(projects.deletedAt))),
      ]);

      const unique = Array.from(
        new Map([...memberRows, ...ownedRows].map((p) => [p.id, p])).values()
      );
      return NextResponse.json({ data: unique });
    } catch (memErr) {
      console.warn("[assigned-projects-err]", memErr);
      return NextResponse.json({ data: [] });
    }

  } catch (err) {
    return errJson(err);
  }
}

export async function POST(request: NextRequest) {
  try {
    const session = await getSession();
    const body = await request.json();

    if (!body.name || !body.key) {
      return NextResponse.json(
        { error: "نام و کلید پروژه الزامی است." },
        { status: 400 }
      );
    }

    const cleanKey = String(body.key).trim().toUpperCase();

    // 1. اطمینان از وجود پروفایل کاربر در دیتابیس (جلوگیری از خطای FK)
    try {
      await db
        .insert(profiles)
        .values({
          id: session.profileId,
          displayName: session.user.user_metadata?.name || session.user.email?.split("@")[0] || "کاربر",
          email: session.user.email,
        })
        .onConflictDoNothing();
    } catch (pErr) {
      console.warn("[profile-upsert-warn]", pErr);
    }

    // 2. مشخص کردن یا ایجاد ورک‌اسپیس با بررسی دقیق دسترسی
    let workspaceId = typeof body.workspaceId === "string" ? body.workspaceId : "";
    if (workspaceId) {
      await requireWorkspaceRole(workspaceId, "member");
    } else {
      const [ownerWs] = await db
        .select({ id: workspaces.id })
        .from(workspaces)
        .where(eq(workspaces.ownerId, session.profileId))
        .limit(1);

      if (ownerWs) {
        workspaceId = ownerWs.id;
      } else {
        const [memberWs] = await db
          .select({ workspaceId: workspaceMembers.workspaceId })
          .from(workspaceMembers)
          .where(eq(workspaceMembers.userId, session.profileId))
          .limit(1);

        if (memberWs) {
          await requireWorkspaceRole(memberWs.workspaceId, "member");
          workspaceId = memberWs.workspaceId;
        } else {
          const [newWs] = await db
            .insert(workspaces)
            .values({
              name: "سازمان مهندسی FlowDeck",
              slug: `flowdeck-ws-${Date.now()}`,
              ownerId: session.profileId,
            })
            .returning();
          workspaceId = newWs.id;

          await db
            .insert(workspaceMembers)
            .values({
              workspaceId: newWs.id,
              userId: session.profileId,
              role: "owner",
            })
            .onConflictDoNothing();
        }
      }
    }

    // 3. ثبت پروژه در دیتابیس
    const cleanRepo = body.githubRepo
      ? String(body.githubRepo).trim().replace(/^https?:\/\/github\.com\//i, "").replace(/\/$/, "")
      : null;

    const [existingInWs] = await db
      .select({ id: projects.id })
      .from(projects)
      .where(
        and(
          eq(projects.workspaceId, workspaceId),
          eq(projects.key, cleanKey),
          isNull(projects.deletedAt)
        )
      )
      .limit(1);

    if (existingInWs) {
      return NextResponse.json(
        { error: `پروژه‌ای با کلید ${cleanKey} در این فضای کاری از قبل وجود دارد.` },
        { status: 409 }
      );
    }

    const project = await createProject(workspaceId, session.profileId, {
      workspaceId,
      name: String(body.name).trim(),
      key: cleanKey,
      description: typeof body.description === "string" ? body.description.trim() || null : null,
      targetDate: typeof body.targetDate === "string" && body.targetDate ? body.targetDate : null,
      githubRepo: cleanRepo,
    });

    return NextResponse.json({ data: project }, { status: 201 });
  } catch (err) {
    return errJson(err);
  }
}

export async function DELETE(request: NextRequest) {
  try {
    const session = await getSession();
    if (!isUserAdminEmail(session.user.email)) {
      return NextResponse.json(
        { error: "دسترسی غیرمجاز: تنها مدیرعامل و ادمین ارشد مجاز به حذف پروژه هستند." },
        { status: 403 }
      );
    }

    const { searchParams } = new URL(request.url);
    const target = searchParams.get("key") || searchParams.get("id");

    if (!target) {
      return NextResponse.json({ error: "شناسه یا کلید پروژه مشخص نشده است." }, { status: 400 });
    }

    const isUuid = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(target);
    let targetId: string | null = isUuid ? target : null;
    if (!targetId) {
      const [found] = await db
        .select({ id: projects.id })
        .from(projects)
        .where(eq(projects.key, target.toUpperCase()))
        .limit(1);
      targetId = found?.id ?? null;
    }
    if (!targetId) {
      return NextResponse.json({ error: "پروژه یافت نشد." }, { status: 404 });
    }

    const { deleteProjectPermanently } = await import("@/lib/db/queries/project");
    await deleteProjectPermanently(targetId);

    return NextResponse.json({ ok: true, deleted: target });
  } catch (err) {
    return errJson(err);
  }
}
