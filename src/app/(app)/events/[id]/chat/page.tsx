"use client";

import React, { Suspense, use, useCallback, useEffect, useRef, useState } from "react";
import { useSearchParams } from "next/navigation";
import { Flag, Lock, MessageCircle, Send, Sparkles } from "lucide-react";
import {
  Badge,
  Button,
  Card,
  EmptyState,
  Modal,
  Skeleton,
  Textarea,
} from "@/components/ui/primitives";
import { formatDateTimeInTimezone } from "@/lib/utils/format";
import type { SafeMessageDTO } from "@/types/domain";

interface ConvSummary {
  conversation_id: string;
  tab: "recipient" | "santa";
  my_alias: string;
  counterpart_label: string;
  unread_count: number;
  last_message_preview: string | null;
}

function AnonymousChatInner({ id }: { id: string }) {
  const searchParams = useSearchParams();
  const initialTab = searchParams.get("tab") === "santa" ? "santa" : "recipient";

  const [tab, setTab] = useState<"recipient" | "santa">(initialTab);
  const [convs, setConvs] = useState<{
    my_recipient: ConvSummary | null;
    my_santa: ConvSummary | null;
    starters: string[];
  }>({ my_recipient: null, my_santa: null, starters: [] });
  const [messages, setMessages] = useState<SafeMessageDTO[]>([]);
  const [counterpartLabel, setCounterpartLabel] = useState("");
  const [draft, setDraft] = useState("");
  const [loading, setLoading] = useState(true);
  const [sending, setSending] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // Report abuse modal
  const [reportTargetId, setReportTargetId] = useState<string | null>(null);
  const [reportReason, setReportReason] = useState("");
  const [reportSuccess, setReportSuccess] = useState<string | null>(null);

  const bottomRef = useRef<HTMLDivElement | null>(null);

  const activeConv = tab === "recipient" ? convs.my_recipient : convs.my_santa;

  const loadConvs = useCallback(async () => {
    const res = await fetch(`/api/events/${id}/conversations`, { cache: "no-store" });
    if (res.ok) {
      const data = await res.json();
      setConvs(data);
    }
    setLoading(false);
  }, [id]);

  const loadMessages = useCallback(async (conversationId: string) => {
    const res = await fetch(`/api/conversations/${conversationId}/messages`, {
      cache: "no-store",
    });
    if (res.ok) {
      const data = await res.json();
      setMessages(data.messages || []);
      setCounterpartLabel(data.counterpart_label || "");
      // Mark read silently
      fetch(`/api/conversations/${conversationId}/read`, { method: "POST" }).catch(
        () => {}
      );
    }
  }, []);

  useEffect(() => {
    loadConvs();
  }, [loadConvs]);

  useEffect(() => {
    if (!activeConv?.conversation_id) return;
    loadMessages(activeConv.conversation_id);
    // Live near-real-time polling every 4 seconds while chat is open
    const interval = setInterval(() => {
      loadMessages(activeConv.conversation_id);
    }, 4000);
    return () => clearInterval(interval);
  }, [activeConv?.conversation_id, loadMessages]);

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages.length]);

  const sendMessage = async (textOverride?: string) => {
    const text = (textOverride ?? draft).trim();
    if (!text || !activeConv?.conversation_id || sending) return;
    setSending(true);
    setError(null);
    try {
      const res = await fetch(
        `/api/conversations/${activeConv.conversation_id}/messages`,
        {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ body: text }),
        }
      );
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || "Could not send message. Please retry.");
        return;
      }
      setDraft("");
      setMessages((prev) => [...prev, data.message]);
    } catch {
      setError("Network error. Your draft has been kept so you can retry safely.");
    } finally {
      setSending(false);
    }
  };

  const submitReport = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!reportTargetId || reportReason.trim().length < 3) return;
    const res = await fetch("/api/abuse-reports", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        event_id: id,
        content_type: "MESSAGE",
        content_reference_id: reportTargetId,
        reason: reportReason,
      }),
    });
    if (res.ok) {
      setReportTargetId(null);
      setReportReason("");
      setReportSuccess("Report submitted for platform moderation.");
      setTimeout(() => setReportSuccess(null), 4000);
    }
  };

  if (loading) return <Skeleton className="h-[500px] w-full" />;

  if (!convs.my_recipient && !convs.my_santa) {
    return (
      <EmptyState
        icon={<MessageCircle className="h-6 w-6" />}
        title="Anonymous Chat unlocks after the Draw"
        description="Once Secret Santa assignments are sealed, you’ll get two separate anonymous chat rooms right here."
      />
    );
  }

  return (
    <div className="max-w-3xl mx-auto space-y-4">
      <div className="space-y-1">
        <h1 className="font-serif text-3xl font-bold text-forest-700 dark:text-cream">
          Anonymous Chat
        </h1>
        <p className="text-xs text-ink-muted flex items-center gap-1.5">
          <Lock className="h-3.5 w-3.5 text-forest-500" />
          Separate rooms so you never mix up your Recipient and your Secret Santa.
        </p>
      </div>

      {/* Clearly Separated Two-Tab Switcher (FR-011) */}
      <div className="grid grid-cols-2 gap-2 rounded-2xl bg-cream-beige/70 p-1.5">
        <button
          onClick={() => setTab("recipient")}
          className={`rounded-xl py-2.5 px-3 text-sm font-semibold transition-all flex items-center justify-center gap-2 ${
            tab === "recipient"
              ? "bg-forest-700 text-white shadow-soft"
              : "text-ink-muted hover:text-ink"
          }`}
        >
          <span>My Recipient</span>
          {convs.my_recipient && convs.my_recipient.unread_count > 0 && (
            <span className="rounded-full bg-festive-red text-white text-[10px] px-2 py-0.5">
              {convs.my_recipient.unread_count}
            </span>
          )}
        </button>
        <button
          onClick={() => setTab("santa")}
          className={`rounded-xl py-2.5 px-3 text-sm font-semibold transition-all flex items-center justify-center gap-2 ${
            tab === "santa"
              ? "bg-forest-700 text-white shadow-soft"
              : "text-ink-muted hover:text-ink"
          }`}
        >
          <span>My Secret Santa</span>
          {convs.my_santa && convs.my_santa.unread_count > 0 && (
            <span className="rounded-full bg-festive-red text-white text-[10px] px-2 py-0.5">
              {convs.my_santa.unread_count}
            </span>
          )}
        </button>
      </div>

      {reportSuccess && (
        <div className="rounded-2xl bg-forest-700 text-cream px-4 py-2.5 text-xs">
          {reportSuccess}
        </div>
      )}

      {/* Active Chat Card */}
      <Card className="p-0 overflow-hidden flex flex-col h-[62dvh] min-h-[420px]">
        {/* Chat Banner */}
        <div className="bg-forest-700 text-cream px-5 py-3.5 flex items-center justify-between">
          <div>
            <p className="text-sm font-semibold text-white">
              {tab === "recipient"
                ? `Gifting to: ${counterpartLabel || convs.my_recipient?.counterpart_label}`
                : `Chatting with: ${counterpartLabel || convs.my_santa?.counterpart_label}`}
            </p>
            <p className="text-[11px] text-festive-gold">
              {tab === "recipient"
                ? `You appear anonymously as ${activeConv?.my_alias}`
                : "Their real identity is hidden until Grand Reveal"}
            </p>
          </div>
          <Badge className="bg-white/15 text-cream">Encrypted Session</Badge>
        </div>

        {/* Message List */}
        <div className="flex-1 overflow-y-auto p-4 space-y-3 bg-cream/60">
          {messages.length === 0 ? (
            <div className="text-center py-8 space-y-3">
              <Sparkles className="h-6 w-6 text-festive-gold mx-auto" />
              <p className="text-sm text-ink-muted">
                No messages yet. Tap a conversation starter below to break the ice!
              </p>
            </div>
          ) : (
            messages.map((m) => (
              <div
                key={m.id}
                className={`flex flex-col ${m.is_self ? "items-end" : "items-start"}`}
              >
                <div
                  className={`max-w-[82%] rounded-2xl px-4 py-2.5 text-sm shadow-sm ${
                    m.is_self
                      ? "bg-forest-700 text-white rounded-br-sm"
                      : "surface-card text-ink rounded-bl-sm"
                  }`}
                >
                  <p className="whitespace-pre-wrap break-words leading-relaxed">
                    {m.body}
                  </p>
                </div>
                <div className="flex items-center gap-2 mt-1 px-1 text-[10px] text-ink-muted">
                  <span>{m.sender_alias}</span>
                  <span>·</span>
                  <span>{formatDateTimeInTimezone(m.created_at)}</span>
                  {!m.is_self && (
                    <button
                      onClick={() => setReportTargetId(m.id)}
                      className="text-ink-muted hover:text-festive-red inline-flex items-center gap-0.5 ml-1"
                      aria-label="Report abusive message"
                    >
                      <Flag className="h-3 w-3" /> Report
                    </button>
                  )}
                </div>
              </div>
            ))
          )}
          <div ref={bottomRef} />
        </div>

        {/* Suggested Starters */}
        {tab === "recipient" && convs.starters.length > 0 && (
          <div className="px-4 py-2 bg-cream-beige/50 border-t border-forest-700/10 flex gap-2 overflow-x-auto">
            {convs.starters.map((q) => (
              <button
                key={q}
                type="button"
                onClick={() => setDraft(q)}
                className="shrink-0 rounded-full bg-cream-surface border border-forest-700/15 px-3 py-1 text-xs text-ink hover:border-forest-500"
              >
                {q}
              </button>
            ))}
          </div>
        )}

        {error && (
          <div className="px-4 py-2 bg-festive-red/10 text-festive-red text-xs">
            {error}
          </div>
        )}

        {/* Composer */}
        <form
          onSubmit={(e) => {
            e.preventDefault();
            sendMessage();
          }}
          className="p-3 bg-cream-surface border-t border-forest-700/10 flex gap-2 items-center"
        >
          <input
            type="text"
            value={draft}
            onChange={(e) => setDraft(e.target.value)}
            placeholder={
              tab === "recipient"
                ? "Ask your recipient anonymously..."
                : "Reply to your Secret Santa..."
            }
            className="flex-1 h-11 rounded-2xl border border-forest-700/15 bg-cream px-4 text-sm text-ink focus:outline-none focus:border-forest-500"
          />
          <Button type="submit" loading={sending} aria-label="Send message">
            <Send className="h-4 w-4" />
          </Button>
        </form>
      </Card>

      <Modal
        open={Boolean(reportTargetId)}
        onClose={() => setReportTargetId(null)}
        title="Report Inappropriate Message"
      >
        <form onSubmit={submitReport} className="space-y-4">
          <p className="text-xs text-ink-muted">
            Your report will be reviewed safely by platform moderators without exposing your identity to the sender.
          </p>
          <Textarea
            label="Reason for reporting"
            required
            placeholder="Describe why this message violates community guidelines..."
            value={reportReason}
            onChange={(e) => setReportReason(e.target.value)}
          />
          <div className="flex justify-end gap-2">
            <Button type="button" variant="ghost" onClick={() => setReportTargetId(null)}>
              Cancel
            </Button>
            <Button type="submit" variant="danger">
              Submit Report
            </Button>
          </div>
        </form>
      </Modal>
    </div>
  );
}

export default function AnonymousChatPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = use(params);
  return (
    <Suspense fallback={<Skeleton className="h-[500px] w-full" />}>
      <AnonymousChatInner id={id} />
    </Suspense>
  );
}
