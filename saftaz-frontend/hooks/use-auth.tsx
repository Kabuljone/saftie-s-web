"use client";

import { createContext, useCallback, useContext, useEffect, useMemo, useState } from "react";
import { siteConfig } from "@/lib/config";
import { mockUser } from "@/lib/mock-data";
import { ApiError, ApiUnavailableError } from "@/services/api";
import { fetchMe, logout as apiLogout } from "@/services/client";
import type { Role, User } from "@/types";

const DEMO_KEY = "saftaz_demo_session";

interface AuthState {
  user: User | null;
  loading: boolean;
  /** API could not be reached — UI may offer demo mode. */
  apiDown: boolean;
  /** True when the current session is the client-only demo user. */
  demo: boolean;
  refresh: () => Promise<void>;
  logout: () => Promise<void>;
  startDemo: () => void;
  hasRole: (...roles: Role[]) => boolean;
}

const AuthContext = createContext<AuthState | null>(null);

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [user, setUser] = useState<User | null>(null);
  const [loading, setLoading] = useState(true);
  const [apiDown, setApiDown] = useState(false);
  const [demo, setDemo] = useState(false);

  const refresh = useCallback(async () => {
    try {
      const me = await fetchMe();
      setUser(me);
      setApiDown(false);
      setDemo(false);
    } catch (err) {
      if (err instanceof ApiUnavailableError) {
        setApiDown(true);
        if (siteConfig.enableDemo && window.localStorage.getItem(DEMO_KEY) === "1") {
          setUser(mockUser(Date.now()));
          setDemo(true);
        } else {
          setUser(null);
        }
      } else if (err instanceof ApiError) {
        setApiDown(false);
        setUser(null);
      }
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    // Initial session check: syncs auth state from the external API.
    // eslint-disable-next-line react-hooks/set-state-in-effect
    void refresh();
  }, [refresh]);

  const logout = useCallback(async () => {
    window.localStorage.removeItem(DEMO_KEY);
    if (!demo) {
      try {
        await apiLogout();
      } catch {
        /* ignore — clear local state anyway */
      }
    }
    setUser(null);
    setDemo(false);
  }, [demo]);

  const startDemo = useCallback(() => {
    if (!siteConfig.enableDemo) return;
    window.localStorage.setItem(DEMO_KEY, "1");
    setUser(mockUser(Date.now()));
    setDemo(true);
  }, []);

  const value = useMemo<AuthState>(
    () => ({
      user,
      loading,
      apiDown,
      demo,
      refresh,
      logout,
      startDemo,
      hasRole: (...roles) => !!user && roles.includes(user.role),
    }),
    [user, loading, apiDown, demo, refresh, logout, startDemo],
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error("useAuth must be used inside <AuthProvider>");
  return ctx;
}
