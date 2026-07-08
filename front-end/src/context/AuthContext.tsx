import { createContext, useCallback, useEffect, useMemo, useState } from "react";
import type { ReactNode } from "react";
import type { User } from "@/types";
import { ApiError, getStoredApiKey, setStoredApiKey, verifyApiKey } from "@/services/apiClient";

interface AuthContextValue {
  user: User | null;
  isAuthenticated: boolean;
  login: (apiKey: string) => Promise<boolean>;
  logout: () => void;
}

const STORAGE_KEY = "attribution.user";

function maskApiKey(key: string): string {
  if (key.length <= 6) {
    return "••••";
  }
  return `${key.slice(0, 4)}••••${key.slice(-4)}`;
}

export const AuthContext = createContext<AuthContextValue | null>(null);

function resolveInitialUser(): User | null {
  const stored = localStorage.getItem(STORAGE_KEY);
  if (!stored || !getStoredApiKey()) {
    return null;
  }
  try {
    return JSON.parse(stored) as User;
  } catch {
    return null;
  }
}

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<User | null>(resolveInitialUser);

  useEffect(() => {
    if (user) {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(user));
    } else {
      localStorage.removeItem(STORAGE_KEY);
    }
  }, [user]);

  const login = useCallback(async (apiKey: string) => {
    const trimmed = apiKey.trim();
    if (!trimmed) {
      return false;
    }
    try {
      const result = await verifyApiKey(trimmed);
      const app = result.apps[0];
      setStoredApiKey(trimmed);
      setUser({
        id: app?.app_id ?? "unknown",
        name: app?.name ?? "Dashboard User",
        email: maskApiKey(trimmed),
        role: "Owner",
      });
      return true;
    } catch (error) {
      if (error instanceof ApiError) {
        return false;
      }
      throw error;
    }
  }, []);

  const logout = useCallback(() => {
    setStoredApiKey(null);
    setUser(null);
  }, []);

  const value = useMemo(
    () => ({ user, isAuthenticated: user !== null, login, logout }),
    [user, login, logout],
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}
