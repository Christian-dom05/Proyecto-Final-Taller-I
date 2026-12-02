"use client";

import { create } from "zustand";
import type { UserSession } from "@/lib/types";
import { getToken, setToken } from "@/lib/api-client";

interface AuthState {
  user: UserSession | null;
  loading: boolean;
  initialized: boolean;
  setUser: (user: UserSession | null) => void;
  setLoading: (loading: boolean) => void;
  setInitialized: (initialized: boolean) => void;
  logout: () => Promise<void>;
}

export const useAuthStore = create<AuthState>((set) => ({
  user: null,
  loading: false,
  initialized: false,
  setUser: (user) => set({ user }),
  setLoading: (loading) => set({ loading }),
  setInitialized: (initialized) => set({ initialized }),
  logout: async () => {
    // Clear the stored token first so no further request uses it.
    setToken(null);
    try {
      await fetch("/api/auth/logout", { method: "POST", credentials: "same-origin" });
    } catch {
      // ignore network errors during logout
    }
    set({ user: null });
  },
}));

// Re-export so callers (e.g. login screen) can persist the token on login.
export { setToken, getToken };
