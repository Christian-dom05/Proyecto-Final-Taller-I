"use client";

import { useMemo } from "react";
import { addDays, isSameDay, format } from "date-fns";
import { es } from "date-fns/locale";
import {
  HOUR_START,
  HOUR_END,
  HOUR_SLOTS,
  timeToMinutes,
  tipoReservaLabel,
} from "@/lib/constants";
import { deptStyle } from "@/lib/dept-ui";
import type { ReservationData } from "@/lib/types";

const ROW_HEIGHT = 56; // px per hour
const HOUR_COL_WIDTH = 64; // px

interface Props {
  weekStart: Date; // Monday 00:00
  reservations: ReservationData[];
  showLocation?: boolean; // show the aula name on each block (aggregate "Aula" view)
  onSlotClick: (date: Date, startHour: number) => void;
  onReservationClick: (r: ReservationData) => void;
}

interface LaidOutEvent {
  event: ReservationData;
  lane: number; // 0-based column inside its cluster
  lanes: number; // total parallel columns inside its cluster
}

// Split a day's events into clusters of time-overlapping events and assign
// lanes (columns) inside each cluster so parallel reservations (e.g. several
// aulas reserved at the same hour) render side by side instead of stacking.
function layoutEvents(events: ReservationData[]): LaidOutEvent[] {
  const sorted = [...events].sort(
    (a, b) =>
      timeToMinutes(a.horarioInicio) - timeToMinutes(b.horarioInicio) ||
      timeToMinutes(a.horarioFin) - timeToMinutes(b.horarioFin)
  );
  const out: LaidOutEvent[] = [];
  let clusterLaneEnds: number[] = [];
  let clusterEvents: LaidOutEvent[] = [];

  const flush = () => {
    if (clusterEvents.length === 0) return;
    for (const e of clusterEvents) e.lanes = clusterLaneEnds.length;
    out.push(...clusterEvents);
    clusterLaneEnds = [];
    clusterEvents = [];
  };

  for (const ev of sorted) {
    const start = timeToMinutes(ev.horarioInicio);
    const end = timeToMinutes(ev.horarioFin);
    const clusterEnd = clusterLaneEnds.length
      ? Math.max(...clusterLaneEnds)
      : -1;
    // No overlap with the current cluster: close it and start a new one.
    if (clusterEvents.length > 0 && start >= clusterEnd) {
      flush();
    }
    // First lane whose last event ends before this one starts.
    let lane = clusterLaneEnds.findIndex((laneEnd) => laneEnd <= start);
    if (lane === -1) {
      lane = clusterLaneEnds.length;
      clusterLaneEnds.push(end);
    } else {
      clusterLaneEnds[lane] = end;
    }
    clusterEvents.push({ event: ev, lane, lanes: 1 });
  }
  flush();
  return out;
}

function fmtHour(h: number) {
  return `${String(h).padStart(2, "0")}:00`;
}

export function CalendarGrid({
  weekStart,
  reservations,
  showLocation = false,
  onSlotClick,
  onReservationClick,
}: Props) {
  const days = useMemo(() => {
    return Array.from({ length: 7 }, (_, i) => addDays(weekStart, i));
  }, [weekStart]);

  const today = new Date();
  const totalHeight = (HOUR_END - HOUR_START) * ROW_HEIGHT;

  // Group reservations by day. fechaActividad is a plain "YYYY-MM-DD" string,
  // so matching against the locally formatted day key is timezone-proof.
  const byDay = useMemo(() => {
    const map: Record<number, LaidOutEvent[]> = {};
    const keys = days.map((d) => format(d, "yyyy-MM-dd"));
    days.forEach((_, i) => (map[i] = []));
    for (const r of reservations) {
      const idx = keys.indexOf(r.fechaActividad);
      if (idx !== -1) {
        map[idx].push({ event: r, lane: 0, lanes: 1 });
      }
    }
    for (const k of Object.keys(map)) {
      map[Number(k)] = layoutEvents(map[Number(k)].map((e) => e.event));
    }
    return map;
  }, [days, reservations]);

  return (
    <div className="overflow-x-auto">
      <div className="min-w-[860px]">
        {/* Day headers */}
        <div className="flex border-b border-sky-200/80 dark:border-slate-800 sticky top-0 bg-background z-20">
          <div
            className="shrink-0 border-r border-sky-200/80 dark:border-slate-800"
            style={{ width: HOUR_COL_WIDTH }}
          />
          {days.map((d, i) => {
            const isToday = isSameDay(d, today);
            return (
              <div
                key={i}
                className="flex-1 min-w-[110px] px-2 py-2 border-r border-sky-200/80 dark:border-slate-800 last:border-r-0 text-center"
              >
                <div className="text-[11px] uppercase tracking-wide text-muted-foreground font-semibold">
                  {format(d, "EEE", { locale: es })}
                </div>
                <div
                  className={`text-base font-bold mt-0.5 inline-flex items-center justify-center size-7 rounded-full ${
                    isToday
                      ? "bg-amber-400 text-slate-900 shadow-sm shadow-amber-300"
                      : "text-foreground"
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
          <div
            className="shrink-0 border-r border-sky-200/80 dark:border-slate-800"
            style={{ width: HOUR_COL_WIDTH }}
          >
            {HOUR_SLOTS.map((h) => (
              <div
                key={h}
                className="relative text-[11px] text-muted-foreground pr-2 text-right border-b border-sky-100 dark:border-slate-900/70"
                style={{ height: ROW_HEIGHT }}
              >
                <span className="absolute -top-1.5 right-2 bg-background px-1">
                  {fmtHour(h)}
                </span>
              </div>
            ))}
          </div>

          {/* Day columns */}
          {days.map((d, i) => {
            const isToday = isSameDay(d, today);
            return (
              <div
                key={i}
                className="relative flex-1 min-w-[110px] border-r border-sky-200/80 dark:border-slate-800 last:border-r-0"
                style={{ height: totalHeight }}
              >
                {/* Hour rows (clickable background) */}
                {HOUR_SLOTS.map((h) => (
                  <button
                    key={h}
                    type="button"
                    onClick={() => onSlotClick(d, h)}
                    className="block w-full border-b border-sky-100 dark:border-slate-900/70 hover:bg-sky-50 dark:hover:bg-sky-950/20 transition-colors cursor-pointer"
                    style={{ height: ROW_HEIGHT }}
                    aria-label={`Reservar ${format(d, "EEE d MMM", { locale: es })} a las ${fmtHour(h)}`}
                  />
                ))}
                {/* Today highlight overlay */}
                {isToday && (
                  <div className="absolute inset-0 bg-amber-50/50 dark:bg-amber-950/10 pointer-events-none" />
                )}
                {/* Reservation blocks */}
                {byDay[i].map(({ event: r, lane, lanes }) => {
                  const s = deptStyle(r.department.code);
                  const startMin = timeToMinutes(r.horarioInicio);
                  const endMin = timeToMinutes(r.horarioFin);
                  const openMin = HOUR_START * 60;
                  const top = ((startMin - openMin) / 60) * ROW_HEIGHT;
                  const height = Math.max(
                    ((endMin - startMin) / 60) * ROW_HEIGHT,
                    22
                  );
                  const cancelled = r.estado === "CANCELADO";
                  const widthPct = 100 / lanes;
                  return (
                    <button
                      key={r.id}
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        onReservationClick(r);
                      }}
                      className={`absolute rounded-md border text-left px-1.5 py-1 overflow-hidden shadow-sm transition-transform hover:scale-[1.02] hover:z-10 ${
                        cancelled
                          ? "bg-slate-200 text-slate-500 border-slate-300 dark:bg-slate-800 dark:text-slate-400 dark:border-slate-700 line-through opacity-60"
                          : s.blockClass
                      }`}
                      style={{
                        top,
                        height,
                        left: `calc(${lane * widthPct}% + 2px)`,
                        width: `calc(${widthPct}% - 4px)`,
                      }}
                      title={`${r.nombreActividad}\n${r.horarioInicio} - ${r.horarioFin}\n${r.lugar}\n${r.department.name}\n${tipoReservaLabel(r.tipoReserva)}\nReservada: ${format(new Date(r.marcaTemporal), "d MMM yyyy, HH:mm", { locale: es })}`}
                    >
                      {showLocation && (
                        <div className="text-[10px] font-bold uppercase leading-tight truncate opacity-90">
                          {r.lugar}
                        </div>
                      )}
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
                      {r.tipoReserva !== "INTERNA" && (
                        <div className="text-[9px] font-bold uppercase leading-tight truncate opacity-80">
                          {r.tipoReserva.includes("ALQUILER") ? "Alquiler" : "Préstamo"}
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
