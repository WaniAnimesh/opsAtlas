/**
 * Shared presentational building blocks. Server-safe (no hooks), so both
 * server and client components can use them. Keep styling decisions here
 * instead of repeating long class strings across pages.
 */
import type { ReactNode } from "react";

/** Joins class names, skipping falsy values. */
export function cx(...parts: (string | false | null | undefined)[]): string {
  return parts.filter(Boolean).join(" ");
}

export type ButtonVariant = "primary" | "secondary" | "ghost" | "danger";

const BUTTON_BASE =
  "inline-flex items-center justify-center gap-2 rounded-lg px-4 py-2 text-sm font-semibold no-underline transition-colors disabled:cursor-not-allowed disabled:opacity-60";

const BUTTON_VARIANT: Record<ButtonVariant, string> = {
  primary: "border border-accent bg-accent text-white hover:bg-[#043f8a]",
  secondary: "border border-border bg-bg text-accent hover:border-accent hover:bg-accent-soft",
  ghost: "border border-transparent text-accent hover:bg-accent-soft",
  danger: "border border-danger bg-bg text-danger hover:bg-danger-soft",
};

/** Class string for buttons and button-styled links. */
export function buttonClass(variant: ButtonVariant = "secondary", extra?: string): string {
  return cx(BUTTON_BASE, BUTTON_VARIANT[variant], extra);
}

/** Card surface. `interactive` adds a hover lift for cards that contain a primary link. */
export function cardClass(interactive = false, extra?: string): string {
  return cx(
    "rounded-xl border border-line bg-bg p-5 shadow-card",
    interactive && "transition hover:-translate-y-0.5 hover:border-accent/40 hover:shadow-lift",
    extra,
  );
}

/** Small rounded label, e.g. tags and metadata. */
export function Chip({ children, tone = "neutral" }: { children: ReactNode; tone?: Tone }): ReactNode {
  return (
    <span className={cx("inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-xs font-medium", CHIP_TONE[tone])}>
      {children}
    </span>
  );
}

export type Tone = "neutral" | "info" | "success" | "warning" | "danger";

const CHIP_TONE: Record<Tone, string> = {
  neutral: "border border-line bg-surface text-fg",
  info: "bg-accent-soft text-accent",
  success: "bg-success-soft text-success",
  warning: "bg-warning-soft text-warning",
  danger: "bg-danger-soft text-danger",
};

const NOTICE_TONE: Record<Tone, string> = {
  neutral: "border-line bg-surface text-fg",
  info: "border-accent/30 bg-accent-soft text-fg",
  success: "border-success/30 bg-success-soft text-fg",
  warning: "border-warning/30 bg-warning-soft text-fg",
  danger: "border-danger/30 bg-danger-soft text-fg",
};

/** Callout box. Pass `role` ("alert", "status", "note") when the content needs announcing. */
export function Notice({
  children,
  tone = "neutral",
  role,
  className,
}: {
  children: ReactNode;
  tone?: Tone;
  role?: "alert" | "status" | "note";
  className?: string;
}): ReactNode {
  return (
    <div role={role} className={cx("rounded-xl border px-4 py-3", NOTICE_TONE[tone], className)}>
      {children}
    </div>
  );
}

/** Uppercase label above a heading. */
export function Eyebrow({ children }: { children: ReactNode }): ReactNode {
  return <p className="m-0 text-xs font-semibold tracking-wider text-accent uppercase">{children}</p>;
}

/** Horizontal progress bar; decorative unless `label` is given (then exposed as a progressbar). */
export function ProgressBar({
  value,
  max,
  label,
  tone = "info",
}: {
  value: number;
  max: number;
  label?: string;
  tone?: "info" | "success";
}): ReactNode {
  const pct = max > 0 ? Math.min(100, Math.max(0, (value / max) * 100)) : 0;
  const a11y = label
    ? { role: "progressbar", "aria-label": label, "aria-valuemin": 0, "aria-valuemax": max, "aria-valuenow": value }
    : { "aria-hidden": true };
  return (
    <div {...a11y} className="h-1.5 w-full overflow-hidden rounded-full bg-line">
      <div
        className={cx("h-full rounded-full transition-[width] duration-500", tone === "success" ? "bg-success" : "bg-accent")}
        style={{ width: `${pct}%` }}
      />
    </div>
  );
}
