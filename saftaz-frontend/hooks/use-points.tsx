"use client";

import { createContext, useCallback, useContext, useEffect, useMemo, useState } from "react";
import { useAuth } from "@/hooks/use-auth";
import { fetchPoints } from "@/services/client";

interface PointsState {
  /** Current balance of the logged-in viewer (null = unknown / logged out). */
  balance: number | null;
  /** Increments on every balance change, so lists (transactions) can reload. */
  version: number;
  /** Set the balance from a server answer (check-in, heartbeat, socket, giveaway entry). */
  setBalance: (balance: number) => void;
  reload: () => Promise<void>;
}

const PointsContext = createContext<PointsState | null>(null);

/** One shared points balance for the header pill, profile and community cards. */
export function PointsProvider({ children }: { children: React.ReactNode }) {
  const { user, demo } = useAuth();
  const [balance, setBal] = useState<number | null>(null);
  const [version, setVersion] = useState(0);

  const reload = useCallback(async () => {
    if (!user) {
      setBal(null);
      return;
    }
    try {
      const p = await fetchPoints(demo);
      setBal(p.balance);
    } catch {
      /* keep the last known value */
    }
  }, [user, demo]);

  useEffect(() => {
    // Sync the balance from the API whenever the session changes.
    // eslint-disable-next-line react-hooks/set-state-in-effect
    void reload();
  }, [reload]);

  const setBalance = useCallback((b: number) => {
    setBal(b);
    setVersion((v) => v + 1);
  }, []);

  const value = useMemo(() => ({ balance, version, setBalance, reload }), [balance, version, setBalance, reload]);
  return <PointsContext.Provider value={value}>{children}</PointsContext.Provider>;
}

export function usePoints() {
  const ctx = useContext(PointsContext);
  if (!ctx) throw new Error("usePoints must be used inside <PointsProvider>");
  return ctx;
}
