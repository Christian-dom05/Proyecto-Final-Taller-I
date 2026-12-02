// Constants for the reservation system

export const DEPARTMENTS = {
  SALA_DOCENTE: {
    code: "SALA_DOCENTE",
    name: "Sala Docente",
    locationType: "AULA",
    canManageAll: false,
  },
  MARKETING: {
    code: "MARKETING",
    name: "Marketing",
    locationType: "AUDITORIO",
    canManageAll: false,
  },
  PLATAFORMA_ESTUDIANTIL: {
    code: "PLATAFORMA_ESTUDIANTIL",
    name: "Plataforma Estudiantil",
    locationType: "CANCHA",
    canManageAll: false,
  },
  INFORMACIONES: {
    code: "INFORMACIONES",
    name: "Informaciones",
    locationType: "NONE",
    canManageAll: true,
  },
} as const;

export type DepartmentCode = keyof typeof DEPARTMENTS;

// Build the list of Aulas available for Sala Docente
function buildAulaList(): string[] {
  const ranges: [number, number][] = [
    [104, 112],
    [201, 204],
    [208, 216],
    [308, 316],
    [401, 411],
  ];
  const aulas: string[] = [];
  for (const [start, end] of ranges) {
    for (let i = start; i <= end; i++) {
      aulas.push(`AULA ${i}`);
    }
  }
  return aulas;
}

export const AULA_LIST = buildAulaList();

export const AUDITORIO = "AUDITORIO";
export const CANCHA = "CANCHA";

// All locations grouped
export const LOCATION_GROUPS = [
  { label: "Aulas", type: "AULA", items: AULA_LIST },
  { label: "Auditorio", type: "AUDITORIO", items: [AUDITORIO] },
  { label: "Cancha", type: "CANCHA", items: [CANCHA] },
] as const;

// Time config: reservations only from 7am to 10pm
export const HOUR_START = 7; // 7am
export const HOUR_END = 22; // 10pm (22:00)

// Generate hour slots for the calendar grid (7, 8, ..., 21 -> rows represent starting hour)
export const HOUR_SLOTS: number[] = [];
for (let h = HOUR_START; h < HOUR_END; h++) {
  HOUR_SLOTS.push(h);
}

export const RESERVATION_TYPES = ["INTERNA", "EXTERNA - ALQUILER"] as const;
export type ReservationType = (typeof RESERVATION_TYPES)[number];

export const RESERVATION_STATES = ["CONFIRMADO", "CANCELADO"] as const;
export type ReservationState = (typeof RESERVATION_STATES)[number];

// Default credentials per department (seeded)
export const DEFAULT_CREDENTIALS = [
  { username: "sala.docente", password: "sala2026", department: "SALA_DOCENTE" },
  { username: "marketing", password: "mkt2026", department: "MARKETING" },
  { username: "plataforma", password: "plat2026", department: "PLATAFORMA_ESTUDIANTIL" },
  { username: "informaciones", password: "info2026", department: "INFORMACIONES" },
] as const;

// Helper: get locations a department can reserve
export function getDepartmentLocations(departmentCode: string): string[] {
  switch (departmentCode) {
    case "SALA_DOCENTE":
      return AULA_LIST;
    case "MARKETING":
      return [AUDITORIO];
    case "PLATAFORMA_ESTUDIANTIL":
      return [CANCHA];
    case "INFORMACIONES":
      // Informaciones can manage all -> show all locations for viewing/managing
      return [...AULA_LIST, AUDITORIO, CANCHA];
    default:
      return [];
  }
}

// Helper: does this department manage a given location?
export function canManageLocation(departmentCode: string, location: string): boolean {
  if (departmentCode === "INFORMACIONES") return true;
  const locs = getDepartmentLocations(departmentCode);
  return locs.includes(location);
}

// Helper: location type from location name
export function locationTypeOf(location: string): "AULA" | "AUDITORIO" | "CANCHA" {
  if (location.startsWith("AULA")) return "AULA";
  if (location === AUDITORIO) return "AUDITORIO";
  if (location === CANCHA) return "CANCHA";
  return "AULA";
}

// Time helpers
export function timeToMinutes(time: string): number {
  const [h, m] = time.split(":").map(Number);
  return h * 60 + m;
}

export function minutesToTime(min: number): string {
  const h = Math.floor(min / 60);
  const m = min % 60;
  return `${String(h).padStart(2, "0")}:${String(m).padStart(2, "0")}`;
}

export function isWithinAllowedHours(start: string, end: string): boolean {
  const startMin = timeToMinutes(start);
  const endMin = timeToMinutes(end);
  const openMin = HOUR_START * 60; // 420
  const closeMin = HOUR_END * 60; // 1320
  if (startMin < openMin) return false;
  if (endMin > closeMin) return false;
  if (endMin <= startMin) return false;
  return true;
}

// Validate time string "HH:MM"
export function isValidTimeFormat(time: string): boolean {
  return /^\d{2}:\d{2}$/.test(time) && timeToMinutes(time) >= 0 && timeToMinutes(time) <= 23 * 60 + 59;
}
