"use client";

import { useState, useMemo, useCallback } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import {
  startOfWeek,
  addWeeks,
  addDays,
  format,
  isSameDay,
} from "date-fns";
import { es } from "date-fns/locale";
import { Button } from "@/components/ui/button";
import {
  Select,
  SelectContent,
  SelectGroup,
  SelectItem,
  SelectLabel,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { Calendar } from "@/components/ui/calendar";
import { ChevronLeft, ChevronRight, Plus, LogOut, CalendarDays, KeyRound } from "lucide-react";
import Image from "next/image";
import { toast } from "sonner";
import { useAuthStore } from "@/store/auth-store";
import { apiFetch } from "@/lib/api-client";
import { CalendarGrid } from "./calendar-grid";
import { ReservationForm } from "./reservation-form";
import { ChangePasswordDialog } from "./change-password-dialog";
import { deptStyle } from "@/lib/dept-ui";
import {
  AUDITORIO,
  CANCHA,
  VIEW_ALL_AULAS,
  defaultLocationView,
  getDepartmentLocations,
  isAllAulasView,
} from "@/lib/constants";
import type { ReservationData, DepartmentInfo } from "@/lib/types";

export function CalendarApp() {
  const user = useAuthStore((s) => s.user);
  const logout = useAuthStore((s) => s.logout);
  const queryClient = useQueryClient();

  const [currentDate, setCurrentDate] = useState(() => new Date());
  const [datePickerOpen, setDatePickerOpen] = useState(false);
  const weekStart = useMemo(
    () => startOfWeek(currentDate, { weekStartsOn: 1 }),
    [currentDate]
  );
  const weekEnd = useMemo(() => addDays(weekStart, 6), [weekStart]);
  // Plain "YYYY-MM-DD" keys: what the API stores and compares.
  const startKey = useMemo(() => format(weekStart, "yyyy-MM-dd"), [weekStart]);
  const endKey = useMemo(() => format(weekEnd, "yyyy-MM-dd"), [weekEnd]);

  // Locations the current department can manage (computed from constants).
  const myLocations = useMemo(
    () => getDepartmentLocations(user.department.code),
    [user.department.code]
  );
  const aulas = useMemo(
    () => myLocations.filter((l) => l.startsWith("AULA")),
    [myLocations]
  );
  const hasAuditorio = myLocations.includes(AUDITORIO);
  const hasCancha = myLocations.includes(CANCHA);

  const [selectedLocation, setSelectedLocation] = useState<string>("");
  // Derive effective view: user choice overrides the department default
  const effectiveLocation =
    selectedLocation || defaultLocationView(user.department.code);

  // Departments (for Informaciones to pick the area when creating)
  const deptsQuery = useQuery({
    queryKey: ["departments", user.id],
    enabled: !!user.id,
    queryFn: async () => {
      try {
        const res = await apiFetch("/api/departments");
        if (!res.ok) throw new Error("No autenticado");
        const data = await res.json();
        return (data?.departments as DepartmentInfo[]) ?? null;
      } catch (err) {
        throw err;
      }
    },
    staleTime: Infinity,
  });

  // Reservations for the current week + effective view (scoped by user).
  const reservationsQuery = useQuery({
    queryKey: ["reservations", user.id, startKey, endKey, effectiveLocation],
    queryFn: async () => {
      const params = new URLSearchParams({
        start: startKey,
        end: endKey,
        location: effectiveLocation,
      });
      const res = await apiFetch(`/api/reservations?${params.toString()}`);
      if (!res.ok) throw new Error("No autenticado");
      const data = await res.json();
      return (data.reservations as ReservationData[]) ?? [];
    },
    enabled: !!user.id,
  });

  const reservations = reservationsQuery.data ?? [];

  const [formOpen, setFormOpen] = useState(false);
  const [editing, setEditing] = useState<ReservationData | null>(null);
  const [defaultDate, setDefaultDate] = useState("");
  const [defaultStartHour, setDefaultStartHour] = useState<number | undefined>();
  const [defaultEndHour, setDefaultEndHour] = useState<number | undefined>();
  const [cpOpen, setCpOpen] = useState(false);

  const refresh = useCallback(() => {
    queryClient.invalidateQueries({ queryKey: ["reservations"] });
  }, [queryClient]);

  function openCreate(date?: Date, hour?: number) {
    setEditing(null);
    const base = date ?? new Date();
    setDefaultDate(format(base, "yyyy-MM-dd"));
    setDefaultStartHour(hour);
    setDefaultEndHour(hour !== undefined ? hour + 1 : undefined);
    setFormOpen(true);
  }

  function openEdit(r: ReservationData) {
    setEditing(r);
    setDefaultDate("");
    setDefaultStartHour(undefined);
    setDefaultEndHour(undefined);
    setFormOpen(true);
  }

  function handleSlotClick(date: Date, hour: number) {
    openCreate(date, hour);
  }

  function goPrev() {
    setCurrentDate((d) => addWeeks(d, -1));
  }
  function goNext() {
    setCurrentDate((d) => addWeeks(d, 1));
  }
  function goToday() {
    setCurrentDate(new Date());
  }
  function goToDate(d: Date | undefined) {
    if (!d) return;
    setCurrentDate(d);
    setDatePickerOpen(false);
  }

  async function handleLogout() {
    await logout();
    toast.success("Sesión cerrada");
  }

  if (!user) return null;

  const s = deptStyle(user.department.code);
  const sameMonth = isSameDay(weekStart, weekEnd) || weekStart.getMonth() === weekEnd.getMonth();
  const weekLabel = sameMonth
    ? `${format(weekStart, "d", { locale: es })} – ${format(weekEnd, "d 'de' MMMM yyyy", { locale: es })}`
    : `${format(weekStart, "d MMM", { locale: es })} – ${format(weekEnd, "d MMM yyyy", { locale: es })}`;

  const loading = reservationsQuery.isLoading;
  const viewingAllAulas = isAllAulasView(effectiveLocation);

  return (
    <div className="min-h-screen flex flex-col bg-sky-50/60 dark:bg-slate-950">
      {/* Header */}
      <header className="sticky top-0 z-30 border-b border-sky-200/80 dark:border-slate-800 bg-white/95 backdrop-blur supports-[backdrop-filter]:bg-white/80 dark:bg-slate-950/95">
        <div className="mx-auto max-w-[1400px] px-4 py-3 flex items-center justify-between gap-3">
          <div className="flex items-center gap-3 min-w-0">
            <div className="h-10 w-auto shrink-0 flex items-center">
              <Image
                src="/renur-logo.png"
                alt="Logo Renur"
                width={82}
                height={38}
                className="h-9 w-auto"
                priority
              />
            </div>
            <div className="hidden sm:block min-w-0 border-l border-sky-200 dark:border-slate-800 pl-3">
              <h1 className="text-lg font-bold tracking-tight text-blue-900 dark:text-white truncate leading-tight">
                Renur
              </h1>
            </div>
          </div>
          <div className="flex items-center gap-2 sm:gap-3">
            <div
              className={`hidden sm:flex items-center gap-2 rounded-full border px-3 py-1 text-xs font-semibold ${s.badgeClass}`}
            >
              <span className={`size-2 rounded-full ${s.dotClass}`} />
              {user.displayName}
            </div>
            <Button
              variant="ghost"
              size="sm"
              onClick={() => setCpOpen(true)}
              aria-label="Cambiar contraseña"
              title="Cambiar contraseña"
              className="text-muted-foreground hover:text-blue-700"
            >
              <KeyRound className="size-4" />
              <span className="hidden sm:inline">Contraseña</span>
            </Button>
            <Button
              variant="ghost"
              size="sm"
              onClick={handleLogout}
              className="text-muted-foreground hover:text-blue-700"
            >
              <LogOut className="size-4 mr-1.5" />
              <span className="hidden sm:inline">Salir</span>
            </Button>
          </div>
        </div>
      </header>

      <main className="flex-1 mx-auto w-full max-w-[1400px] px-4 py-4 flex flex-col gap-4">
        {/* Toolbar */}
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex items-center gap-2">
            <Button variant="outline" size="sm" onClick={goToday} className="border-sky-200 dark:border-slate-800">
              Hoy
            </Button>
            <div className="flex items-center gap-1">
              <Button variant="outline" size="icon" onClick={goPrev} aria-label="Semana anterior" className="border-sky-200 dark:border-slate-800">
                <ChevronLeft className="size-4" />
              </Button>
              <Button variant="outline" size="icon" onClick={goNext} aria-label="Semana siguiente" className="border-sky-200 dark:border-slate-800">
                <ChevronRight className="size-4" />
              </Button>
            </div>
            {/* Ir a fecha: navegador rápido por mes/año */}
            <Popover open={datePickerOpen} onOpenChange={setDatePickerOpen}>
              <PopoverTrigger asChild>
                <Button
                  variant="outline"
                  size="icon"
                  aria-label="Ir a una fecha"
                  title="Ir a una fecha"
                  className="border-sky-200 dark:border-slate-800"
                >
                  <CalendarDays className="size-4" />
                </Button>
              </PopoverTrigger>
              <PopoverContent className="w-auto p-0" align="start">
                <Calendar
                  mode="single"
                  selected={currentDate}
                  onSelect={goToDate}
                  locale={es}
                  weekStartsOn={1}
                  captionLayout="dropdown"
                  startMonth={new Date(2024, 0)}
                  endMonth={new Date(2032, 11)}
                  formatters={{
                    formatMonthDropdown: (date) => format(date, "MMM", { locale: es }),
                    formatYearDropdown: (date) => format(date, "yyyy", { locale: es }),
                  }}
                  autoFocus
                />
              </PopoverContent>
            </Popover>
            <div className="ml-1 text-sm sm:text-base font-semibold capitalize text-blue-950 dark:text-slate-100">
              {weekLabel}
            </div>
          </div>

          <div className="flex items-center gap-2">
            <Select value={effectiveLocation} onValueChange={setSelectedLocation}>
              <SelectTrigger className="w-[190px] sm:w-[230px] bg-white dark:bg-slate-950">
                <SelectValue placeholder="Ambiente..." />
              </SelectTrigger>
              <SelectContent className="max-h-80">
                <SelectGroup>
                  <SelectLabel>Ambientes</SelectLabel>
                  {aulas.length > 0 && (
                    <SelectItem value={VIEW_ALL_AULAS}>
                      Todas las aulas
                    </SelectItem>
                  )}
                  {hasCancha && (
                    <SelectItem value={CANCHA}>Cancha</SelectItem>
                  )}
                  {hasAuditorio && (
                    <SelectItem value={AUDITORIO}>Auditorio</SelectItem>
                  )}
                </SelectGroup>
                {aulas.length > 0 && (
                  <SelectGroup>
                    <SelectLabel>Aulas</SelectLabel>
                    {aulas.map((aula) => (
                      <SelectItem key={aula} value={aula}>
                        {aula}
                      </SelectItem>
                    ))}
                  </SelectGroup>
                )}
              </SelectContent>
            </Select>

            <Button onClick={() => openCreate()} size="sm" className="shrink-0">
              <Plus className="size-4 mr-1.5" />
              <span className="hidden sm:inline">Nueva reserva</span>
              <span className="sm:hidden">Nueva</span>
            </Button>
          </div>
        </div>

        {/* Legend (Informaciones) */}
        {user.department.canManageAll && (
          <div className="flex flex-wrap items-center gap-3 text-xs">
            {["SALA_DOCENTE", "MARKETING", "PLATAFORMA_ESTUDIANTIL"].map((code) => {
              const ds = deptStyle(code);
              return (
                <span key={code} className="inline-flex items-center gap-1.5 text-muted-foreground">
                  <span className={`size-2.5 rounded-sm ${ds.dotClass}`} />
                  {ds.label}
                </span>
              );
            })}
          </div>
        )}

        {/* Calendar */}
        <div className="rounded-xl border border-sky-200/80 dark:border-slate-800 bg-white dark:bg-slate-950 shadow-sm overflow-hidden">
          {loading ? (
            <div className="h-[480px] flex items-center justify-center text-muted-foreground text-sm">
              Cargando reservas...
            </div>
          ) : (
            <CalendarGrid
              weekStart={weekStart}
              reservations={reservations}
              showLocation={viewingAllAulas}
              onSlotClick={handleSlotClick}
              onReservationClick={openEdit}
            />
          )}
        </div>
      </main>

      <footer className="mt-auto border-t border-sky-200/80 dark:border-slate-800 bg-white dark:bg-slate-950">
        <div className="mx-auto max-w-[1400px] px-4 py-3 text-xs text-muted-foreground flex items-center justify-center sm:justify-between gap-1">
          <span>Renur · {user.department.name}</span>
        </div>
      </footer>

      {/* Change password dialog */}
      <ChangePasswordDialog open={cpOpen} onOpenChange={setCpOpen} />

      {/* Reservation form dialog */}
      <ReservationForm
        open={formOpen}
        onOpenChange={setFormOpen}
        user={user}
        departments={deptsQuery.data ?? []}
        initial={editing}
        defaultDate={defaultDate}
        defaultStartHour={defaultStartHour}
        defaultEndHour={defaultEndHour}
        defaultLocation={viewingAllAulas ? "" : effectiveLocation}
        onSaved={refresh}
      />
    </div>
  );
}
