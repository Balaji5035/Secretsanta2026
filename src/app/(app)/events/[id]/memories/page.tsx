"use client";

import React, { use, useCallback, useEffect, useState } from "react";
import { Camera, Heart, Share2, Sparkles, Trash2, Upload } from "lucide-react";
import {
  Badge,
  Button,
  Card,
  EmptyState,
  Input,
  Skeleton,
} from "@/components/ui/primitives";
import { formatDateTimeInTimezone } from "@/lib/utils/format";

interface MemoryItem {
  id: string;
  author_name: string;
  image_storage_path: string;
  caption: string | null;
  reactions: Record<string, string[]>;
  is_mine: boolean;
  created_at: string;
}

interface AppreciationItem {
  id: string;
  sender_name: string;
  recipient_name: string;
  message: string;
  created_at: string;
}

interface WrappedData {
  event_name: string;
  display_name: string;
  gift_personality: string;
  personality_summary: string;
  completed_challenges: number;
  total_points: number;
  messages_sent: number;
  guessed_santa_correctly: boolean | null;
  appreciation_received_count: number;
  shareable_text: string;
}

export default function MemoriesAndWrappedPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = use(params);
  const [memories, setMemories] = useState<MemoryItem[]>([]);
  const [appreciations, setAppreciations] = useState<AppreciationItem[]>([]);
  const [wrapped, setWrapped] = useState<WrappedData | null>(null);
  const [caption, setCaption] = useState("");
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);
  const [uploading, setUploading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [copiedWrapped, setCopiedWrapped] = useState(false);
  const [loading, setLoading] = useState(true);

  const load = useCallback(async () => {
    const [mRes, wRes] = await Promise.all([
      fetch(`/api/events/${id}/memories`, { cache: "no-store" }),
      fetch(`/api/events/${id}/wrapped`, { cache: "no-store" }),
    ]);
    if (mRes.ok) {
      const md = await mRes.json();
      setMemories(md.memories || []);
      setAppreciations(md.appreciations || []);
    }
    if (wRes.ok) setWrapped(await wRes.json());
    setLoading(false);
  }, [id]);

  useEffect(() => {
    load();
  }, [load]);

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (file.size > 4.5 * 1024 * 1024) {
      setError("Please choose an image smaller than 4.5 MB.");
      return;
    }
    setError(null);
    const reader = new FileReader();
    reader.onload = () => setPreviewUrl(String(reader.result));
    reader.readAsDataURL(file);
  };

  const uploadMemory = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!previewUrl) return;
    setUploading(true);
    setError(null);
    try {
      const res = await fetch(`/api/events/${id}/memories`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          image_data_url: previewUrl,
          caption,
          visibility: "EVENT_ONLY",
        }),
      });
      const data = await res.json();
      if (!res.ok) return setError(data.error || "Upload failed.");
      setPreviewUrl(null);
      setCaption("");
      await load();
    } finally {
      setUploading(false);
    }
  };

  const toggleReact = async (memoryId: string, emoji: string) => {
    await fetch(`/api/events/${id}/memories`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ memory_id: memoryId, emoji }),
    });
    await load();
  };

  const deleteMemory = async (memoryId: string) => {
    await fetch(`/api/events/${id}/memories?memoryId=${memoryId}`, {
      method: "DELETE",
    });
    await load();
  };

  const shareWrapped = async () => {
    if (!wrapped) return;
    if (navigator.share) {
      await navigator.share({
        title: "My Likewise — Secretly Yours Wrapped",
        text: wrapped.shareable_text,
      });
    } else {
      await navigator.clipboard.writeText(wrapped.shareable_text);
      setCopiedWrapped(true);
      setTimeout(() => setCopiedWrapped(false), 2500);
    }
  };

  if (loading) return <Skeleton className="h-96 w-full" />;

  return (
    <div className="space-y-6">
      <div>
        <h1 className="font-serif text-3xl font-bold text-forest-700 dark:text-cream">
          Event Memories & Christmas Wrapped
        </h1>
        <p className="text-sm text-ink-muted">
          Private to your circle—photos and thank-you notes are never made public automatically.
        </p>
      </div>

      {/* Christmas Wrapped Personalised Summary Card (FR-020) */}
      {wrapped && (
        <div className="rounded-3xl bg-forest-700 text-cream p-6 sm:p-8 shadow-elevated space-y-5 relative overflow-hidden">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <Badge className="bg-festive-gold/25 text-festive-gold">
              <Sparkles className="h-3.5 w-3.5" /> Christmas Wrapped 2026
            </Badge>
            <Button size="sm" variant="gold" onClick={shareWrapped}>
              <Share2 className="h-3.5 w-3.5" />{" "}
              {copiedWrapped ? "Copied Safe Summary!" : "Share Safe Card"}
            </Button>
          </div>
          <div className="space-y-1">
            <p className="text-xs text-cream/75">{wrapped.event_name}</p>
            <h2 className="font-serif text-3xl font-bold text-white">
              {wrapped.gift_personality}
            </h2>
            <p className="text-sm text-cream/85">{wrapped.personality_summary}</p>
          </div>
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 pt-1">
            {[
              { label: "Circle Points", value: `${wrapped.total_points} pts` },
              { label: "Challenges Done", value: String(wrapped.completed_challenges) },
              { label: "Anon Messages", value: String(wrapped.messages_sent) },
              {
                label: "Santa Prediction",
                value:
                  wrapped.guessed_santa_correctly === null
                    ? "Pending"
                    : wrapped.guessed_santa_correctly
                      ? "Nailed it!"
                      : "Surprised!",
              },
            ].map((s) => (
              <div key={s.label} className="rounded-2xl bg-white/10 p-3 text-center">
                <p className="font-serif text-xl font-bold text-festive-gold">{s.value}</p>
                <p className="text-[11px] text-cream/75">{s.label}</p>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Upload a Gift Memory Photo (FR-019) */}
      <Card className="space-y-4">
        <h2 className="font-serif text-xl font-bold text-ink flex items-center gap-2">
          <Camera className="h-5 w-5 text-forest-600" /> Share a Gift Photo
        </h2>
        <form onSubmit={uploadMemory} className="space-y-3">
          <div className="flex flex-col sm:flex-row gap-3 items-start sm:items-center">
            <label className="cursor-pointer inline-flex items-center gap-2 rounded-2xl border border-dashed border-forest-700/30 bg-cream px-4 py-3 text-xs font-medium text-forest-700 hover:bg-forest-50">
              <Upload className="h-4 w-4" /> Choose Photo (JPEG/PNG/WebP)
              <input
                type="file"
                accept="image/jpeg,image/png,image/webp,image/gif"
                onChange={handleFileChange}
                className="sr-only"
              />
            </label>
            <div className="flex-1 w-full">
              <Input
                placeholder="Add a festive caption..."
                value={caption}
                onChange={(e) => setCaption(e.target.value)}
              />
            </div>
            <Button type="submit" disabled={!previewUrl} loading={uploading}>
              Post Memory
            </Button>
          </div>
          {previewUrl && (
            // eslint-disable-next-line @next/next/no-img-element
            <img
              src={previewUrl}
              alt="Upload preview"
              className="max-h-48 rounded-2xl border border-forest-700/15 object-cover"
            />
          )}
          {error && <p className="text-xs text-festive-red">{error}</p>}
        </form>
      </Card>

      {/* Gallery Grid */}
      {memories.length === 0 ? (
        <EmptyState
          icon={<Camera className="h-6 w-6" />}
          title="No gift memories yet"
          description="Be the first to snap your unwrapped gift and share a moment with your circle."
        />
      ) : (
        <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-4">
          {memories.map((m) => (
            <Card key={m.id} className="p-0 overflow-hidden flex flex-col">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src={m.image_storage_path}
                alt={m.caption || "Circle gift memory"}
                className="w-full h-56 object-cover"
                loading="lazy"
              />
              <div className="p-4 space-y-2 flex-1 flex flex-col justify-between">
                <div>
                  <div className="flex items-center justify-between text-xs text-ink-muted">
                    <span className="font-semibold text-ink">{m.author_name}</span>
                    <span>{formatDateTimeInTimezone(m.created_at)}</span>
                  </div>
                  {m.caption && <p className="text-sm text-ink mt-1">{m.caption}</p>}
                </div>
                <div className="flex items-center justify-between pt-2 border-t border-forest-700/10">
                  <div className="flex gap-1.5">
                    {["❤️", "🎁", "✨"].map((emoji) => (
                      <button
                        key={emoji}
                        onClick={() => toggleReact(m.id, emoji)}
                        className="rounded-full bg-cream-beige/70 px-2.5 py-1 text-xs hover:bg-forest-100"
                      >
                        {emoji} {(m.reactions[emoji] || []).length}
                      </button>
                    ))}
                  </div>
                  {m.is_mine && (
                    <button
                      onClick={() => deleteMemory(m.id)}
                      aria-label="Delete memory"
                      className="text-festive-red p-1"
                    >
                      <Trash2 className="h-4 w-4" />
                    </button>
                  )}
                </div>
              </div>
            </Card>
          ))}
        </div>
      )}

      {/* Appreciation Wall */}
      {appreciations.length > 0 && (
        <Card warm className="space-y-3">
          <h2 className="font-serif text-xl font-bold text-ink flex items-center gap-2">
            <Heart className="h-5 w-5 text-festive-red" /> Appreciation Wall
          </h2>
          <div className="grid sm:grid-cols-2 gap-3">
            {appreciations.map((a) => (
              <div
                key={a.id}
                className="rounded-2xl bg-cream-surface p-4 border border-forest-700/10 space-y-1"
              >
                <p className="text-xs font-semibold text-forest-700">
                  {a.sender_name} → {a.recipient_name}
                </p>
                <p className="text-sm text-ink italic">“{a.message}”</p>
              </div>
            ))}
          </div>
        </Card>
      )}
    </div>
  );
}

