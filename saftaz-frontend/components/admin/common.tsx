"use client";

import { AlertCircle } from "lucide-react";
import { cn } from "@/lib/utils";
import { ApiError } from "@/services/api";

export function Panel({ title, actions, children, className }: { title: string; actions?: React.ReactNode; children: React.ReactNode; className?: string }) {
  return (
    <section className={cn("overflow-hidden rounded-[var(--radius-card)] border border-border bg-surface", className)}>
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-border px-5 py-4">
        <h2 className="font-semibold">{title}</h2>
        {actions}
      </div>
      {children}
    </section>
  );
}

export function ErrorNote({ error }: { error: unknown }) {
  if (!error) return null;
  const msg = error instanceof ApiError ? `${error.message} (${error.status})` : error instanceof Error ? error.message : "Алдаа гарлаа";
  return (
    <p className="m-5 flex items-center gap-2 rounded-[var(--radius-control)] bg-live/10 px-4 py-3 text-sm text-live">
      <AlertCircle className="size-4 shrink-0" /> {msg}
    </p>
  );
}

export function Th({ children, className }: { children: React.ReactNode; className?: string }) {
  return <th className={cn("px-5 py-3 text-left text-xs font-semibold uppercase tracking-wide text-muted", className)}>{children}</th>;
}

export function Td({ children, className }: { children: React.ReactNode; className?: string }) {
  return <td className={cn("px-5 py-3 align-middle", className)}>{children}</td>;
}

/** Convert ISO string to value for <input type="datetime-local"> in Ulaanbaatar time. */
export function toLocalInput(iso: string | null | undefined) {
  if (!iso) return "";
  const d = new Date(new Date(iso).getTime() + 8 * 3_600_000);
  return d.toISOString().slice(0, 16);
}

export function fromLocalInput(v: string) {
  if (!v) return null;
  return new Date(`${v}:00+08:00`).toISOString();
}
