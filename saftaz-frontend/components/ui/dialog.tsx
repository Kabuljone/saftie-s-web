"use client";

import { X } from "lucide-react";
import { useEffect } from "react";
import { createPortal } from "react-dom";
import { lockScroll } from "@/lib/motion";
import { cn } from "@/lib/utils";

interface DialogProps {
  open: boolean;
  onClose: () => void;
  title?: string;
  children: React.ReactNode;
  className?: string;
  /** "center" = modal, "right" = side sheet (mobile nav) */
  side?: "center" | "right";
}

export function Dialog({ open, onClose, title, children, className, side = "center" }: DialogProps) {
  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && onClose();
    document.addEventListener("keydown", onKey);
    const prev = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    lockScroll(true);
    return () => {
      lockScroll(false);
      document.removeEventListener("keydown", onKey);
      document.body.style.overflow = prev;
    };
  }, [open, onClose]);

  if (!open || typeof document === "undefined") return null;

  return createPortal(
    <div className="fixed inset-0 z-[100]" role="dialog" aria-modal="true" aria-label={title}>
      <div className="absolute inset-0 bg-black/70 backdrop-blur-sm" onClick={onClose} />
      <div
        data-lenis-prevent
        className={cn(
          side === "center"
            ? "absolute left-1/2 top-1/2 max-h-[92dvh] w-[calc(100%-1.5rem)] max-w-3xl -translate-x-1/2 -translate-y-1/2 overflow-y-auto rounded-[var(--radius-card)]"
            : "absolute inset-y-0 right-0 w-[85%] max-w-sm overflow-y-auto",
          "border border-border bg-surface shadow-2xl",
          className,
        )}
      >
        <div className="sticky top-0 z-10 flex items-center justify-between gap-4 border-b border-border bg-surface/95 px-5 py-3 backdrop-blur">
          <p className="truncate font-semibold">{title}</p>
          <button
            onClick={onClose}
            className="rounded-lg p-2 text-muted hover:bg-white/5 hover:text-fg"
            aria-label="Хаах"
          >
            <X className="size-5" />
          </button>
        </div>
        {children}
      </div>
    </div>,
    document.body,
  );
}
