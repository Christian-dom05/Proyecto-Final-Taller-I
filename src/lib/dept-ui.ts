// UI helpers for departments: colors, labels, etc.

export interface DeptStyle {
  badgeClass: string;
  blockClass: string; // background + text for reservation blocks
  dotClass: string;
  label: string;
}

export const DEPARTMENT_STYLES: Record<string, DeptStyle> = {
  SALA_DOCENTE: {
    badgeClass: "bg-emerald-100 text-emerald-800 border-emerald-200 dark:bg-emerald-950 dark:text-emerald-300 dark:border-emerald-900",
    blockClass: "bg-emerald-500/90 text-white border-emerald-600 hover:bg-emerald-600",
    dotClass: "bg-emerald-500",
    label: "Sala Docente",
  },
  MARKETING: {
    badgeClass: "bg-amber-100 text-amber-800 border-amber-200 dark:bg-amber-950 dark:text-amber-300 dark:border-amber-900",
    blockClass: "bg-amber-500/90 text-white border-amber-600 hover:bg-amber-600",
    dotClass: "bg-amber-500",
    label: "Marketing",
  },
  PLATAFORMA_ESTUDIANTIL: {
    badgeClass: "bg-rose-100 text-rose-800 border-rose-200 dark:bg-rose-950 dark:text-rose-300 dark:border-rose-900",
    blockClass: "bg-rose-500/90 text-white border-rose-600 hover:bg-rose-600",
    dotClass: "bg-rose-500",
    label: "Plataforma Estudiantil",
  },
  INFORMACIONES: {
    badgeClass: "bg-violet-100 text-violet-800 border-violet-200 dark:bg-violet-950 dark:text-violet-300 dark:border-violet-900",
    blockClass: "bg-violet-500/90 text-white border-violet-600 hover:bg-violet-600",
    dotClass: "bg-violet-500",
    label: "Informaciones",
  },
};

export function deptStyle(code: string): DeptStyle {
  return DEPARTMENT_STYLES[code] ?? DEPARTMENT_STYLES.INFORMACIONES;
}

export const LOCATION_TYPE_LABELS: Record<string, string> = {
  AULA: "Aulas",
  AUDITORIO: "Auditorio",
  CANCHA: "Cancha",
  NONE: "Todos",
};
