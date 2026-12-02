import type { ReactNode } from "react";

export const inputClass =
  "block w-full min-h-12 rounded-xl border border-sand bg-white px-4 py-3 text-base focus:border-leaf focus:outline-none focus:ring-2 focus:ring-leaf/30";

export const labelClass = "mb-1 block text-sm font-medium text-bark";

export const primaryButton =
  "inline-flex min-h-12 w-full items-center justify-center rounded-xl bg-leaf px-5 py-3 text-base font-semibold text-white shadow-sm hover:bg-leaf/90 disabled:opacity-60 sm:w-auto";

export const secondaryButton =
  "inline-flex min-h-12 items-center justify-center rounded-xl border border-sand bg-white px-5 py-3 text-base font-semibold text-bark hover:bg-sand/40";

export function Card({ title, children }: { title?: string; children: ReactNode }) {
  return (
    <section className="rounded-2xl border border-sand bg-white p-5 shadow-sm sm:p-6">
      {title && <h2 className="mb-4 text-lg font-semibold">{title}</h2>}
      {children}
    </section>
  );
}

export function Notice({ tone = "info", children }: { tone?: "info" | "error" | "ok"; children: ReactNode }) {
  const styles = {
    info: "border-sand bg-sand/30 text-bark",
    error: "border-tomato/40 bg-tomato/10 text-tomato",
    ok: "border-leaf/40 bg-leaf/10 text-leaf",
  }[tone];
  return <div className={`rounded-xl border px-4 py-3 text-sm ${styles}`}>{children}</div>;
}

const BADGE_TONES = {
  green: "bg-leaf/15 text-leaf",
  amber: "bg-squash/20 text-bark",
  red: "bg-tomato/15 text-tomato",
  gray: "bg-sand/60 text-bark/80",
};

export function Badge({ tone = "gray", children }: { tone?: keyof typeof BADGE_TONES; children: ReactNode }) {
  return (
    <span className={`inline-flex items-center rounded-full px-2.5 py-0.5 text-xs font-semibold ${BADGE_TONES[tone]}`}>
      {children}
    </span>
  );
}

export const smallButton =
  "inline-flex min-h-11 items-center justify-center rounded-lg border border-sand bg-white px-3 text-sm font-medium text-bark hover:bg-sand/40";

export const dangerButton =
  "inline-flex min-h-11 items-center justify-center rounded-lg border border-tomato/40 bg-white px-3 text-sm font-medium text-tomato hover:bg-tomato/10";
