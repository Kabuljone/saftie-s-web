"use client";

import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from "react";
import type { Socket } from "socket.io-client";
import { useToast } from "@/components/ui/toast";
import { useAuth } from "@/hooks/use-auth";
import { usePoints } from "@/hooks/use-points";
import { apiOrigin } from "@/lib/config";
import { mockNotifications } from "@/lib/mock-data";
import { formatNumber, pointReasonLabel } from "@/lib/utils";
import { fetchCurrentStream, fetchNotifications } from "@/services/client";
import type { AppNotification, CurrentStream, GiveawayDrawnEvent, PointsUpdatedEvent } from "@/types";

const POLL_MS = 60_000;
/** Reasons that already have their own on-page feedback (no toast). */
const QUIET_REASONS = new Set(["watch_live", "daily_checkin"]);

interface RealtimeState {
  /** Latest LIVE status (server-rendered value until the socket or poll updates it). */
  current: CurrentStream;
  /** True once `current` came from the socket / poll rather than the cached page. */
  fresh: boolean;
  connected: boolean;
  unread: number;
  setUnread: (fn: (n: number) => number) => void;
}

const RealtimeContext = createContext<RealtimeState | null>(null);

/**
 * One shared Socket.IO connection to `${API}/realtime`. It only connects when the
 * API answered the session check (never in demo mode). If the socket can't connect
 * but the API is up, LIVE status falls back to polling /streams/current every 60 s.
 */
export function RealtimeProvider({ initial, children }: { initial: CurrentStream; children: React.ReactNode }) {
  const { user, loading, apiDown, demo } = useAuth();
  const { setBalance } = usePoints();
  const { show } = useToast();
  const [current, setCurrent] = useState(initial);
  const [fresh, setFresh] = useState(false);
  const [connected, setConnected] = useState(false);
  const [unread, setUnreadState] = useState(0);
  const userIdRef = useRef<string | null>(null);
  const handlersRef = useRef({ setBalance, show });
  useEffect(() => {
    handlersRef.current = { setBalance, show };
    userIdRef.current = user?.id ?? null;
  });

  const setUnread = useCallback((fn: (n: number) => number) => setUnreadState((n) => Math.max(0, fn(n))), []);

  // Unread notification count for the header bell.
  useEffect(() => {
    let cancelled = false;
    if (!user) {
      // eslint-disable-next-line react-hooks/set-state-in-effect
      setUnreadState(0);
      return;
    }
    const load = demo ? Promise.resolve(mockNotifications(Date.now())) : fetchNotifications(false);
    load
      .then((list) => {
        if (!cancelled) setUnreadState(list.filter((n) => !n.isRead).length);
      })
      .catch(() => undefined);
    return () => {
      cancelled = true;
    };
  }, [user, demo]);

  // Socket connection (re-created when the session changes so the server joins the user's room).
  const enabled = !loading && !apiDown && !demo;
  useEffect(() => {
    if (!enabled) return;
    let socket: Socket | null = null;
    let disposed = false;

    void import("socket.io-client").then(({ io }) => {
      if (disposed) return;
      socket = io(`${apiOrigin()}/realtime`, {
        path: "/socket.io",
        withCredentials: true,
        transports: ["websocket", "polling"],
        reconnectionDelayMax: 30_000,
      });
      socket.on("connect", () => setConnected(true));
      socket.on("disconnect", () => setConnected(false));
      socket.on("connect_error", () => setConnected(false));

      socket.on("stream.status", (payload: CurrentStream) => {
        if (!payload || typeof payload.live !== "boolean") return;
        setCurrent(payload);
        setFresh(true);
      });

      socket.on("points.updated", (e: PointsUpdatedEvent) => {
        handlersRef.current.setBalance(e.balance);
        if (e.delta !== 0 && !QUIET_REASONS.has(e.reason)) {
          handlersRef.current.show({
            variant: "points",
            title: `${e.delta > 0 ? "+" : ""}${formatNumber(e.delta)} оноо`,
            description: pointReasonLabel(e.reason),
          });
        }
      });

      socket.on("notification", (n: AppNotification) => {
        setUnreadState((c) => c + 1);
        handlersRef.current.show({ variant: "info", title: n.title, description: n.body ?? undefined });
      });

      socket.on("giveaway.drawn", (e: GiveawayDrawnEvent) => {
        const names = e.winners.map((w) => w.username).join(", ");
        const won = e.winners.some((w) => w.id === userIdRef.current);
        handlersRef.current.show({
          variant: "giveaway",
          duration: 9000,
          title: won ? "Баяр хүргэе! Та giveaway-д яллаа" : "Giveaway-ийн азтан тодорлоо",
          description: names ? `Азтан: ${names}` : undefined,
        });
      });
    });

    return () => {
      disposed = true;
      socket?.removeAllListeners();
      socket?.disconnect();
      setConnected(false);
    };
  }, [enabled, user?.id]);

  // Polling fallback while the socket is down but the API answers.
  useEffect(() => {
    if (!enabled || connected) return;
    const id = window.setInterval(() => {
      fetchCurrentStream()
        .then((c) => {
          setCurrent(c);
          setFresh(true);
        })
        .catch(() => undefined);
    }, POLL_MS);
    return () => window.clearInterval(id);
  }, [enabled, connected]);

  const value = useMemo(() => ({ current, fresh, connected, unread, setUnread }), [current, fresh, connected, unread, setUnread]);
  return <RealtimeContext.Provider value={value}>{children}</RealtimeContext.Provider>;
}

export function useRealtime() {
  return useContext(RealtimeContext);
}

/** LIVE status for a component: realtime value once it updates, else the server-rendered `fallback`. */
export function useCurrentStream(fallback: CurrentStream): CurrentStream {
  const ctx = useContext(RealtimeContext);
  return ctx?.fresh ? ctx.current : fallback;
}
