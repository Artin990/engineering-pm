import { NextResponse, type NextRequest } from "next/server";
import { desc, eq } from "drizzle-orm";
import { db } from "@/lib/db";
import { chatMessages, profiles } from "@/lib/db/schema";
import { AuthError, getSession } from "@/lib/auth/session";
import { isUserAdminEmail } from "@/lib/auth/admin-check";

export const dynamic = "force-dynamic";

export interface ChatReplyInfo {
  id: string;
  senderName: string;
  message: string;
}

export interface ChatMessageItem {
  id: string;
  senderId: string | null;
  senderName: string;
  senderEmail: string | null;
  senderRole: string;
  message: string;
  createdAt: string;
  updatedAt?: string | null;
  isEdited?: boolean;
  replyTo?: ChatReplyInfo | null;
  reactions?: Record<string, string[]>;
}

const MAX_MESSAGES = 100;

function mapRow(r: typeof chatMessages.$inferSelect): ChatMessageItem {
  return {
    id: r.id,
    senderId: r.senderId,
    senderName: r.senderName,
    senderEmail: r.senderEmail,
    senderRole: r.senderRole || "member",
    message: r.message,
    replyTo: (r.replyTo as ChatReplyInfo) || null,
    reactions: (r.reactions as Record<string, string[]>) || {},
    isEdited: Boolean(r.isEdited),
    updatedAt: r.updatedAt ? new Date(r.updatedAt).toISOString() : null,
    createdAt: r.createdAt ? new Date(r.createdAt).toISOString() : new Date().toISOString(),
  };
}

async function fetchLatestMessages(): Promise<ChatMessageItem[]> {
  const rows = await db
    .select()
    .from(chatMessages)
    .orderBy(desc(chatMessages.createdAt))
    .limit(MAX_MESSAGES);
  return rows.reverse().map(mapRow);
}

export async function GET() {
  try {
    const session = await getSession();
    const userEmail = session.user.email || "";
    const isAdmin = isUserAdminEmail(userEmail);

    const finalMessages = await fetchLatestMessages();

    return NextResponse.json({
      messages: finalMessages,
      totalCount: finalMessages.length,
      maxCapacity: MAX_MESSAGES,
      currentUser: {
        id: session.profileId,
        name:
          session.user.user_metadata?.name ||
          session.user.email?.split("@")[0] ||
          "کاربر",
        email: session.user.email,
        isAdmin,
      },
    });
  } catch (err) {
    if (err instanceof AuthError) {
      return NextResponse.json({ error: err.message }, { status: err.status });
    }
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "خطا در دریافت پیام‌ها" },
      { status: 500 }
    );
  }
}

export async function POST(request: NextRequest) {
  try {
    const session = await getSession();
    let body: Record<string, unknown>;
    try {
      body = (await request.json()) as Record<string, unknown>;
    } catch {
      return NextResponse.json({ error: "فرمت JSON نامعتبر است." }, { status: 400 });
    }

    const rawMessage = typeof body.message === "string" ? body.message.trim() : "";
    if (!rawMessage) {
      return NextResponse.json(
        { error: "متن پیام نمی‌تواند خالی باشد." },
        { status: 400 }
      );
    }

    const userEmail = session.user.email || "";
    const isAdmin = isUserAdminEmail(userEmail);
    const userName =
      (typeof body.senderName === "string" && body.senderName.trim()) ||
      session.user.user_metadata?.name ||
      userEmail.split("@")[0] ||
      "کاربر تیم";

    // بررسی و تضمین وجود پروفایل فرستنده برای پیشگیری از خطای Foreign Key
    let validSenderId: string | null = null;
    try {
      const [prof] = await db
        .select({ id: profiles.id })
        .from(profiles)
        .where(eq(profiles.id, session.profileId))
        .limit(1);

      if (prof) {
        validSenderId = prof.id;
      } else {
        await db
          .insert(profiles)
          .values({
            id: session.profileId,
            displayName: userName,
            email: userEmail || null,
          })
          .onConflictDoNothing();
        validSenderId = session.profileId;
      }
    } catch {
      validSenderId = null;
    }

    const [inserted] = await db
      .insert(chatMessages)
      .values({
        senderId: validSenderId,
        senderName: userName,
        senderEmail: userEmail || null,
        senderRole: isAdmin ? "admin" : "member",
        message: rawMessage,
        replyTo: (body.replyTo as ChatReplyInfo | null) || null,
        reactions: {},
        isEdited: false,
      })
      .returning();

    const messages = await fetchLatestMessages();

    return NextResponse.json(
      { data: mapRow(inserted), totalCount: messages.length, messages },
      { status: 201 }
    );
  } catch (err: unknown) {
    if (err instanceof AuthError) {
      return NextResponse.json({ error: err.message }, { status: err.status });
    }
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "خطا در ارسال پیام" },
      { status: 500 }
    );
  }
}

export async function PATCH(request: NextRequest) {
  try {
    const session = await getSession();
    const userEmail = session.user.email || "";
    const isAdmin = isUserAdminEmail(userEmail);

    let body: Record<string, unknown>;
    try {
      body = (await request.json()) as Record<string, unknown>;
    } catch {
      return NextResponse.json({ error: "فرمت JSON نامعتبر است." }, { status: 400 });
    }

    const action = typeof body.action === "string" ? body.action : "";
    const messageId = typeof body.messageId === "string" ? body.messageId : "";

    if (!messageId) {
      return NextResponse.json({ error: "شناسه پیام الزامی است." }, { status: 400 });
    }

    const [existing] = await db
      .select()
      .from(chatMessages)
      .where(eq(chatMessages.id, messageId))
      .limit(1);

    if (!existing) {
      return NextResponse.json({ error: "پیام یافت نشد." }, { status: 404 });
    }

    // 1. ویرایش متن پیام (Edit)
    if (action === "edit") {
      if (existing.senderId !== session.profileId && !isAdmin) {
        return NextResponse.json({ error: "فقط نویسنده پیام یا مدیرعامل مجاز به ویرایش است." }, { status: 403 });
      }
      const newMessage = typeof body.newMessage === "string" ? body.newMessage.trim() : "";
      if (!newMessage) {
        return NextResponse.json({ error: "متن پیام نمی‌تواند خالی باشد." }, { status: 400 });
      }

      await db
        .update(chatMessages)
        .set({
          message: newMessage,
          isEdited: true,
          updatedAt: new Date(),
        })
        .where(eq(chatMessages.id, messageId));

      const messages = await fetchLatestMessages();
      return NextResponse.json({ success: true, messages });
    }

    // 2. افزودن یا حذف ایموجی واکنش (Reaction Toggle)
    if (action === "reaction") {
      const emoji = typeof body.emoji === "string" ? body.emoji : "";
      const userName =
        session.user.user_metadata?.name || userEmail || "همکار";
      if (!emoji) {
        return NextResponse.json({ error: "ایموجی واکنش ارسال نشده است." }, { status: 400 });
      }

      const reactions = { ...((existing.reactions as Record<string, string[]>) || {}) };
      const users = reactions[emoji] ? [...reactions[emoji]] : [];
      const existsIndex = users.indexOf(userName);
      if (existsIndex > -1) {
        users.splice(existsIndex, 1);
        if (users.length === 0) delete reactions[emoji];
        else reactions[emoji] = users;
      } else {
        users.push(userName);
        reactions[emoji] = users;
      }

      await db
        .update(chatMessages)
        .set({ reactions })
        .where(eq(chatMessages.id, messageId));

      const messages = await fetchLatestMessages();
      return NextResponse.json({ success: true, messages });
    }

    // 3. حذف یک پیام تکی (Delete Single)
    if (action === "delete_single") {
      if (existing.senderId !== session.profileId && !isAdmin) {
        return NextResponse.json({ error: "فقط نویسنده پیام یا مدیرعامل مجاز به حذف است." }, { status: 403 });
      }

      await db.delete(chatMessages).where(eq(chatMessages.id, messageId));
      const messages = await fetchLatestMessages();
      return NextResponse.json({ success: true, deletedId: messageId, messages });
    }

    return NextResponse.json({ error: "عملیات نامعتبر است." }, { status: 400 });
  } catch (err: unknown) {
    if (err instanceof AuthError) {
      return NextResponse.json({ error: err.message }, { status: err.status });
    }
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "خطا در ویرایش پیام" },
      { status: 500 }
    );
  }
}

export async function DELETE() {
  try {
    const session = await getSession();
    const userEmail = session.user.email || "";
    const isAdmin = isUserAdminEmail(userEmail);

    if (!isAdmin) {
      return NextResponse.json(
        { error: "تنها مدیرعامل مجاز به پاک‌سازی تاریخچه پیام‌ها است." },
        { status: 403 }
      );
    }

    await db.delete(chatMessages);
    await db.insert(chatMessages).values({
      senderId: session.profileId,
      senderName: session.user.user_metadata?.name || "مدیرعامل",
      senderEmail: userEmail || null,
      senderRole: "admin",
      message: "تاریخچه گفتگو توسط مدیرعامل پاک‌سازی و دور جدید آغاز شد.",
      reactions: {},
    });

    const messages = await fetchLatestMessages();
    return NextResponse.json({ success: true, messages });
  } catch (err: unknown) {
    if (err instanceof AuthError) {
      return NextResponse.json({ error: err.message }, { status: err.status });
    }
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "خطا در پاک‌سازی چت" },
      { status: 500 }
    );
  }
}
