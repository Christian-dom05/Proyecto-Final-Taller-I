import { NextResponse } from "next/server";
import { db } from "@/lib/db";
import { getRequestUser } from "@/lib/auth";
import {
  isWithinAllowedHours,
  timeToMinutes,
  canManageLocation,
  getDepartmentLocations,
  locationTypeOf,
  isValidDateString,
  requiresInvoice,
  VIEW_ALL_AULAS,
  isAllAulasView,
  AULA_LIST,
} from "@/lib/constants";
import type { ReservationData } from "@/lib/types";

export const runtime = "nodejs";

function serialize(r: any): ReservationData {
  return {
    id: r.id,
    marcaTemporal: r.marcaTemporal.toISOString(),
    fechaActividad: r.fechaActividad, // plain "YYYY-MM-DD" string
    departmentId: r.departmentId,
    department: {
      id: r.department.id,
      name: r.department.name,
      code: r.department.code,
      canManageAll: r.department.canManageAll,
      locationType: r.department.locationType,
    },
    nombreActividad: r.nombreActividad,
    horarioInicio: r.horarioInicio,
    horarioFin: r.horarioFin,
    lugar: r.lugar,
    notas: r.notas,
    responsable: r.responsable,
    tipoReserva: r.tipoReserva,
    numeroFactura: r.numeroFactura,
    contacto: r.contacto,
    estado: r.estado,
    createdBy: r.createdBy,
    createdAt: r.createdAt.toISOString(),
    updatedAt: r.updatedAt.toISOString(),
  };
}

// Overlap check: two time ranges [s1,e1) and [s2,e2) overlap if s1 < e2 && s2 < e1
function timesOverlap(s1: string, e1: string, s2: string, e2: string): boolean {
  const a = timeToMinutes(s1);
  const b = timeToMinutes(e1);
  const c = timeToMinutes(s2);
  const d = timeToMinutes(e2);
  return a < d && c < b;
}

// GET: list reservations for a date range and optional location, filtered by visibility.
export async function GET(req: Request) {
  const me = await getRequestUser(req);
  if (!me) {
    return NextResponse.json({ error: "No autenticado" }, { status: 401 });
  }

  const { searchParams } = new URL(req.url);
  const start = searchParams.get("start"); // "YYYY-MM-DD" (inclusive)
  const end = searchParams.get("end"); // "YYYY-MM-DD" (inclusive)
  const location = searchParams.get("location"); // optional: a specific location or VIEW_ALL_AULAS

  // Determine the where clause.
  const where: any = { estado: "CONFIRMADO" };

  // Visibility: Informaciones sees all; others only their own department's reservations.
  if (!me.department.canManageAll) {
    where.departmentId = me.departmentId;
  }

  // Date range filter (plain string comparison: "YYYY-MM-DD" sorts chronologically)
  if (start && end) {
    where.fechaActividad = { gte: start, lte: end };
  } else if (start) {
    where.fechaActividad = { gte: start };
  }

  // Location filter (only allow locations the user can see).
  // The aggregate "Aula" view (VIEW_ALL_AULAS) returns reservations of every aula.
  if (location) {
    const allowed = getDepartmentLocations(me.department.code);
    if (isAllAulasView(location)) {
      const canSeeAulas = allowed.some((l) => l.startsWith("AULA"));
      if (!canSeeAulas && !me.department.canManageAll) {
        return NextResponse.json({ reservations: [] });
      }
      where.lugar = { in: AULA_LIST };
    } else {
      if (!allowed.includes(location)) {
        return NextResponse.json({ reservations: [] });
      }
      where.lugar = location;
    }
  } else if (!me.department.canManageAll) {
    // Restrict to the department's allowed locations
    const allowed = getDepartmentLocations(me.department.code);
    where.lugar = { in: allowed };
  }

  const rows = await db.reservation.findMany({
    where,
    include: { department: true },
    orderBy: [{ fechaActividad: "asc" }, { horarioInicio: "asc" }],
  });

  return NextResponse.json({ reservations: rows.map(serialize) });
}

// POST: create a new reservation
export async function POST(req: Request) {
  const me = await getRequestUser(req);
  if (!me) {
    return NextResponse.json({ error: "No autenticado" }, { status: 401 });
  }

  let body: any;
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: "Cuerpo de la petición inválido" }, { status: 400 });
  }

  const errors: Record<string, string> = {};

  // Department: defaults to the user's department; Informaciones can choose any department.
  let departmentId = body.departmentId ?? me.departmentId;
  if (me.department.canManageAll && body.departmentId) {
    departmentId = body.departmentId;
  } else if (!me.department.canManageAll) {
    departmentId = me.departmentId;
  }

  const nombreActividad = String(body.nombreActividad ?? "").trim();
  const horarioInicio = String(body.horarioInicio ?? "").trim();
  const horarioFin = String(body.horarioFin ?? "").trim();
  const lugar = String(body.lugar ?? "").trim();
  const notas = body.notas ? String(body.notas).trim() : null;
  const responsable = String(body.responsable ?? "").trim();
  const tipoReserva = String(body.tipoReserva ?? "").trim();
  const numeroFactura = body.numeroFactura ? String(body.numeroFactura).trim() : null;
  const contacto = body.contacto ? String(body.contacto).trim() : null;
  const estado = String(body.estado ?? "CONFIRMADO").trim();

  const fechaRaw = typeof body.fechaActividad === "string" ? body.fechaActividad.trim() : "";
  if (!fechaRaw) errors.fechaActividad = "La fecha de la actividad es obligatoria";
  else if (!isValidDateString(fechaRaw)) errors.fechaActividad = "Fecha inválida (formato esperado AAAA-MM-DD)";
  if (!nombreActividad) errors.nombreActividad = "El nombre de la actividad es obligatorio";
  if (!horarioInicio) errors.horarioInicio = "El horario de inicio es obligatorio";
  if (!horarioFin) errors.horarioFin = "El horario de finalización es obligatorio";
  if (!lugar) errors.lugar = "El lugar/aula es obligatorio";
  if (!responsable) errors.responsable = "El nombre del responsable es obligatorio";
  if (!tipoReserva) errors.tipoReserva = "El tipo de reserva es obligatorio";
  if (!["INTERNA", "EXTERNA - PRESTAMO", "EXTERNA - ALQUILER"].includes(tipoReserva))
    errors.tipoReserva = "Tipo de reserva inválido";
  if (!["CONFIRMADO", "CANCELADO"].includes(estado))
    errors.estado = "Estado inválido";

  // Validate time window (7am - 10pm)
  if (horarioInicio && horarioFin) {
    if (!isWithinAllowedHours(horarioInicio, horarioFin)) {
      errors.horario = "Los horarios deben estar entre 07:00 y 22:00, y el fin debe ser mayor que el inicio";
    }
  }

  // Validate location permission
  if (lugar) {
    // Determine the department that should own this location
    const locType = locationTypeOf(lugar);
    // The acting user must be allowed to manage this location.
    // Informaciones can manage all. Others must match their department's location type.
    const canManage = canManageLocation(me.department.code, lugar);
    if (!canManage) {
      errors.lugar = "No tiene potestad sobre este lugar";
    }
    // Also, the chosen departmentId must be the rightful owner of this location type
    // (e.g., Marketing's reservations must be at AUDITORIO; an Aula can only belong to Sala Docente).
    // We verify by checking the department's locationType matches.
    const dept = await db.department.findUnique({ where: { id: departmentId } });
    if (dept) {
      if (dept.canManageAll) {
        // Informaciones can't be the owner of a reservation at a specific location; require a real department.
        errors.departmentId = "Seleccione el departamento que realiza la actividad";
      } else {
        if (dept.locationType !== locType) {
          errors.departmentId = `El departamento ${dept.name} solo puede reservar ${dept.locationType === "AULA" ? "Aulas" : dept.locationType === "AUDITORIO" ? "el Auditorio" : "la Cancha"}`;
        }
      }
    } else {
      errors.departmentId = "Departamento inválido";
    }
  }

  // Invoice number required only for external rentals (EXTERNA - ALQUILER)
  if (requiresInvoice(tipoReserva) && !numeroFactura) {
    errors.numeroFactura = "El número de factura es obligatorio para alquileres externos";
  }

  if (Object.keys(errors).length > 0) {
    return NextResponse.json({ error: "Validación fallida", details: errors }, { status: 400 });
  }

  // fechaActividad is a plain "YYYY-MM-DD" string: no timezone conversion at all.
  const fechaActividad = fechaRaw;

  // Overlap check: any CONFIRMADO reservation for the same lugar + same date
  // (exact string match) whose time overlaps
  const existing = await db.reservation.findMany({
    where: { lugar, fechaActividad, estado: "CONFIRMADO" },
    select: { id: true, horarioInicio: true, horarioFin: true, nombreActividad: true },
  });
  const conflict = existing.find((r) => timesOverlap(horarioInicio, horarioFin, r.horarioInicio, r.horarioFin));
  if (conflict) {
    return NextResponse.json(
      {
        error: `Conflicto de horario: ya existe una reserva confirmada "${conflict.nombreActividad}" (${conflict.horarioInicio}-${conflict.horarioFin}) en ${lugar} para el ${fechaActividad}`,
      },
      { status: 409 }
    );
  }

  const created = await db.reservation.create({
    data: {
      marcaTemporal: new Date(),
      fechaActividad,
      departmentId,
      nombreActividad,
      horarioInicio,
      horarioFin,
      lugar,
      notas,
      responsable,
      tipoReserva,
      numeroFactura: requiresInvoice(tipoReserva) ? numeroFactura : null,
      contacto,
      estado,
      createdBy: me.id,
    },
    include: { department: true },
  });

  return NextResponse.json({ reservation: serialize(created) }, { status: 201 });
}
