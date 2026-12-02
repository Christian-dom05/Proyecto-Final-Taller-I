// UI helpers for departments: colors, labels, etc.
// Renur palette: blue (Sala Docente), yellow (Marketing), celeste/sky
// (Plataforma Estudiantil), navy (Informaciones) on white backgrounds.

export interface DeptStyle {
  badgeClass: string;
  blockClass: string; // background + text for reservation blocks
  dotClass: string;
  label: string;
}

export const DEPARTMENT_STYLES: Record<string, DeptStyle> = {
  SALA_DOCENTE: {
    badgeClass: "bg-blue-100 text-blue-800 border-blue-200 dark:bg-blue-950 dark:text-blue-300 dark:border-blue-900",
    blockClass: "bg-blue-600 text-white border-blue-700 hover:bg-blue-700",
    dotClass: "bg-blue-600",
    label: "Sala Docente",
  },
  MARKETING: {
    badgeClass: "bg-amber-100 text-amber-800 border-amber-200 dark:bg-amber-950 dark:text-amber-300 dark:border-amber-900",
    blockClass: "bg-amber-400 text-slate-900 border-amber-500 hover:bg-amber-500",
    dotClass: "bg-amber-400",
    label: "Marketing",
  },
  PLATAFORMA_ESTUDIANTIL: {
    badgeClass: "bg-sky-100 text-sky-800 border-sky-200 dark:bg-sky-950 dark:text-sky-300 dark:border-sky-900",
    blockClass: "bg-sky-400 text-slate-900 border-sky-500 hover:bg-sky-500",
    dotClass: "bg-sky-400",
    label: "Plataforma Estudiantil",
  },
  INFORMACIONES: {
    badgeClass: "bg-blue-100 text-blue-900 border-blue-300 dark:bg-blue-950 dark:text-blue-200 dark:border-blue-900",
    blockClass: "bg-blue-900 text-white border-blue-950 hover:bg-blue-950",
    dotClass: "bg-blue-900",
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
