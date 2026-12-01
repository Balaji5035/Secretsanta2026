"use client";

import React, { useEffect, useState } from "react";
import {
  ArrowDown,
  ArrowUp,
  Ban,
  ExternalLink,
  Eye,
  Gift,
  Plus,
  Trash2,
} from "lucide-react";
import {
  Badge,
  Button,
  Card,
  EmptyState,
  Input,
  Modal,
  Skeleton,
  Textarea,
} from "@/components/ui/primitives";
import { formatCurrency, SUPPORTED_CURRENCIES } from "@/lib/utils/format";
import type {
  GiftCategory,
  GiftConstraint,
  GiftConstraintType,
  VisibilityScope,
  WishlistItem,
} from "@/types/domain";

const VISIBILITY_LABELS: Record<VisibilityScope, string> = {
  ONLY_ME: "Only Me (Private)",
  ASSIGNED_SANTA: "My Assigned Santa",
  EVENT_PARTICIPANTS: "Circle Participants",
};

const CONSTRAINT_LABELS: Record<GiftConstraintType, string> = {
  DO_NOT_WANT: "Things I do not want",
  ALREADY_OWN: "Already own",
  FAVOURITE_COLOUR: "Favourite colours",
  FAVOURITE_BRAND: "Favourite brands",
  CLOTHING_SIZE: "Optional clothing size",
  DIETARY: "Dietary note",
  NOTE: "General gifting note",
};

export default function WishlistPage() {
  const [items, setItems] = useState<WishlistItem[]>([]);
  const [constraints, setConstraints] = useState<GiftConstraint[]>([]);
  const [categories, setCategories] = useState<GiftCategory[]>([]);
  const [loading, setLoading] = useState(true);
  const [modalOpen, setModalOpen] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // Add item form
  const [itemName, setItemName] = useState("");
  const [description, setDescription] = useState("");
  const [categoryId, setCategoryId] = useState("");
  const [productUrl, setProductUrl] = useState("");
  const [estimatedPrice, setEstimatedPrice] = useState("");
  const [currencyCode, setCurrencyCode] = useState("NGN");
  const [notes, setNotes] = useState("");
  const [visibility, setVisibility] = useState<VisibilityScope>("ASSIGNED_SANTA");

  // Constraint form
  const [constraintType, setConstraintType] =
    useState<GiftConstraintType>("DO_NOT_WANT");
  const [constraintText, setConstraintText] = useState("");

  const load = async () => {
    try {
      const res = await fetch("/api/wishlist", { cache: "no-store" });
      if (res.ok) {
        const d = await res.json();
        setItems(d.items || []);
        setConstraints(d.constraints || []);
        setCategories(d.categories || []);
      }
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    load();
  }, []);

  const addItem = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setError(null);
    try {
      const res = await fetch("/api/wishlist", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          item_name: itemName,
          description: description || null,
          category_id: categoryId || null,
          product_url: productUrl || null,
          estimated_price: estimatedPrice ? Number(estimatedPrice) : null,
          currency_code: currencyCode,
          priority: items.length + 1,
          quantity: 1,
          notes: notes || null,
          visibility,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || "Could not add item.");
        return;
      }
      setItemName("");
      setDescription("");
      setProductUrl("");
      setEstimatedPrice("");
      setNotes("");
      setModalOpen(false);
      await load();
    } finally {
      setSaving(false);
    }
  };

  const updateVisibility = async (id: string, next: VisibilityScope) => {
    await fetch(`/api/wishlist/${id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ visibility: next }),
    });
    await load();
  };

  const reorderItem = async (idx: number, direction: -1 | 1) => {
    const swapIdx = idx + direction;
    if (swapIdx < 0 || swapIdx >= items.length) return;
    const a = items[idx];
    const b = items[swapIdx];
    await Promise.all([
      fetch(`/api/wishlist/${a.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ priority: swapIdx + 1 }),
      }),
      fetch(`/api/wishlist/${b.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ priority: idx + 1 }),
      }),
    ]);
    await load();
  };

  const deleteItem = async (id: string) => {
    await fetch(`/api/wishlist/${id}`, { method: "DELETE" });
    await load();
  };

  const addConstraint = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!constraintText.trim()) return;
    setSaving(true);
    try {
      const res = await fetch("/api/constraints", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          constraint_type: constraintType,
          description: constraintText,
          visibility: "ASSIGNED_SANTA",
        }),
      });
      if (res.ok) {
        setConstraintText("");
        await load();
      }
    } finally {
      setSaving(false);
    }
  };

  const deleteConstraint = async (id: string) => {
    await fetch(`/api/constraints?id=${id}`, { method: "DELETE" });
    await load();
  };

  if (loading) return <Skeleton className="h-96 w-full" />;

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="font-serif text-3xl font-bold text-forest-700 dark:text-cream">
            My Wishlist & Preferences
          </h1>
          <p className="text-sm text-ink-muted">
            Save gift ideas with per-item privacy controls, plus items you’d rather avoid.
          </p>
        </div>
        <Button onClick={() => setModalOpen(true)}>
          <Plus className="h-4 w-4" /> Add Wishlist Item
        </Button>
      </div>

      {/* Wishlist Items */}
      {items.length === 0 ? (
        <EmptyState
          icon={<Gift className="h-6 w-6" />}
          title="Your wishlist is empty"
          description="Drop a few ideas—big or small—so your Secret Santa gets inspired effortlessly."
          action={<Button onClick={() => setModalOpen(true)}>Add First Item</Button>}
        />
      ) : (
        <div className="space-y-3">
          {items.map((item, idx) => (
            <Card key={item.id} className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
              <div className="space-y-1.5 flex-1">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="text-xs font-bold text-festive-gold bg-forest-700 px-2 py-0.5 rounded-full">
                    #{idx + 1}
                  </span>
                  <h2 className="font-semibold text-base text-ink">{item.item_name}</h2>
                  {item.estimated_price != null && (
                    <Badge tone="forest">
                      {formatCurrency(item.estimated_price, item.currency_code)}
                    </Badge>
                  )}
                </div>
                {item.description && (
                  <p className="text-xs text-ink-muted">{item.description}</p>
                )}
                {item.notes && (
                  <p className="text-xs text-forest-700 dark:text-festive-gold">
                    Note: {item.notes}
                  </p>
                )}
                {item.product_url && (
                  <a
                    href={item.product_url}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1 text-xs text-forest-600 hover:underline"
                  >
                    View link <ExternalLink className="h-3 w-3" />
                  </a>
                )}
              </div>

              <div className="flex flex-wrap items-center gap-2">
                <div className="flex items-center gap-1 text-xs">
                  <Eye className="h-3.5 w-3.5 text-ink-muted" />
                  <select
                    aria-label="Item visibility"
                    value={item.visibility}
                    onChange={(e) =>
                      updateVisibility(item.id, e.target.value as VisibilityScope)
                    }
                    className="rounded-xl border border-forest-700/15 bg-cream px-2 py-1 text-xs"
                  >
                    {(Object.keys(VISIBILITY_LABELS) as VisibilityScope[]).map((v) => (
                      <option key={v} value={v}>
                        {VISIBILITY_LABELS[v]}
                      </option>
                    ))}
                  </select>
                </div>

                <div className="flex items-center gap-1">
                  <button
                    disabled={idx === 0}
                    onClick={() => reorderItem(idx, -1)}
                    aria-label="Move item up"
                    className="h-8 w-8 rounded-xl border border-forest-700/15 flex items-center justify-center disabled:opacity-30"
                  >
                    <ArrowUp className="h-3.5 w-3.5" />
                  </button>
                  <button
                    disabled={idx === items.length - 1}
                    onClick={() => reorderItem(idx, 1)}
                    aria-label="Move item down"
                    className="h-8 w-8 rounded-xl border border-forest-700/15 flex items-center justify-center disabled:opacity-30"
                  >
                    <ArrowDown className="h-3.5 w-3.5" />
                  </button>
                  <button
                    onClick={() => deleteItem(item.id)}
                    aria-label="Delete item"
                    className="h-8 w-8 rounded-xl text-festive-red hover:bg-festive-red/10 flex items-center justify-center"
                  >
                    <Trash2 className="h-4 w-4" />
                  </button>
                </div>
              </div>
            </Card>
          ))}
        </div>
      )}

      {/* Gift Constraints (Avoid list, Favourite Colours, Sizes, Dietary) */}
      <Card warm className="space-y-4">
        <div className="flex items-center gap-2">
          <Ban className="h-5 w-5 text-festive-red" />
          <h2 className="font-serif text-xl font-bold text-ink">
            Helpful Gifting Notes & Things to Avoid
          </h2>
        </div>

        <form onSubmit={addConstraint} className="grid sm:grid-cols-12 gap-2.5">
          <select
            value={constraintType}
            onChange={(e) => setConstraintType(e.target.value as GiftConstraintType)}
            className="sm:col-span-4 h-11 rounded-2xl border border-forest-700/15 bg-cream-surface px-3 text-sm"
          >
            {(Object.keys(CONSTRAINT_LABELS) as GiftConstraintType[]).map((k) => (
              <option key={k} value={k}>
                {CONSTRAINT_LABELS[k]}
              </option>
            ))}
          </select>
          <input
            type="text"
            value={constraintText}
            onChange={(e) => setConstraintText(e.target.value)}
            placeholder="e.g. Strong perfumes, already own 10 mugs, love forest green..."
            className="sm:col-span-6 h-11 rounded-2xl border border-forest-700/15 bg-cream-surface px-4 text-sm"
          />
          <Button type="submit" loading={saving} className="sm:col-span-2">
            Add
          </Button>
        </form>

        {constraints.length > 0 && (
          <div className="grid sm:grid-cols-2 gap-2.5">
            {constraints.map((c) => (
              <div
                key={c.id}
                className="flex items-center justify-between gap-2 rounded-2xl bg-cream-surface p-3 border border-forest-700/10"
              >
                <div>
                  <Badge
                    tone={c.constraint_type === "DO_NOT_WANT" ? "red" : "forest"}
                    className="mb-1"
                  >
                    {CONSTRAINT_LABELS[c.constraint_type]}
                  </Badge>
                  <p className="text-sm text-ink">{c.description}</p>
                </div>
                <button
                  onClick={() => deleteConstraint(c.id)}
                  aria-label="Remove note"
                  className="text-ink-muted hover:text-festive-red p-1"
                >
                  <Trash2 className="h-4 w-4" />
                </button>
              </div>
            ))}
          </div>
        )}
      </Card>

      {/* Add Item Modal */}
      <Modal
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        title="Add Wishlist Item"
      >
        <form onSubmit={addItem} className="space-y-4">
          <Input
            label="Item name"
            required
            placeholder="e.g. Single-origin Ethiopian coffee beans"
            value={itemName}
            onChange={(e) => setItemName(e.target.value)}
          />
          <Textarea
            label="Description (optional)"
            placeholder="Roast preference, edition, colour, etc."
            value={description}
            onChange={(e) => setDescription(e.target.value)}
          />
          <div className="grid grid-cols-2 gap-3">
            <Input
              label="Estimated price"
              type="number"
              min={0}
              placeholder="20000"
              value={estimatedPrice}
              onChange={(e) => setEstimatedPrice(e.target.value)}
            />
            <div className="space-y-1.5">
              <label className="block text-sm font-medium text-ink">Currency</label>
              <select
                value={currencyCode}
                onChange={(e) => setCurrencyCode(e.target.value)}
                className="w-full h-11 rounded-2xl border border-forest-700/15 bg-cream-surface px-3 text-sm"
              >
                {SUPPORTED_CURRENCIES.map((c) => (
                  <option key={c.code} value={c.code}>
                    {c.code}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div className="grid sm:grid-cols-2 gap-3">
            <div className="space-y-1.5">
              <label className="block text-sm font-medium text-ink">Category</label>
              <select
                value={categoryId}
                onChange={(e) => setCategoryId(e.target.value)}
                className="w-full h-11 rounded-2xl border border-forest-700/15 bg-cream-surface px-3 text-sm"
              >
                <option value="">General</option>
                {categories.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.name}
                  </option>
                ))}
              </select>
            </div>
            <div className="space-y-1.5">
              <label className="block text-sm font-medium text-ink">Who can see this?</label>
              <select
                value={visibility}
                onChange={(e) => setVisibility(e.target.value as VisibilityScope)}
                className="w-full h-11 rounded-2xl border border-forest-700/15 bg-cream-surface px-3 text-sm"
              >
                {(Object.keys(VISIBILITY_LABELS) as VisibilityScope[]).map((v) => (
                  <option key={v} value={v}>
                    {VISIBILITY_LABELS[v]}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <Input
            label="Product URL (optional, https://)"
            type="url"
            placeholder="https://example.com/item"
            value={productUrl}
            onChange={(e) => setProductUrl(e.target.value)}
          />
          <Input
            label="Notes for your Santa (optional)"
            placeholder="e.g. Whole bean preferred!"
            value={notes}
            onChange={(e) => setNotes(e.target.value)}
          />

          {error && (
            <p className="text-xs text-festive-red bg-festive-red/10 p-3 rounded-xl">
              {error}
            </p>
          )}

          <div className="flex justify-end gap-2 pt-2">
            <Button type="button" variant="ghost" onClick={() => setModalOpen(false)}>
              Cancel
            </Button>
            <Button type="submit" loading={saving}>
              Save Item
            </Button>
          </div>
        </form>
      </Modal>
    </div>
  );
}

