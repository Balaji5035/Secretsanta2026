"use client";

import React from "react";
import { cn } from "@/lib/utils/cn";
import { getInitials } from "@/lib/utils/format";

// ----------------------------------------------------------------------------
// Button
// ----------------------------------------------------------------------------
export interface ButtonProps extends React.ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: "primary" | "secondary" | "outline" | "ghost" | "danger" | "gold";
  size?: "sm" | "md" | "lg";
  loading?: boolean;
}

export function Button({
  className,
  variant = "primary",
  size = "md",
  loading = false,
  disabled,
  children,
  ...props
}: ButtonProps) {
  const variants: Record<NonNullable<ButtonProps["variant"]>, string> = {
    primary:
      "bg-forest-700 text-white hover:bg-forest-600 active:bg-forest-800 shadow-soft dark:bg-forest-500 dark:hover:bg-forest-400",
    secondary:
      "bg-cream-beige text-forest-700 hover:bg-forest-100/80 dark:text-ink dark:hover:bg-forest-800",
    outline:
      "border border-forest-700/25 bg-transparent text-forest-700 hover:bg-forest-50 dark:border-white/20 dark:text-ink dark:hover:bg-white/5",
    ghost:
      "bg-transparent text-ink hover:bg-forest-700/5 dark:hover:bg-white/5",
    danger:
      "bg-festive-red text-white hover:opacity-90 shadow-soft",
    gold:
      "bg-festive-gold text-forest-900 hover:brightness-105 font-semibold shadow-gold",
  };

  const sizes: Record<NonNullable<ButtonProps["size"]>, string> = {
    sm: "h-9 px-3.5 text-sm rounded-xl gap-1.5",
    md: "h-11 px-5 text-sm font-medium rounded-2xl gap-2",
    lg: "h-13 px-6 py-3.5 text-base font-medium rounded-2xl gap-2.5",
  };

  return (
    <button
      className={cn(
        "inline-flex items-center justify-center transition-all duration-150 disabled:opacity-50 disabled:pointer-events-none select-none touch-manipulation",
        variants[variant],
        sizes[size],
        className
      )}
      disabled={disabled || loading}
      {...props}
    >
      {loading && (
        <span
          className="h-4 w-4 rounded-full border-2 border-current border-t-transparent animate-spin"
          aria-hidden="true"
        />
      )}
      {children}
    </button>
  );
}

// ----------------------------------------------------------------------------
// Card
// ----------------------------------------------------------------------------
export function Card({
  className,
  warm = false,
  children,
  ...props
}: React.HTMLAttributes<HTMLDivElement> & { warm?: boolean }) {
  return (
    <div
      className={cn(
        "rounded-3xl p-5 shadow-soft transition-colors",
        warm ? "surface-warm" : "surface-card",
        className
      )}
      {...props}
    >
      {children}
    </div>
  );
}

// ----------------------------------------------------------------------------
// Badge
// ----------------------------------------------------------------------------
export function Badge({
  children,
  tone = "forest",
  className,
}: {
  children: React.ReactNode;
  tone?: "forest" | "gold" | "red" | "neutral";
  className?: string;
}) {
  const tones = {
    forest: "bg-forest-700/10 text-forest-700 dark:bg-forest-500/20 dark:text-forest-200",
    gold: "bg-festive-gold/20 text-forest-800 dark:text-festive-gold",
    red: "bg-festive-red/15 text-festive-red",
    neutral: "bg-black/5 text-ink-muted dark:bg-white/10 dark:text-ink-muted",
  };
  return (
    <span
      className={cn(
        "inline-flex items-center gap-1 rounded-full px-3 py-1 text-xs font-medium",
        tones[tone],
        className
      )}
    >
      {children}
    </span>
  );
}

// ----------------------------------------------------------------------------
// Input, Textarea, Select
// ----------------------------------------------------------------------------
export function Input({
  label,
  error,
  hint,
  className,
  id,
  ...props
}: React.InputHTMLAttributes<HTMLInputElement> & {
  label?: string;
  error?: string;
  hint?: string;
}) {
  const inputId = id || (label ? label.toLowerCase().replace(/\s+/g, "-") : undefined);
  return (
    <div className="space-y-1.5">
      {label && (
        <label htmlFor={inputId} className="block text-sm font-medium text-ink">
          {label}
        </label>
      )}
      <input
        id={inputId}
        className={cn(
          "w-full h-11 rounded-2xl border border-forest-700/15 bg-cream-surface px-4 text-sm text-ink placeholder:text-ink-muted/70 focus:border-forest-500 focus:outline-none dark:border-white/15",
          error && "border-festive-red",
          className
        )}
        {...props}
      />
      {hint && !error && <p className="text-xs text-ink-muted">{hint}</p>}
      {error && <p className="text-xs text-festive-red">{error}</p>}
    </div>
  );
}

export function Textarea({
  label,
  error,
  className,
  id,
  ...props
}: React.TextareaHTMLAttributes<HTMLTextAreaElement> & {
  label?: string;
  error?: string;
}) {
  const inputId = id || (label ? label.toLowerCase().replace(/\s+/g, "-") : undefined);
  return (
    <div className="space-y-1.5">
      {label && (
        <label htmlFor={inputId} className="block text-sm font-medium text-ink">
          {label}
        </label>
      )}
      <textarea
        id={inputId}
        className={cn(
          "w-full min-h-[96px] rounded-2xl border border-forest-700/15 bg-cream-surface p-3.5 text-sm text-ink placeholder:text-ink-muted/70 focus:border-forest-500 focus:outline-none dark:border-white/15",
          error && "border-festive-red",
          className
        )}
        {...props}
      />
      {error && <p className="text-xs text-festive-red">{error}</p>}
    </div>
  );
}

// ----------------------------------------------------------------------------
// Avatar & AvatarGroup
// ----------------------------------------------------------------------------
export function Avatar({
  name,
  src,
  size = "md",
  className,
}: {
  name: string;
  src?: string | null;
  size?: "sm" | "md" | "lg" | "xl";
  className?: string;
}) {
  const sizes = {
    sm: "h-8 w-8 text-xs",
    md: "h-10 w-10 text-sm",
    lg: "h-14 w-14 text-lg",
    xl: "h-20 w-20 text-2xl",
  };

  if (src) {
    return (
      // eslint-disable-next-line @next/next/no-img-element
      <img
        src={src}
        alt={name}
        className={cn(
          "rounded-full object-cover border-2 border-cream-surface shrink-0",
          sizes[size],
          className
        )}
      />
    );
  }

  return (
    <div
      aria-label={name}
      className={cn(
        "rounded-full bg-forest-700 text-cream font-semibold flex items-center justify-center border-2 border-cream-surface shrink-0",
        sizes[size],
        className
      )}
    >
      {getInitials(name)}
    </div>
  );
}

// ----------------------------------------------------------------------------
// ProgressBar, Skeleton, EmptyState, Modal
// ----------------------------------------------------------------------------
export function ProgressBar({
  value,
  max = 100,
  className,
}: {
  value: number;
  max?: number;
  className?: string;
}) {
  const pct = Math.min(100, Math.max(0, max > 0 ? (value / max) * 100 : 0));
  return (
    <div
      role="progressbar"
      aria-valuenow={Math.round(pct)}
      aria-valuemin={0}
      aria-valuemax={100}
      className={cn(
        "h-2.5 w-full overflow-hidden rounded-full bg-forest-700/10 dark:bg-white/10",
        className
      )}
    >
      <div
        className="h-full rounded-full bg-forest-500 transition-all duration-300"
        style={{ width: `${pct}%` }}
      />
    </div>
  );
}

export function Skeleton({ className }: { className?: string }) {
  return (
    <div
      className={cn(
        "animate-pulse rounded-2xl bg-forest-700/10 dark:bg-white/10",
        className
      )}
    />
  );
}

export function EmptyState({
  icon,
  title,
  description,
  action,
}: {
  icon: React.ReactNode;
  title: string;
  description: string;
  action?: React.ReactNode;
}) {
  return (
    <Card warm className="text-center py-10 px-6 flex flex-col items-center gap-3">
      <div className="h-12 w-12 rounded-2xl bg-forest-700/10 text-forest-700 dark:text-festive-gold flex items-center justify-center">
        {icon}
      </div>
      <h3 className="font-serif text-xl font-semibold text-ink">{title}</h3>
      <p className="text-sm text-ink-muted max-w-sm">{description}</p>
      {action && <div className="mt-2">{action}</div>}
    </Card>
  );
}

export function Modal({
  open,
  onClose,
  title,
  children,
}: {
  open: boolean;
  onClose: () => void;
  title: string;
  children: React.ReactNode;
}) {
  if (!open) return null;
  return (
    <div
      className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/50 backdrop-blur-sm p-0 sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-label={title}
    >
      <div className="w-full sm:max-w-lg rounded-t-3xl sm:rounded-3xl surface-card p-6 shadow-elevated max-h-[90dvh] overflow-y-auto">
        <div className="flex items-center justify-between gap-4 mb-4">
          <h2 className="font-serif text-xl font-semibold text-ink">{title}</h2>
          <button
            onClick={onClose}
            className="h-9 w-9 rounded-full hover:bg-forest-700/10 flex items-center justify-center text-ink-muted"
            aria-label="Close modal"
          >
            ✕
          </button>
        </div>
        {children}
      </div>
    </div>
  );
}

