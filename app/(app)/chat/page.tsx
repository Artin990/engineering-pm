"use client";

import { useState, useEffect, useRef } from "react";
import {
  MessageSquare,
  Send,
  Shield,
  Trash2,
  Sparkles,
  Layers,
  Edit3,
  Reply,
  Smile,
  X,
  Check,
  CornerDownLeft,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { useUserRole } from "@/lib/role-context";
import { useI18n } from "@/lib/i18n/context";
import { faNumber, formatLocaleNumber, toPersianDigits } from "@/lib/format";
import { createClient } from "@/lib/supabase/client";

export interface ChatReplyInfo {
  id: string;
  senderName: string;
  message: string;
}

export interface ChatMessage {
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

const COMMON_EMOJIS = ["👍", "❤️", "🚀", "😂", "🔥", "👀", "👏", "🎉", "💯", "✅"];

export default function ChatPage() {
  const { profile, isAdmin } = useUserRole();
  const { locale, dir } = useI18n();
  const isEn = locale === "en";
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [inputMessage, setInputMessage] = useState("");
  const [sending, setSending] = useState(false);
  const [clearing, setClearing] = useState(false);

  // Reply state
  const [replyingTo, setReplyingTo] = useState<ChatMessage | null>(null);

  // Edit state
  const [editingMessage, setEditingMessage] = useState<ChatMessage | null>(null);
  const [editText, setEditText] = useState("");
  const [savingEdit, setSavingEdit] = useState(false);

  // Active emoji picker popup for a message ID
  const [activeEmojiPickerMsgId, setActiveEmojiPickerMsgId] = useState<string | null>(null);

  const messagesEndRef = useRef<HTMLDivElement>(null);
  const lastMsgSignatureRef = useRef<string>("");
  const prevMsgCountRef = useRef<number>(0);
  const chatChannelRef = useRef<ReturnType<ReturnType<typeof createClient>["channel"]> | null>(null);

  const myIdentifier = profile.name || profile.email || "کاربر";

  const fetchChat = async () => {
    try {
      const res = await fetch("/api/v1/chat");
      if (res.status === 401) {
        setMessages([]);
        try {
          localStorage.removeItem("flowdeck_cached_chat_messages");
          localStorage.removeItem("flowdeck_chat_last_read_count");
          localStorage.removeItem("flowdeck_chat_last_read_timestamp");
        } catch {
          // ignore
        }
        window.location.href = "/login?redirectTo=/chat";
        return;
      }
      if (res.ok) {
        const json = await res.json();
        if (Array.isArray(json.messages)) {
          const sig = json.messages
            .map((m: ChatMessage) => `${m.id}:${m.updatedAt || ""}:${JSON.stringify(m.reactions || {})}`)
            .join("|");
          if (sig !== lastMsgSignatureRef.current) {
            lastMsgSignatureRef.current = sig;
            setMessages(json.messages);
          }
          try {
            localStorage.setItem("flowdeck_cached_chat_messages", JSON.stringify(json.messages));
            localStorage.setItem("flowdeck_chat_last_read_count", String(json.messages.length));
            localStorage.setItem("flowdeck_chat_last_read_timestamp", String(Date.now()));
            window.dispatchEvent(new Event("flowdeck_chat_read"));
          } catch {
            // ignore
          }
        }
      }
    } catch {
      // ignore
    }
  };

  useEffect(() => {
    fetchChat();

    // 1. Background polling every 8s (only when tab visible; Realtime handles instant updates)
    const interval = setInterval(() => {
      if (typeof document !== "undefined" && document.visibilityState === "visible") {
        fetchChat();
      }
    }, 8000);

    // 2. Supabase Realtime channel (reuse same client instance for cleanup!)
    let supabaseClient: ReturnType<typeof createClient> | null = null;
    let channel: ReturnType<ReturnType<typeof createClient>["channel"]> | null = null;
    try {
      supabaseClient = createClient();
      channel = supabaseClient
        .channel("flowdeck_live_chat")
        .on("broadcast", { event: "new_chat_message" }, () => {
          fetchChat();
        })
        .subscribe();
      chatChannelRef.current = channel;
    } catch {
      // ignore
    }

    return () => {
      clearInterval(interval);
      chatChannelRef.current = null;
      if (channel && supabaseClient) {
        try {
          supabaseClient.removeChannel(channel);
        } catch {
          // ignore
        }
      }
    };
  }, []);

  // Auto-scroll ONLY when new messages are appended (not when user is scrolling up reading older messages)
  useEffect(() => {
    if (!editingMessage && messages.length > prevMsgCountRef.current) {
      messagesEndRef.current?.scrollIntoView({ behavior: "smooth" });
    }
    prevMsgCountRef.current = messages.length;
  }, [messages.length, editingMessage]);

  const handleSendMessage = async (e?: React.FormEvent) => {
    if (e) e.preventDefault();
    if (!inputMessage.trim() || sending) return;

    const textToSend = inputMessage.trim();
    const currentReply = replyingTo
      ? {
          id: replyingTo.id,
          senderName: replyingTo.senderName,
          message: replyingTo.message.slice(0, 100),
        }
      : null;

    setInputMessage("");
    setReplyingTo(null);
    setSending(true);

    const tempMsg: ChatMessage = {
      id: `temp-${Date.now()}`,
      senderId: profile.id,
      senderName: profile.name || "کاربر",
      senderEmail: profile.email,
      senderRole: isAdmin ? "admin" : "member",
      message: textToSend,
      createdAt: new Date().toISOString(),
      replyTo: currentReply,
      reactions: {},
    };

    setMessages((prev) => {
      const updated = [...prev, tempMsg];
      return updated.length > 100 ? updated.slice(updated.length - 100) : updated;
    });

    try {
      const res = await fetch("/api/v1/chat", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          message: textToSend,
          senderName: profile.name,
          replyTo: currentReply,
        }),
      });

      if (res.ok) {
        const json = await res.json();
        if (json.data) {
          setMessages((prev) =>
            prev.map((m) => (m.id === tempMsg.id ? json.data : m))
          );
        }

        chatChannelRef.current?.send({
          type: "broadcast",
          event: "new_chat_message",
          payload: { msg: json.data },
        });
      } else {
        // Rollback optimistic message on server error
        setMessages((prev) => prev.filter((m) => m.id !== tempMsg.id));
        setInputMessage(textToSend);
      }
    } catch {
      setMessages((prev) => prev.filter((m) => m.id !== tempMsg.id));
      setInputMessage(textToSend);
    } finally {
      setSending(false);
    }
  };

  const handleSaveEdit = async () => {
    if (!editingMessage || !editText.trim() || savingEdit) return;
    setSavingEdit(true);

    try {
      const res = await fetch("/api/v1/chat", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "edit",
          messageId: editingMessage.id,
          newMessage: editText.trim(),
          senderEmail: profile.email,
          senderName: profile.name,
        }),
      });

      if (res.ok) {
        const json = await res.json();
        if (Array.isArray(json.messages)) {
          setMessages(json.messages);
        }
        setEditingMessage(null);
        setEditText("");

        try {
          const supabase = createClient();
          supabase.channel("flowdeck_live_chat").send({
            type: "broadcast",
            event: "new_chat_message",
            payload: { edited: true },
          });
        } catch {
          // ignore
        }
      }
    } catch {
      // ignore
    } finally {
      setSavingEdit(false);
    }
  };

  const handleToggleReaction = async (messageId: string, emoji: string) => {
    setActiveEmojiPickerMsgId(null);

    // Optimistic UI update
    setMessages((prev) =>
      prev.map((m) => {
        if (m.id !== messageId) return m;
        const currentReactions = { ...(m.reactions || {}) };
        const users = currentReactions[emoji] ? [...currentReactions[emoji]] : [];
        const idx = users.indexOf(myIdentifier);
        if (idx > -1) {
          users.splice(idx, 1);
          if (users.length === 0) delete currentReactions[emoji];
          else currentReactions[emoji] = users;
        } else {
          users.push(myIdentifier);
          currentReactions[emoji] = users;
        }
        return { ...m, reactions: currentReactions };
      })
    );

    try {
      const res = await fetch("/api/v1/chat", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "reaction",
          messageId,
          emoji,
          userName: myIdentifier,
        }),
      });

      if (res.ok) {
        const json = await res.json();
        if (Array.isArray(json.messages)) {
          setMessages(json.messages);
        }
        try {
          const supabase = createClient();
          supabase.channel("flowdeck_live_chat").send({
            type: "broadcast",
            event: "new_chat_message",
            payload: { reaction: true },
          });
        } catch {
          // ignore
        }
      }
    } catch {
      // ignore
    }
  };

  const handleDeleteSingleMessage = async (messageId: string) => {
    if (!confirm("آیا از حذف این پیام اطمینان دارید؟")) return;

    // Optimistic UI update
    setMessages((prev) => prev.filter((m) => m.id !== messageId));

    try {
      const res = await fetch("/api/v1/chat", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "delete_single",
          messageId,
          senderEmail: profile.email,
          senderName: profile.name,
        }),
      });

      if (res.ok) {
        const json = await res.json();
        if (Array.isArray(json.messages)) {
          setMessages(json.messages);
        }
        try {
          const supabase = createClient();
          supabase.channel("flowdeck_live_chat").send({
            type: "broadcast",
            event: "new_chat_message",
            payload: { deleted: true },
          });
        } catch {
          // ignore
        }
      }
    } catch {
      // ignore
    }
  };

  const handleClearChat = async () => {
    if (!confirm("آیا از پاک‌سازی کامل تاریخچه پیام‌های اتاق گفتگو اطمینان دارید؟")) return;
    setClearing(true);
    try {
      const res = await fetch("/api/v1/chat", { method: "DELETE" });
      if (res.ok) {
        const json = await res.json();
        if (Array.isArray(json.messages)) {
          setMessages(json.messages);
        }
        try {
          const supabase = createClient();
          supabase.channel("flowdeck_live_chat").send({
            type: "broadcast",
            event: "new_chat_message",
            payload: { cleared: true },
          });
        } catch {
          // ignore
        }
      }
    } catch {
      // ignore
    } finally {
      setClearing(false);
    }
  };

  const formatMessageTime = (isoString: string) => {
    try {
      const date = new Date(isoString);
      if (isEn) {
        return date.toLocaleTimeString("en-US", {
          hour: "2-digit",
          minute: "2-digit",
        });
      }
      return toPersianDigits(
        date.toLocaleTimeString("fa-IR", {
          hour: "2-digit",
          minute: "2-digit",
        })
      );
    } catch {
      return "";
    }
  };

  const QUICK_PROMPTS = isEn
    ? [
        "✅ Task is ready for staging QA.",
        "🚀 Opened a new PR on GitHub.",
        "⚠️ Hit a blocker — need a quick review.",
        "🤝 Ready to start the sync call?",
        "🎯 Weekly milestone completed.",
      ]
    : [
        "✅ تسک آماده تست در سرور است.",
        "🚀 پول‌ریکوئست جدید در گیت‌هاب ایجاد شد.",
        "⚠️ با خطای سیستمی مواجه شدم، نیاز به بررسی دارم.",
        "🤝 جلسه هماهنگی فنی را شروع کنیم؟",
        "🎯 مایلستون این هفته تکمیل شد.",
      ];

  return (
    <div
      dir={dir}
      className="fd-card flex flex-col h-[calc(100vh-110px)] max-w-[1480px] mx-auto w-full overflow-hidden"
      onClick={() => activeEmojiPickerMsgId && setActiveEmojiPickerMsgId(null)}
    >
      {/* 1. Full-bleed Top Bar Header */}
      <header className="flex flex-wrap items-center justify-between gap-3 bg-[var(--surface)] border-b border-[var(--border)] px-4 sm:px-6 py-3.5 shrink-0">
        <div className="flex items-center gap-3">
          <div className="size-10 rounded-xl bg-[var(--primary)]/10 text-[var(--primary)] flex items-center justify-center border border-[var(--primary)]/20 shrink-0">
            <MessageSquare className="size-5" />
          </div>
          <div>
            <div className="flex items-center gap-2">
              <h1 className="text-base sm:text-lg font-semibold text-[var(--text-primary)]">
                {isEn ? "Engineering Team Chat" : "اتاق گفتگوی زنده مهندسی"}
              </h1>
              <span className="flex items-center gap-1.5 text-[11px] font-medium text-emerald-400 bg-emerald-500/10 px-2.5 py-0.5 rounded-full border border-emerald-500/20">
                <span className="size-2 rounded-full bg-emerald-500 animate-ping" />
                {isEn ? "Live · Synced" : "متصل و ذخیره در دیتابیس"}
              </span>
            </div>
            <p className="text-xs text-[var(--text-muted)] mt-0.5">
              {isEn
                ? "Real-time team messaging with replies, edits, and emoji reactions"
                : "تبادل مستقیم پیام، ریپلای، ویرایش، حذف و ری‌اکشن بین کلیه اعضا و کارفرما"}
            </p>
          </div>
        </div>

        {/* Capacity Indicator & CEO Controls */}
        <div className="flex items-center gap-2.5">
          <Badge
            variant="outline"
            className="text-xs py-1.5 px-3 bg-[var(--surface-raised)] border-[var(--border)] gap-1.5 font-mono"
          >
            <Layers className="size-3.5 text-[var(--primary)]" />
            <span>
              {isEn
                ? `${formatLocaleNumber(messages.length, locale)} / 100 msgs`
                : `ظرفیت: ${faNumber(messages.length)} / ${faNumber(100)} پیام`}
            </span>
          </Badge>

          {isAdmin && (
            <Button
              size="sm"
              variant="outline"
              onClick={handleClearChat}
              disabled={clearing}
              className="text-xs gap-1.5 border-rose-500/30 text-rose-400 hover:bg-rose-500/10"
              title={isEn ? "Clear all chat history" : "پاک‌سازی کلیه پیام‌های تاریخچه"}
            >
              <Trash2 className="size-3.5" />
              {isEn ? "Clear Chat" : "پاک‌سازی گفتگو"}
            </Button>
          )}
        </div>
      </header>

      {/* 2. Chat Feed Scroll Area */}
      <div className="flex-1 min-h-0 overflow-y-auto px-4 sm:px-8 py-5 space-y-4">
        {messages.length === 0 ? (
          <div className="h-full flex flex-col items-center justify-center text-center p-8 space-y-3 opacity-70">
            <div className="size-16 rounded-full bg-[var(--surface-raised)] flex items-center justify-center border border-[var(--border)]">
              <MessageSquare className="size-8 text-[var(--text-muted)] stroke-1" />
            </div>
            <h3 className="text-base font-semibold text-[var(--text-primary)]">
              {isEn ? "No messages yet." : "هنوز پیامی در این گفتگو ارسال نشده است."}
            </h3>
            <p className="text-xs text-[var(--text-muted)] max-w-sm">
              {isEn
                ? "Send the first message to start collaborating with your team."
                : "اولین پیام را بنویسید تا همکاران و کارفرما بلافاصله آن را دریافت کنند."}
            </p>
          </div>
        ) : (
          messages.map((m) => {
            const isMe =
              (profile.email && m.senderEmail && profile.email.toLowerCase() === m.senderEmail.toLowerCase()) ||
              (profile.id && m.senderId && profile.id === m.senderId) ||
              (profile.name && m.senderName && profile.name === m.senderName);
            const isSenderAdmin = m.senderRole === "admin";
            const canModify = isMe || isAdmin;

            return (
              <div
                key={m.id}
                className={`group flex flex-col ${isMe ? "items-start" : "items-end"} animate-in fade-in slide-in-from-bottom-2 duration-150`}
              >
                {/* Sender Name & Timestamp */}
                <div className={`flex items-center gap-1.5 mb-1 px-1 text-[11px] ${isMe ? "flex-row" : "flex-row-reverse"}`}>
                  <span className="font-semibold text-[var(--text-primary)]">
                    {isMe ? (isEn ? "You" : "شما") : m.senderName}
                  </span>
                  {isSenderAdmin && (
                    <span className="inline-flex items-center gap-0.5 rounded px-1.5 py-0.2 text-[9px] font-bold bg-amber-500/15 text-amber-400 border border-amber-500/30">
                      <Shield className="size-2.5" />
                      {isEn ? "Admin" : "مدیرعامل"}
                    </span>
                  )}
                  <span className="text-[10px] text-[var(--text-muted)] font-mono">
                    {formatMessageTime(m.createdAt)}
                  </span>
                  {m.isEdited && (
                    <span className="text-[9px] text-[var(--text-muted)] italic">
                      {isEn ? "(edited)" : "(ویرایش شده)"}
                    </span>
                  )}
                </div>

                {/* Bubble Container */}
                <div className={`relative max-w-[92%] sm:max-w-[78%] md:max-w-[65%] flex flex-col ${isMe ? "items-start" : "items-end"}`}>
                  {/* Message Bubble Body */}
                  <div
                    className={`relative rounded-2xl px-4 py-3 text-xs sm:text-sm leading-relaxed shadow-xs transition-shadow ${
                      isMe
                        ? "bg-[#8fb0f4] text-[#090c13] font-medium rounded-br-xs"
                        : "bg-[var(--surface-raised)] border border-[var(--border)] text-[var(--text-primary)] rounded-bl-xs"
                    }`}
                  >
                    {/* Replied Message Quote snippet */}
                    {m.replyTo && (
                      <div
                        className={`mb-2 rounded-lg p-2 text-xs border-s-2 ${
                          isMe
                            ? "bg-black/10 border-black/40 text-[#0b0d12]"
                            : "bg-[var(--surface)] border-[var(--primary)] text-[var(--text-secondary)]"
                        }`}
                      >
                        <div className="flex items-center gap-1 font-semibold text-[11px] mb-0.5 opacity-90">
                          <CornerDownLeft className="size-3" />
                          <span>{isEn ? `Reply to ${m.replyTo.senderName}` : `پاسخ به ${m.replyTo.senderName}`}</span>
                        </div>
                        <p className="line-clamp-2 text-[11px] opacity-80 whitespace-pre-wrap">
                          {m.replyTo.message}
                        </p>
                      </div>
                    )}

                    {/* Message Content or Inline Edit Form */}
                    {editingMessage?.id === m.id ? (
                      <div className="space-y-2 text-[var(--text-primary)]" onClick={(e) => e.stopPropagation()}>
                        <textarea
                          value={editText}
                          onChange={(e) => setEditText(e.target.value)}
                          rows={3}
                          className="w-full text-xs sm:text-sm p-2.5 rounded-lg bg-[var(--surface)] border border-[var(--border)] text-[var(--text-primary)] focus:outline-none focus:ring-1 focus:ring-[var(--primary)] resize-none"
                          autoFocus
                        />
                        <div className="flex items-center justify-end gap-1.5">
                          <Button
                            size="sm"
                            variant="ghost"
                            onClick={() => setEditingMessage(null)}
                            className="h-7 text-xs px-2"
                          >
                            {isEn ? "Cancel" : "انصراف"}
                          </Button>
                          <Button
                            size="sm"
                            onClick={handleSaveEdit}
                            disabled={!editText.trim() || savingEdit}
                            className="h-7 text-xs px-2.5 gap-1"
                          >
                            <Check className="size-3" />
                            <span>
                              {savingEdit
                                ? isEn
                                  ? "Saving…"
                                  : "در حال ذخیره…"
                                : isEn
                                  ? "Save"
                                  : "ذخیره ویرایش"}
                            </span>
                          </Button>
                        </div>
                      </div>
                    ) : (
                      <p className="whitespace-pre-wrap break-words" dir="auto">{m.message}</p>
                    )}
                  </div>

                  {/* Inline Action Bar & Emoji Picker */}
                  <div
                    className={`flex items-center gap-1 mt-1 px-1 transition-opacity ${
                      activeEmojiPickerMsgId === m.id ? "opacity-100" : "opacity-80 group-hover:opacity-100"
                    }`}
                  >
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        setActiveEmojiPickerMsgId(
                          activeEmojiPickerMsgId === m.id ? null : m.id
                        );
                      }}
                      className="flex items-center gap-1 text-[11px] text-[var(--text-muted)] hover:text-[#b5ccf9] hover:bg-[var(--surface-raised)] px-2 py-0.5 rounded-full transition-colors cursor-pointer"
                      title={isEn ? "Add reaction" : "افزودن واکنش"}
                    >
                      <Smile className="size-3.5" />
                      <span className="text-[10px]">{isEn ? "React" : "واکنش"}</span>
                    </button>

                    <button
                      type="button"
                      onClick={() => setReplyingTo(m)}
                      className="flex items-center gap-1 text-[11px] text-[var(--text-muted)] hover:text-[#9db0c7] hover:bg-[var(--surface-raised)] px-2 py-0.5 rounded-full transition-colors cursor-pointer"
                      title={isEn ? "Reply" : "پاسخ به پیام"}
                    >
                      <Reply className="size-3.5" />
                      <span className="text-[10px]">{isEn ? "Reply" : "پاسخ"}</span>
                    </button>

                    {canModify && (
                      <button
                        type="button"
                        onClick={() => {
                          setEditingMessage(m);
                          setEditText(m.message);
                        }}
                        className="flex items-center gap-1 text-[11px] text-[var(--text-muted)] hover:text-emerald-400 hover:bg-[var(--surface-raised)] px-2 py-0.5 rounded-full transition-colors cursor-pointer"
                        title={isEn ? "Edit message" : "ویرایش پیام"}
                      >
                        <Edit3 className="size-3.5" />
                        <span className="text-[10px]">{isEn ? "Edit" : "ویرایش"}</span>
                      </button>
                    )}

                    {canModify && (
                      <button
                        type="button"
                        onClick={() => handleDeleteSingleMessage(m.id)}
                        className="flex items-center gap-1 text-[11px] text-[var(--text-muted)] hover:text-rose-400 hover:bg-[var(--surface-raised)] px-2 py-0.5 rounded-full transition-colors cursor-pointer"
                        title={isEn ? "Delete message" : "حذف پیام"}
                      >
                        <Trash2 className="size-3.5" />
                        <span className="text-[10px]">{isEn ? "Delete" : "حذف"}</span>
                      </button>
                    )}
                  </div>

                  {/* Clean Emoji Picker Dropdown Popup */}
                  {activeEmojiPickerMsgId === m.id && (
                    <div
                      className="z-30 mt-1 flex flex-wrap items-center gap-1 bg-[var(--surface)] border border-[var(--border)] rounded-2xl p-2 shadow-xl animate-in zoom-in-95 duration-100 max-w-xs"
                      onClick={(e) => e.stopPropagation()}
                    >
                      {COMMON_EMOJIS.map((emoji) => (
                        <button
                          key={emoji}
                          type="button"
                          onClick={() => handleToggleReaction(m.id, emoji)}
                          className="size-8 flex items-center justify-center rounded-xl hover:bg-[var(--surface-raised)] hover:scale-125 transition-transform text-base cursor-pointer"
                        >
                          {emoji}
                        </button>
                      ))}
                    </div>
                  )}

                  {/* Existing Reactions Badges */}
                  {m.reactions && Object.keys(m.reactions).length > 0 && (
                    <div className="flex flex-wrap gap-1 mt-1.5 px-1">
                      {Object.entries(m.reactions).map(([emoji, users]) => {
                        const hasReacted = users.includes(myIdentifier);
                        return (
                          <button
                            key={emoji}
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              handleToggleReaction(m.id, emoji);
                            }}
                            className={`flex items-center gap-1 text-[11px] px-2.5 py-0.5 rounded-full border transition-all cursor-pointer ${
                              hasReacted
                                ? "bg-[var(--primary)]/15 border-[var(--primary)]/40 text-[var(--primary)] font-bold shadow-xs scale-105"
                                : "bg-[var(--surface)] border-[var(--border)] text-[var(--text-secondary)] hover:bg-[var(--surface-raised)]"
                            }`}
                            title={users.join(", ")}
                          >
                            <span>{emoji}</span>
                            <span className="font-mono text-[10px]">{formatLocaleNumber(users.length, locale)}</span>
                          </button>
                        );
                      })}
                    </div>
                  )}
                </div>
              </div>
            );
          })
        )}
        <div ref={messagesEndRef} />
      </div>

      {/* 3. Bottom Quick Prompts & Input Box */}
      <footer className="shrink-0 bg-[var(--surface)] border-t border-[var(--border)]">
        {/* Quick Prompts Bar */}
        <div className="px-4 sm:px-6 py-2 border-b border-[var(--border)]/60 bg-[var(--surface-raised)]/40 overflow-x-auto flex items-center gap-2 no-scrollbar">
          <span className="text-[11px] text-[var(--text-muted)] font-medium shrink-0 flex items-center gap-1">
            <Sparkles className="size-3.5 text-[var(--primary)]" />
            {isEn ? "Quick replies:" : "پیام‌های سریع:"}
          </span>
          {QUICK_PROMPTS.map((p, idx) => (
            <button
              key={idx}
              type="button"
              onClick={() => {
                setInputMessage(p);
              }}
              className="text-[11px] shrink-0 bg-[var(--surface)] hover:bg-[var(--primary)]/10 hover:text-[var(--primary)] border border-[var(--border)] text-[var(--text-secondary)] px-3 py-1 rounded-full transition-colors cursor-pointer"
            >
              {p}
            </button>
          ))}
        </div>

        {/* Replying Banner */}
        {replyingTo && (
          <div className="flex items-center justify-between px-4 sm:px-6 py-2.5 bg-[var(--surface-raised)] border-b border-[var(--border)] text-xs text-[var(--text-secondary)] animate-in slide-in-from-bottom-1">
            <div className="flex items-center gap-2 min-w-0">
              <Reply className="size-4 text-[var(--primary)] shrink-0" />
              <div className="truncate">
                <span className="font-semibold text-[var(--text-primary)]">
                  {isEn ? `Replying to ${replyingTo.senderName}: ` : `در حال پاسخ به ${replyingTo.senderName}: `}
                </span>
                <span className="text-[var(--text-muted)] truncate">{replyingTo.message}</span>
              </div>
            </div>
            <button
              type="button"
              onClick={() => setReplyingTo(null)}
              className="p-1 rounded-lg text-[var(--text-muted)] hover:text-[var(--text-primary)] hover:bg-[var(--surface)] transition-colors shrink-0 cursor-pointer"
              title={isEn ? "Cancel reply" : "انصراف از پاسخ"}
            >
              <X className="size-4" />
            </button>
          </div>
        )}

        {/* Chat Input Box */}
        <form
          onSubmit={handleSendMessage}
          className="p-3 sm:p-4 px-4 sm:px-6 flex items-center gap-3"
        >
          <Input
            value={inputMessage}
            onChange={(e) => setInputMessage(e.target.value)}
            placeholder={
              replyingTo
                ? isEn
                  ? `Reply to ${replyingTo.senderName}…`
                  : `پاسخ به ${replyingTo.senderName}…`
                : isEn
                  ? "Write a message to your team…"
                  : "پیام خود را برای کارفرما و تیم بنویسید…"
            }
            className="flex-1 bg-[var(--surface-raised)] text-xs sm:text-sm h-11 px-4 rounded-xl border-[var(--border)]"
            autoFocus
          />
          <Button
            type="submit"
            disabled={!inputMessage.trim() || sending}
            className="h-11 px-5 gap-2 text-xs sm:text-sm shrink-0"
          >
            <Send className={`size-4 ${dir === "rtl" ? "rotate-180" : ""}`} />
            <span>{isEn ? "Send" : "ارسال"}</span>
          </Button>
        </form>
      </footer>
    </div>
  );
}
