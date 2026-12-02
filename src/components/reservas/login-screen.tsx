"use client";

import { useState } from "react";
import { useAuthStore } from "@/store/auth-store";
import { setToken } from "@/lib/api-client";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Card, CardContent, CardDescription, CardFooter, CardHeader, CardTitle } from "@/components/ui/card";
import { CalendarDays, Lock, User, Loader2, Eye, EyeOff } from "lucide-react";
import Image from "next/image";
import { DEFAULT_CREDENTIALS } from "@/lib/constants";
import { deptStyle } from "@/lib/dept-ui";
import { toast } from "sonner";

export function LoginScreen() {
  const setUser = useAuthStore((s) => s.setUser);
  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");
  const [showPwd, setShowPwd] = useState(false);
  const [loading, setLoading] = useState(false);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!username || !password) {
      toast.error("Ingrese usuario y contraseña");
      return;
    }
    setLoading(true);
    try {
      const res = await fetch("/api/auth/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ username, password }),
        credentials: "same-origin",
      });
      const data = await res.json();
      if (!res.ok) {
        toast.error(data.error ?? "Error al iniciar sesión");
        return;
      }
      // Persist the session token (primary auth mechanism, works in iframes
      // where cookies may be blocked).
      if (data.token) setToken(data.token);
      setUser(data);
      toast.success(`Bienvenido, ${data.displayName}`);
    } catch {
      toast.error("Error de red al iniciar sesión");
    } finally {
      setLoading(false);
    }
  }

  function fillDemo(u: string, p: string) {
    setUsername(u);
    setPassword(p);
  }

  return (
    <div className="min-h-screen flex flex-col items-center justify-center bg-gradient-to-br from-sky-100 via-white to-amber-50 dark:from-slate-950 dark:via-slate-900 dark:to-slate-950 p-4 relative overflow-hidden">
      {/* Decorative brand shapes */}
      <div className="pointer-events-none absolute -top-24 -right-24 size-72 rounded-full bg-amber-300/30 blur-3xl" />
      <div className="pointer-events-none absolute -bottom-32 -left-24 size-96 rounded-full bg-sky-300/30 blur-3xl" />

      <div className="w-full max-w-md relative">
        <div className="flex flex-col items-center mb-6">
          <div className="bg-white rounded-2xl px-5 py-3 shadow-lg shadow-sky-200/60 border border-sky-100 mb-3">
            <Image
              src="/renur-logo.png"
              alt="Logo Renur"
              width={140}
              height={65}
              className="h-14 w-auto"
              priority
            />
          </div>
          <h1 className="text-3xl font-bold tracking-tight text-blue-900 dark:text-slate-50">
            Renur
          </h1>
          <p className="text-sm text-muted-foreground mt-1 text-center">
            Sistema de Reservas de Ambientes
          </p>
        </div>

        <Card className="shadow-xl border-sky-200/70 dark:border-slate-800">
          <CardHeader>
            <CardTitle className="text-lg text-blue-950 dark:text-slate-100">Iniciar sesión</CardTitle>
            <CardDescription>
              Ingrese las credenciales de su departamento para continuar.
            </CardDescription>
          </CardHeader>
          <form onSubmit={handleSubmit}>
            <CardContent className="space-y-4">
              <div className="space-y-2">
                <Label htmlFor="username">Usuario</Label>
                <div className="relative">
                  <User className="absolute left-3 top-1/2 -translate-y-1/2 size-4 text-muted-foreground" />
                  <Input
                    id="username"
                    value={username}
                    onChange={(e) => setUsername(e.target.value)}
                    placeholder="usuario"
                    className="pl-9"
                    autoComplete="username"
                    disabled={loading}
                  />
                </div>
              </div>
              <div className="space-y-2">
                <Label htmlFor="password">Contraseña</Label>
                <div className="relative">
                  <Lock className="absolute left-3 top-1/2 -translate-y-1/2 size-4 text-muted-foreground" />
                  <Input
                    id="password"
                    type={showPwd ? "text" : "password"}
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder="••••••••"
                    className="pl-9 pr-10"
                    autoComplete="current-password"
                    disabled={loading}
                  />
                  <button
                    type="button"
                    onClick={() => setShowPwd((v) => !v)}
                    className="absolute right-3 top-1/2 -translate-y-1/2 text-muted-foreground hover:text-foreground transition-colors"
                    tabIndex={-1}
                    aria-label={showPwd ? "Ocultar contraseña" : "Mostrar contraseña"}
                  >
                    {showPwd ? <EyeOff className="size-4" /> : <Eye className="size-4" />}
                  </button>
                </div>
              </div>
            </CardContent>
            <CardFooter className="flex flex-col gap-3">
              <Button type="submit" className="w-full" disabled={loading}>
                {loading ? (
                  <>
                    <Loader2 className="size-4 mr-2 animate-spin" /> Ingresando...
                  </>
                ) : (
                  <>
                    <CalendarDays className="size-4 mr-2" /> Ingresar
                  </>
                )}
              </Button>
            </CardFooter>
          </form>
        </Card>

        <div className="mt-5 rounded-lg border border-dashed border-sky-300 dark:border-slate-700 bg-white/70 dark:bg-slate-900/40 p-3">
          <p className="text-xs font-semibold text-muted-foreground mb-2 uppercase tracking-wide">
            Cuentas de demostración (clic para autocompletar)
          </p>
          <div className="grid grid-cols-1 gap-2">
            {DEFAULT_CREDENTIALS.map((c) => {
              const s = deptStyle(c.department);
              return (
                <button
                  key={c.username}
                  type="button"
                  onClick={() => fillDemo(c.username, c.password)}
                  className="flex items-center justify-between rounded-md border border-sky-200 dark:border-slate-800 bg-white dark:bg-slate-950 px-3 py-2 text-left hover:border-blue-400 dark:hover:border-blue-800 hover:bg-sky-50/60 dark:hover:bg-sky-950/20 transition-colors"
                >
                  <span className="flex items-center gap-2">
                    <span className={`size-2 rounded-full ${s.dotClass}`} />
                    <span className="text-sm font-medium">{c.username}</span>
                  </span>
                  <span className="text-xs text-muted-foreground font-mono">{c.password}</span>
                </button>
              );
            })}
          </div>
        </div>
      </div>
    </div>
  );
}
