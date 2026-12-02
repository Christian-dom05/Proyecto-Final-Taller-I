"use client";

import { useEffect, useState } from "react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { useAuthStore } from "@/store/auth-store";
import { LoginScreen } from "@/components/reservas/login-screen";
import { CalendarApp } from "@/components/reservas/calendar-app";
import { apiFetch } from "@/lib/api-client";
import { Loader2 } from "lucide-react";

function makeQueryClient() {
  return new QueryClient({
    defaultOptions: {
      queries: {
        refetchOnWindowFocus: false,
        retry: 1,
      },
    },
  });
}

let clientQueryClient: QueryClient | undefined;
function getQueryClient() {
  if (!clientQueryClient) clientQueryClient = makeQueryClient();
  return clientQueryClient;
}

export default function Home() {
  const [queryClient] = useState(getQueryClient);
  const user = useAuthStore((s) => s.user);
  const initialized = useAuthStore((s) => s.initialized);
  const setUser = useAuthStore((s) => s.setUser);
  const setInitialized = useAuthStore((s) => s.setInitialized);
  const [booting, setBooting] = useState(true);

  useEffect(() => {
    let active = true;
    (async () => {
      try {
        const res = await apiFetch("/api/auth/me");
        const data = await res.json();
        if (active) {
          setUser(data.user ?? null);
        }
      } catch {
        if (active) setUser(null);
      } finally {
        if (active) {
          setInitialized(true);
          setBooting(false);
        }
      }
    })();
    return () => {
      active = false;
    };
  }, [setUser, setInitialized]);

  return (
    <QueryClientProvider client={queryClient}>
      {booting || !initialized ? (
        <div className="min-h-screen flex items-center justify-center bg-slate-50 dark:bg-slate-950">
          <div className="flex flex-col items-center gap-3 text-muted-foreground">
            <Loader2 className="size-7 animate-spin text-violet-600" />
            <p className="text-sm">Cargando sistema de reservas...</p>
          </div>
        </div>
      ) : user ? (
        <CalendarApp />
      ) : (
        <LoginScreen />
      )}
    </QueryClientProvider>
  );
}
