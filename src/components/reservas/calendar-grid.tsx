"use client";

import { useMemo } from "react";
import { addDays, isSameDay, format } from "date-fns";
import { es } from "date-fns/locale";
import {
  HOUR_START,
  HOUR_END,
  HOUR_SLOTS,
  timeToMinutes,
} from "@/lib/constants";
import { deptStyle } from "@/lib/dept-ui";
import type { ReservationData } from "@/lib/types";

const ROW_HEIGHT = 56; // px per hour
const HOUR_COL_WIDTH = 64; // px

interface Props {
  weekStart: Date; // Monday 00:00
  reservations: ReservationData[];
  onSlotClick: (date: Date, startHour: number) => void;
  onReservationClick: (r: ReservationData) => void;
}

function fmtHour(h: number) {
  return `${String(h).padStart(2, "0")}:00`;
}

export function CalendarGrid({ weekStart, reservations, onSlotClick, onReservationClick }: Props) {
  const days = useMemo(() => {
    return Array.from({ length: 7 }, (_, i) => addDays(weekStart, i));
  }, [weekStart]);

  const today = new Date();
  const totalHeight = (HOUR_END - HOUR_START) * ROW_HEIGHT;

  // Group reservations by day (compare local date)
  const byDay = useMemo(() => {
    const map: Record<number, ReservationData[]> = {};
    days.forEach((d, i) => (map[i] = []));
    for (const r of reservations) {
      const rd = new Date(r.fechaActividad);
      for (let i = 0; i < days.length; i++) {
        if (isSameDay(days[i], rd)) {
          map[i].push(r);
          break;
        }
      }
    }
    // sort by start time
    for (const k of Object.keys(map)) {
      map[Number(k)].sort((a, b) => timeToMinutes(a.horarioInicio) - timeToMinutes(b.horarioInicio));
    }
    return map;
  }, [days, reservations]);

  return (
    <div className="overflow-x-auto">
      <div className="min-w-[860px]">
        {/* Day headers */}
        <div className="flex border-b border-slate-200 dark:border-slate-800 sticky top-0 bg-background z-20">
          <div
            className="shrink-0 border-r border-slate-200 dark:border-slate-800"
            style={{ width: HOUR_COL_WIDTH }}
          />
          {days.map((d, i) => {
            const isToday = isSameDay(d, today);
            return (
              <div
                key={i}
                className="flex-1 min-w-[110px] px-2 py-2 border-r border-slate-200 dark:border-slate-800 last:border-r-0 text-center"
              >
                <div className="text-[11px] uppercase tracking-wide text-muted-foreground font-semibold">
                  {format(d, "EEE", { locale: es })}
                </div>
                <div
                  className={`text-base font-bold mt-0.5 inline-flex items-center justify-center size-7 rounded-full ${
                    isToday ? "bg-violet-600 text-white" : "text-foreground"
                  }`}
                >
                  {format(d, "d")}
                </div>
              </div>
            );
          })}
        </div>

        {/* Body: hour column + day columns */}
        <div className="flex">
          {/* Hour column */}
          <div className="shrink-0 border-r border-slate-200 dark:border-slate-800" style={{ width: HOUR_COL_WIDTH }}>
            {HOUR_SLOTS.map((h) => (
              <div
                key={h}
                className="relative text-[11px] text-muted-foreground pr-2 text-right border-b border-slate-100 dark:border-slate-900/70"
                style={{ height: ROW_HEIGHT }}
              >
                <span className="absolute -top-1.5 right-2 bg-background px-1">{fmtHour(h)}</span>
              </div>
            ))}
          </div>

          {/* Day columns */}
          {days.map((d, i) => {
            const isToday = isSameDay(d, today);
            return (
              <div
                key={i}
                className="relative flex-1 min-w-[110px] border-r border-slate-200 dark:border-slate-800 last:border-r-0"
                style={{ height: totalHeight }}
              >
                {/* Hour rows (clickable background) */}
                {HOUR_SLOTS.map((h) => (
                  <button
                    key={h}
                    type="button"
                    onClick={() => onSlotClick(d, h)}
                    className="block w-full border-b border-slate-100 dark:border-slate-900/70 hover:bg-violet-50/60 dark:hover:bg-violet-950/20 transition-colors cursor-pointer"
                    style={{ height: ROW_HEIGHT }}
                    aria-label={`Reservar ${format(d, "EEE d MMM", { locale: es })} a las ${fmtHour(h)}`}
                  />
                ))}
                {/* Today highlight overlay */}
                {isToday && (
                  <div className="absolute inset-0 bg-violet-50/30 dark:bg-violet-950/10 pointer-events-none" />
                )}
                {/* Reservation blocks */}
                {byDay[i].map((r) => {
                  const s = deptStyle(r.department.code);
                  const startMin = timeToMinutes(r.horarioInicio);
                  const endMin = timeToMinutes(r.horarioFin);
                  const openMin = HOUR_START * 60;
                  const top = ((startMin - openMin) / 60) * ROW_HEIGHT;
                  const height = Math.max(((endMin - startMin) / 60) * ROW_HEIGHT, 22);
                  const cancelled = r.estado === "CANCELADO";
                  return (
                    <button
                      key={r.id}
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        onReservationClick(r);
                      }}
                      className={`absolute left-1 right-1 rounded-md border text-left px-1.5 py-1 overflow-hidden shadow-sm transition-transform hover:scale-[1.02] hover:z-10 ${
                        cancelled
                          ? "bg-slate-200 text-slate-500 border-slate-300 dark:bg-slate-800 dark:text-slate-400 dark:border-slate-700 line-through opacity-60"
                          : s.blockClass
                      }`}
                      style={{ top, height }}
                      title={`${r.nombreActividad}\n${r.horarioInicio} - ${r.horarioFin}\n${r.department.name}`}
                    >
                      <div className="text-[11px] font-semibold leading-tight truncate">
                        {r.horarioInicio}–{r.horarioFin}
                      </div>
                      <div className="text-[11px] font-medium leading-tight truncate">
                        {r.nombreActividad}
                      </div>
                      {height > 44 && (
                        <div className="text-[10px] opacity-90 leading-tight truncate">
                          {r.responsable}
                        </div>
                      )}
                    </button>
                  );
                })}
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
}
