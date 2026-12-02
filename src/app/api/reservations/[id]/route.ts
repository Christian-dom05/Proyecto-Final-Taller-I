import { NextResponse } from "next/server";
import { db } from "@/lib/db";
import { getRequestUser } from "@/lib/auth";
import {
  isWithinAllowedHours,
  timeToMinutes,
  canManageLocation,
  locationTypeOf,
  isValidDateString,
  requiresInvoice,
} from "@/lib/constants";

export const runtime = "nodejs";

function timesOverlap(s1: string, e1: string, s2: string, e2: string): boolean {
  const a = timeToMinutes(s1);
  const b = timeToMinutes(e1);
  const c = timeToMinutes(s2);
  const d = timeToMinutes(e2);
  return a < d && c < b;
}

function serialize(r: any) {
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

// PATCH: update a reservation (change horario, status -> cancel, etc.)
export async function PATCH(req: Request, { params }: { params: Promise<{ id: string }> }) {
  const me = await getRequestUser(req);
  if (!me) {
    return NextResponse.json({ error: "No autenticado" }, { status: 401 });
  }

  const { id } = await params;

  const existing = await db.reservation.findUnique({
    where: { id },
    include: { department: true },
  });
  if (!existing) {
    return NextResponse.json({ error: "Reserva no encontrada" }, { status: 404 });
  }

  // Permission: Informaciones can manage everything; others only their own department's reservations.
  if (!me.department.canManageAll && existing.departmentId !== me.departmentId) {
    return NextResponse.json({ error: "No tiene permiso sobre esta reserva" }, { status: 403 });
  }

  let body: any;
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: "Cuerpo inválido" }, { status: 400 });
  }

  const errors: Record<string, string> = {};

  // Build update data from provided fields
  const data: any = {};

  // Department: only Informaciones can change it
  if (body.departmentId !== undefined) {
    if (me.department.canManageAll) {
      const dept = await db.department.findUnique({ where: { id: body.departmentId } });
      if (!dept) {
        errors.departmentId = "Departamento inválido";
      } else {
        data.departmentId = body.departmentId;
      }
    } else {
      // Non-host can't reassign
    }
  }

  if (body.nombreActividad !== undefined) {
    const v = String(body.nombreActividad).trim();
    if (!v) errors.nombreActividad = "El nombre de la actividad es obligatorio";
    else data.nombreActividad = v;
  }

  if (body.fechaActividad !== undefined) {
    const v = String(body.fechaActividad).trim();
    if (!isValidDateString(v)) {
      errors.fechaActividad = "Fecha inválida (formato esperado AAAA-MM-DD)";
    } else {
      data.fechaActividad = v;
    }
  }

  if (body.horarioInicio !== undefined) data.horarioInicio = String(body.horarioInicio).trim();
  if (body.horarioFin !== undefined) data.horarioFin = String(body.horarioFin).trim();

  if (body.lugar !== undefined) {
    const lugar = String(body.lugar).trim();
    const canManage = canManageLocation(me.department.code, lugar);
    if (!canManage) {
      errors.lugar = "No tiene potestad sobre este lugar";
    } else {
      data.lugar = lugar;
    }
  }

  if (body.notas !== undefined) data.notas = body.notas ? String(body.notas).trim() : null;
  if (body.responsable !== undefined) {
    const v = String(body.responsable).trim();
    if (!v) errors.responsable = "El responsable es obligatorio";
    else data.responsable = v;
  }

  if (body.tipoReserva !== undefined) {
    const v = String(body.tipoReserva).trim();
    if (!["INTERNA", "EXTERNA - PRESTAMO", "EXTERNA - ALQUILER"].includes(v))
      errors.tipoReserva = "Tipo de reserva inválido";
    else data.tipoReserva = v;
  }

  if (body.numeroFactura !== undefined) {
    data.numeroFactura = body.numeroFactura ? String(body.numeroFactura).trim() : null;
  }

  if (body.contacto !== undefined) {
    data.contacto = body.contacto ? String(body.contacto).trim() : null;
  }

  if (body.estado !== undefined) {
    const v = String(body.estado).trim();
    if (!["CONFIRMADO", "CANCELADO"].includes(v))
      errors.estado = "Estado inválido";
    else data.estado = v;
  }

  // Validate time window
  const ini = data.horarioInicio ?? existing.horarioInicio;
  const fin = data.horarioFin ?? existing.horarioFin;
  if (!isWithinAllowedHours(ini, fin)) {
    errors.horario = "Los horarios deben estar entre 07:00 y 22:00, y el fin debe ser mayor que el inicio";
  }

  // If external rental and invoice missing
  const tipo = data.tipoReserva ?? existing.tipoReserva;
  const factura = data.numeroFactura !== undefined ? data.numeroFactura : existing.numeroFactura;
  if (requiresInvoice(tipo) && !factura) {
    errors.numeroFactura = "El número de factura es obligatorio para alquileres externos";
  }

  // If changing to a CONFIRMADO state, or changing time/place/date, re-check overlaps (excluding self).
  const willBeConfirmed = (data.estado ?? existing.estado) === "CONFIRMADO";
  if (willBeConfirmed && Object.keys(data).length > 0) {
    const lugar = data.lugar ?? existing.lugar;
    const fecha = data.fechaActividad ?? existing.fechaActividad;
    const others = await db.reservation.findMany({
      where: {
        lugar,
        fechaActividad: fecha,
        estado: "CONFIRMADO",
        id: { not: existing.id },
      },
      select: { id: true, horarioInicio: true, horarioFin: true, nombreActividad: true },
    });
    const conflict = others.find((r) => timesOverlap(ini, fin, r.horarioInicio, r.horarioFin));
    if (conflict) {
      return NextResponse.json(
        {
          error: `Conflicto de horario: ya existe una reserva confirmada "${conflict.nombreActividad}" (${conflict.horarioInicio}-${conflict.horarioFin}) en ${lugar} para esa fecha`,
        },
        { status: 409 }
      );
    }
  }

  if (Object.keys(errors).length > 0) {
    return NextResponse.json({ error: "Validación fallida", details: errors }, { status: 400 });
  }

  // Clear invoice when the type does not require it (interna / préstamo)
  if (!requiresInvoice(tipo)) {
    data.numeroFactura = null;
  }

  const updated = await db.reservation.update({
    where: { id },
    data,
    include: { department: true },
  });

  return NextResponse.json({ reservation: serialize(updated) });
}

// DELETE is intentionally not implemented: cancellations use PATCH estado=CANCELADO.
