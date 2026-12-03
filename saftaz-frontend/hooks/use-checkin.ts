"use client";

import { useCallback, useEffect, useSyncExternalStore } from "react";
import { useToast } from "@/components/ui/toast";
import { useAuth, useOnboardingGuard } from "@/hooks/use-auth";
import { usePoints } from "@/hooks/use-points";
import { ApiError, isOnboardingRequired } from "@/services/api";
import { fetchCheckin, postCheckin } from "@/services/client";
import type { CheckinStatus } from "@/types";

/*
 * Shared check-in state: the header menu item and the CheckinCards on /community
 * and /profile read the same store, so checking in anywhere updates them all.
 */

interface Store {
  key: string | null;
  status: CheckinStatus | null;
  loading: boolean;
  pending: boolean;
  error: string | null;
}

let store: Store = { key: null, status: null, loading: false, pending: false, error: null };
const listeners = new Set<() => void>();
const set = (patch: Partial<Store>) => {
  store = { ...store, ...patch };
  listeners.forEach((l) => l());
};
const subscribe = (l: () => void) => {
  listeners.add(l);
  return () => listeners.delete(l);
};
const getSnapshot = () => store;
const empty: Store = { key: null, status: null, loading: false, pending: false, error: null };
const getServerSnapshot = () => empty;

async function load(key: string, demo: boolean) {
  set({ key, loading: true, error: null });
  try {
    const status = await fetchCheckin(demo);
    if (store.key === key) set({ status, loading: false });
  } catch {
    if (store.key === key) set({ loading: false, error: "Check-in мэдээлэл ачаалж чадсангүй" });
  }
}

export function useCheckin() {
  const { user, demo } = useAuth();
  const { setBalance } = usePoints();
  const { show } = useToast();
  const guard = useOnboardingGuard();
  const s = useSyncExternalStore(subscribe, getSnapshot, getServerSnapshot);
  const key = user ? `${user.id}:${demo ? "demo" : "api"}` : null;

  useEffect(() => {
    if (!key) {
      if (store.key !== null) set({ ...empty });
      return;
    }
    if (store.key !== key) void load(key, demo);
  }, [key, demo]);

  // When the day rolls over (nextAt passes), fetch a fresh status.
  useEffect(() => {
    if (!key || !s.status?.checkedInToday) return;
    const ms = new Date(s.status.nextAt).getTime() - Date.now();
    if (ms <= 0) return;
    const id = window.setTimeout(() => void load(key, demo), Math.min(ms + 1000, 2_147_000_000));
    return () => window.clearTimeout(id);
  }, [key, demo, s.status]);

  const checkIn = useCallback(async () => {
    if (!key || store.pending) return;
    if (!guard()) return;
    set({ pending: true, error: null });
    try {
      const r = await postCheckin(demo);
      setBalance(r.balance);
      show({ variant: "points", title: `+${r.awarded} оноо`, description: `Өдрийн check-in · ${r.streak} өдөр дараалан` });
      set({ pending: false });
      await load(key, demo);
    } catch (e) {
      if (isOnboardingRequired(e)) {
        set({ pending: false });
        guard(true);
      } else if (e instanceof ApiError && e.status === 409) {
        // Already checked in (another tab/device): resync quietly.
        set({ pending: false });
        await load(key, demo);
      } else if (e instanceof ApiError && e.status === 401) {
        set({ pending: false, error: "Дахин нэвтэрнэ үү" });
      } else {
        set({ pending: false, error: "Check-in хийж чадсангүй. Дахин оролдоно уу." });
      }
    }
  }, [key, demo, setBalance, show, guard]);

  return { status: s.status, loading: s.loading, pending: s.pending, error: s.error, checkIn, enabled: !!key };
}
