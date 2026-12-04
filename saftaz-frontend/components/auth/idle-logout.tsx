"use client";

import { Clock } from "lucide-react";
import { usePathname, useRouter } from "next/navigation";
import { useCallback, useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { Button } from "@/components/ui/button";
import {
  DEFAULT_IDLE_SECONDS,
  IDLE_LOGOUT_KEY,
  PING_INTERVAL_MS,
  broadcastIdleLogout,
  lastActivity,
  lastPing,
  markActivity,
  markPing,
} from "@/lib/activity";
import { lockScroll } from "@/lib/motion";
import { onSessionExpired } from "@/services/api";
import { logout as apiLogout, pingActivity } from "@/services/client";
import type { User } from "@/types";

const ACTIVITY_EVENTS = ["pointerdown", "keydown", "touchstart", "wheel", "scroll"] as const;
const CHECK_EVERY_MS = 5_000;

/**
 * 5-minute inactivity logout (real sessions only, not demo).
 * - user input and the LIVE player (useKeepAlive) count as activity, shared between tabs;
 * - pings POST /auth/activity at most every 30 s while active, so the server session stays alive;
 * - after the idle timeout (server value, default 300 s) logs out every tab and shows a popup;
 * - also shows the popup whenever the API answers 401 SESSION_EXPIRED.
 */
export function IdleLogout({ user, demo, setUser }: { user: User | null; demo: boolean; setUser: (u: User | null) => void }) {
  const [open, setOpen] = useState(false);
  const openRef = useRef(false);
  const idleMs = useRef(DEFAULT_IDLE_SECONDS * 1000);
  const pinging = useRef(false);
  const active = !!user && !demo;
  const activeRef = useRef(active);
  useEffect(() => {
    activeRef.current = active;
    openRef.current = open;
  });

  const endSession = useCallback(
    (callApi: boolean) => {
      setUser(null);
      setOpen(true);
      if (callApi) void apiLogout().catch(() => undefined);
    },
    [setUser],
  );

  // Any API call that answers SESSION_EXPIRED (also the first /auth/me after coming back).
  // The server clears the cookies with that answer, so it fires once per ended session.
  useEffect(
    () =>
      onSessionExpired(() => {
        if (openRef.current) return;
        broadcastIdleLogout();
        endSession(false);
      }),
    [endSession],
  );

  // Another tab logged out because of inactivity (activity itself is shared through lastActivity()).
  useEffect(() => {
    const onStorage = (e: StorageEvent) => {
      if (e.key === IDLE_LOGOUT_KEY && e.newValue && activeRef.current) endSession(false);
    };
    window.addEventListener("storage", onStorage);
    return () => window.removeEventListener("storage", onStorage);
  }, [endSession]);

  useEffect(() => {
    if (!active) return;

    const ping = async () => {
      if (pinging.current) return;
      pinging.current = true;
      markPing();
      try {
        const r = await pingActivity();
        if (r?.idleTimeout && r.idleTimeout > 0) idleMs.current = r.idleTimeout * 1000;
      } catch {
        // SESSION_EXPIRED is handled by onSessionExpired; other errors (offline, older API) are ignored.
      } finally {
        pinging.current = false;
      }
    };

    const check = () => {
      const now = Date.now();
      const last = lastActivity();
      if (now - last >= idleMs.current) {
        broadcastIdleLogout();
        endSession(true);
        return;
      }
      if (last > lastPing() && now - lastPing() >= PING_INTERVAL_MS) void ping();
    };

    let lastMove = 0;
    const onActivity = () => {
      markActivity();
      if (Date.now() - lastPing() >= PING_INTERVAL_MS) check();
    };
    const onMove = () => {
      const now = Date.now();
      if (now - lastMove < 5_000) return;
      lastMove = now;
      onActivity();
    };
    const onVisible = () => {
      if (document.visibilityState === "visible") check();
    };

    // Loading / opening the site is activity; sync the server right away.
    markActivity();
    void ping();

    ACTIVITY_EVENTS.forEach((ev) => window.addEventListener(ev, onActivity, { passive: true, capture: true }));
    window.addEventListener("mousemove", onMove, { passive: true });
    document.addEventListener("visibilitychange", onVisible);
    const id = window.setInterval(check, CHECK_EVERY_MS);
    return () => {
      ACTIVITY_EVENTS.forEach((ev) => window.removeEventListener(ev, onActivity, { capture: true }));
      window.removeEventListener("mousemove", onMove);
      document.removeEventListener("visibilitychange", onVisible);
      window.clearInterval(id);
    };
  }, [active, endSession]);

  return <LoggedOutDialog open={open} onClose={() => setOpen(false)} />;
}

function LoggedOutDialog({ open, onClose }: { open: boolean; onClose: () => void }) {
  const router = useRouter();
  const pathname = usePathname();
  const boxRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!open) return;
    const prevFocus = document.activeElement as HTMLElement | null;
    boxRef.current?.querySelector<HTMLElement>("button")?.focus();
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        onClose();
        return;
      }
      if (e.key !== "Tab" || !boxRef.current) return;
      // Focus trap: cycle between the dialog's buttons.
      const items = Array.from(boxRef.current.querySelectorAll<HTMLElement>("button, a[href]"));
      if (!items.length) return;
      const first = items[0];
      const last = items[items.length - 1];
      if (e.shiftKey && document.activeElement === first) {
        e.preventDefault();
        last.focus();
      } else if (!e.shiftKey && document.activeElement === last) {
        e.preventDefault();
        first.focus();
      }
    };
    document.addEventListener("keydown", onKey);
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    lockScroll(true);
    return () => {
      document.removeEventListener("keydown", onKey);
      document.body.style.overflow = prevOverflow;
      lockScroll(false);
      prevFocus?.focus?.();
    };
  }, [open, onClose]);

  if (!open || typeof document === "undefined") return null;

  const next = pathname && !/^\/(login|signup|forgot-password|welcome)/.test(pathname) && pathname !== "/" ? `?next=${encodeURIComponent(pathname)}` : "";

  return createPortal(
    <div className="fixed inset-0 z-[150] flex items-center justify-center p-4">
      <div className="absolute inset-0 bg-black/70 backdrop-blur-sm" onClick={onClose} aria-hidden="true" />
      <div
        ref={boxRef}
        role="alertdialog"
        aria-modal="true"
        aria-labelledby="idle-title"
        aria-describedby="idle-desc"
        className="animate-in relative w-full max-w-sm rounded-[24px] border border-border bg-[#171722] p-6 text-center shadow-2xl"
      >
        <span className="mx-auto flex size-12 items-center justify-center rounded-full bg-warning/10 text-warning ring-1 ring-warning/30">
          <Clock className="size-6" />
        </span>
        <h2 id="idle-title" className="mt-4 font-display text-lg font-bold">Системээс гарлаа</h2>
        <p id="idle-desc" className="mt-2 text-sm text-muted">Та 5 минут идэвхгүй байсан тул системээс гарлаа.</p>
        <div className="mt-6 grid gap-2 sm:grid-cols-2">
          <Button
            onClick={() => {
              onClose();
              router.push(`/login${next}`);
            }}
          >
            Дахин нэвтрэх
          </Button>
          <Button variant="secondary" onClick={onClose}>
            Хаах
          </Button>
        </div>
      </div>
    </div>,
    document.body,
  );
}
