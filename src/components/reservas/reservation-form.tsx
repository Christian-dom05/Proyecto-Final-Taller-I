"use client";

import { useEffect, useMemo, useState, useCallback } from "react";
import { format } from "date-fns";
import { es } from "date-fns/locale";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { ToggleGroup, ToggleGroupItem } from "@/components/ui/toggle-group";
import { Select, SelectContent, SelectGroup, SelectItem, SelectLabel, SelectTrigger, SelectValue } from "@/components/ui/select";
import {
  Dialog,
  DialogContent,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Loader2, Save, Ban, CalendarClock } from "lucide-react";
import { toast } from "sonner";
import { apiFetch } from "@/lib/api-client";
import {
  HOUR_START,
  HOUR_END,
  AUDITORIO,
  CANCHA,
  EXTERNAL_SUBTYPES,
  requiresInvoice,
  splitTipoReserva,
  getDepartmentLocations,
} from "@/lib/constants";
import type { ReservationBaseType } from "@/lib/constants";
import type { ReservationData, UserSession, DepartmentInfo } from "@/lib/types";

interface Props {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  user: UserSession;
  departments: DepartmentInfo[];
  initial?: ReservationData | null;
  defaultDate?: string; // YYYY-MM-DD
  defaultStartHour?: number;
  defaultEndHour?: number;
  defaultLocation?: string;
  onSaved: () => void;
}

function pad(n: number) {
  return String(n).padStart(2, "0");
}

function hourOption(h: number) {
  return `${pad(h)}:00`;
}

// Generate 15-min time options from 07:00 to 22:00
function timeOptions(): string[] {
  const opts: string[] = [];
  for (let h = HOUR_START; h <= HOUR_END; h++) {
    opts.push(`${pad(h)}:00`);
    if (h < HOUR_END) opts.push(`${pad(h)}:30`);
  }
  return opts;
}

const TIMES = timeOptions();

export function ReservationForm({
  open,
  onOpenChange,
  user,
  departments,
  initial,
  defaultDate,
  defaultStartHour,
  defaultEndHour,
  defaultLocation,
  onSaved,
}: Props) {
  const isEdit = !!initial;
  const canChooseDept = user.department.canManageAll;

  // Locations the acting user can manage
  const manageableLocations = useMemo(() => getDepartmentLocations(user.department.code), [user.department.code]);
  const aulaOptions = useMemo(() => manageableLocations.filter((l) => l.startsWith("AULA")), [manageableLocations]);
  const otherOptions = useMemo(
    () => manageableLocations.filter((l) => l === CANCHA || l === AUDITORIO),
    [manageableLocations]
  );

  const [fechaActividad, setFechaActividad] = useState("");
  const [departmentId, setDepartmentId] = useState("");
  const [nombreActividad, setNombreActividad] = useState("");
  const [horarioInicio, setHorarioInicio] = useState("07:00");
  const [horarioFin, setHorarioFin] = useState("08:00");
  const [lugar, setLugar] = useState("");
  const [notas, setNotas] = useState("");
  const [responsable, setResponsable] = useState("");
  const [tipoBase, setTipoBase] = useState<ReservationBaseType>("INTERNA");
  const [tipoSub, setTipoSub] = useState<string>("PRESTAMO");
  const [numeroFactura, setNumeroFactura] = useState("");
  const [contacto, setContacto] = useState("");
  const [saving, setSaving] = useState(false);
  const [cancelling, setCancelling] = useState(false);
  const [errors, setErrors] = useState<Record<string, string>>({});

  // Combined reservation type: INTERNA | EXTERNA - PRESTAMO | EXTERNA - ALQUILER
  const tipoReserva = tipoBase === "EXTERNA" ? `EXTERNA - ${tipoSub}` : "INTERNA";
  const needsInvoice = requiresInvoice(tipoReserva);

  // Determine which department owns a given location, to auto-suggest departmentId for Informaciones
  const ownerDeptForLocation = useCallback(
    (loc: string): string => {
      if (loc.startsWith("AULA")) {
        return departments.find((d) => d.code === "SALA_DOCENTE")?.id ?? "";
      }
      if (loc === AUDITORIO) {
        return departments.find((d) => d.code === "MARKETING")?.id ?? "";
      }
      if (loc === CANCHA) {
        return departments.find((d) => d.code === "PLATAFORMA_ESTUDIANTIL")?.id ?? "";
      }
      return "";
    },
    [departments]
  );

  // Reset form whenever opened
  useEffect(() => {
    if (!open) return;
    if (initial) {
      const parts = splitTipoReserva(initial.tipoReserva);
      setFechaActividad(initial.fechaActividad);
      setDepartmentId(initial.departmentId);
      setNombreActividad(initial.nombreActividad);
      setHorarioInicio(initial.horarioInicio);
      setHorarioFin(initial.horarioFin);
      setLugar(initial.lugar);
      setNotas(initial.notas ?? "");
      setResponsable(initial.responsable);
      setTipoBase(parts.base);
      setTipoSub(parts.sub || "PRESTAMO");
      setNumeroFactura(initial.numeroFactura ?? "");
      setContacto(initial.contacto ?? "");
    } else {
      const loc = defaultLocation ?? "";
      setFechaActividad(defaultDate ?? "");
      setDepartmentId(canChooseDept ? ownerDeptForLocation(loc) : user.departmentId);
      setNombreActividad("");
      setHorarioInicio(defaultStartHour ? hourOption(defaultStartHour) : "07:00");
      setHorarioFin(defaultEndHour ? hourOption(defaultEndHour) : "08:00");
      setLugar(loc);
      setNotas("");
      setResponsable("");
      setTipoBase("INTERNA");
      setTipoSub("PRESTAMO");
      setNumeroFactura("");
      setContacto("");
    }
    setErrors({});
  }, [open, initial, defaultDate, defaultStartHour, defaultEndHour, defaultLocation, canChooseDept, user.departmentId, manageableLocations, ownerDeptForLocation]);

  function handleLugarChange(loc: string) {
    setLugar(loc);
    if (canChooseDept && !isEdit) {
      const owner = ownerDeptForLocation(loc);
      if (owner) setDepartmentId(owner);
    }
  }

  function validate(): boolean {
    const e: Record<string, string> = {};
    if (!fechaActividad) e.fechaActividad = "Seleccione una fecha";
    if (canChooseDept && !departmentId) e.departmentId = "Seleccione el área";
    if (!nombreActividad.trim()) e.nombreActividad = "Obligatorio";
    if (!horarioInicio) e.horarioInicio = "Obligatorio";
    if (!horarioFin) e.horarioFin = "Obligatorio";
    if (horarioInicio && horarioFin) {
      const [sh, sm] = horarioInicio.split(":").map(Number);
      const [eh, em] = horarioFin.split(":").map(Number);
      const s = sh * 60 + sm;
      const f = eh * 60 + em;
      if (s < HOUR_START * 60) e.horario = `Inicio mínimo ${pad(HOUR_START)}:00`;
      if (f > HOUR_END * 60) e.horario = `Fin máximo ${pad(HOUR_END)}:00`;
      if (f <= s) e.horario = "El fin debe ser mayor que el inicio";
    }
    if (!lugar) e.lugar = "Seleccione el ambiente";
    if (!responsable.trim()) e.responsable = "Obligatorio";
    if (needsInvoice && !numeroFactura.trim())
      e.numeroFactura = "Requerido para alquiler";
    setErrors(e);
    return Object.keys(e).length === 0;
  }

  async function handleSave() {
    if (!validate()) return;
    setSaving(true);
    try {
      const payload = {
        fechaActividad,
        departmentId: canChooseDept ? departmentId : user.departmentId,
        nombreActividad: nombreActividad.trim(),
        horarioInicio,
        horarioFin,
        lugar,
        notas: notas.trim() || undefined,
        responsable: responsable.trim(),
        tipoReserva,
        numeroFactura: needsInvoice ? numeroFactura.trim() : undefined,
        contacto: contacto.trim() || undefined,
      };
      const url = isEdit ? `/api/reservations/${initial!.id}` : "/api/reservations";
      const res = await apiFetch(url, {
        method: isEdit ? "PATCH" : "POST",
        body: JSON.stringify(payload),
      });
      const data = await res.json();
      if (!res.ok) {
        if (data.details) {
          setErrors(data.details);
          toast.error(data.error ?? "Error de validación");
        } else {
          toast.error(data.error ?? "Error al guardar");
        }
        return;
      }
      toast.success(isEdit ? "Reserva actualizada" : "Reserva creada");
      onSaved();
      onOpenChange(false);
    } catch {
      toast.error("Error de red");
    } finally {
      setSaving(false);
    }
  }

  async function handleCancel() {
    if (!initial) return;
    setCancelling(true);
    try {
      const res = await apiFetch(`/api/reservations/${initial.id}`, {
        method: "PATCH",
        body: JSON.stringify({ estado: "CANCELADO" }),
      });
      const data = await res.json();
      if (!res.ok) {
        toast.error(data.error ?? "Error al cancelar");
        return;
      }
      toast.success("Reserva cancelada. El horario quedó disponible.");
      onSaved();
      onOpenChange(false);
    } catch {
      toast.error("Error de red");
    } finally {
      setCancelling(false);
    }
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent aria-describedby={undefined} className="sm:max-w-2xl max-h-[92vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle>{isEdit ? "Editar reserva" : "Nueva reserva"}</DialogTitle>
          {isEdit && initial && (
            <p className="flex items-center gap-1.5 text-xs text-muted-foreground -mt-1">
              <CalendarClock className="size-3.5" />
              {initial.estado === "CANCELADO" ? "Cancelada" : "Registrada"} el{" "}
              {format(new Date(initial.marcaTemporal), "d 'de' MMMM yyyy, HH:mm", { locale: es })}
            </p>
          )}
        </DialogHeader>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 py-1">
          {/* Fecha */}
          <div className="space-y-1.5">
            <Label htmlFor="fecha">Fecha</Label>
            <Input
              id="fecha"
              type="date"
              value={fechaActividad}
              onChange={(e) => setFechaActividad(e.target.value)}
            />
            {errors.fechaActividad && <p className="text-xs text-destructive">{errors.fechaActividad}</p>}
          </div>

          {/* Lugar */}
          <div className="space-y-1.5">
            <Label htmlFor="lugar">Ambiente</Label>
            <Select value={lugar} onValueChange={handleLugarChange}>
              <SelectTrigger id="lugar">
                <SelectValue placeholder="Seleccione..." />
              </SelectTrigger>
              <SelectContent className="max-h-72">
                {aulaOptions.length > 0 && (
                  <SelectGroup>
                    <SelectLabel>Aulas</SelectLabel>
                    {aulaOptions.map((loc) => (
                      <SelectItem key={loc} value={loc}>
                        {loc}
                      </SelectItem>
                    ))}
                  </SelectGroup>
                )}
                {otherOptions.length > 0 && (
                  <SelectGroup>
                    <SelectLabel>Ambientes</SelectLabel>
                    {otherOptions.map((loc) => (
                      <SelectItem key={loc} value={loc}>
                        {loc === CANCHA ? "Cancha" : loc === AUDITORIO ? "Auditorio" : loc}
                      </SelectItem>
                    ))}
                  </SelectGroup>
                )}
              </SelectContent>
            </Select>
            {errors.lugar && <p className="text-xs text-destructive">{errors.lugar}</p>}
          </div>

          {/* Departamento (Informaciones) */}
          {canChooseDept && (
            <div className="space-y-1.5">
              <Label htmlFor="dept">Área</Label>
              <Select value={departmentId} onValueChange={setDepartmentId}>
                <SelectTrigger id="dept">
                  <SelectValue placeholder="Seleccione..." />
                </SelectTrigger>
                <SelectContent>
                  {departments
                    .filter((d) => !d.canManageAll)
                    .map((d) => (
                      <SelectItem key={d.id} value={d.id}>
                        {d.name}
                      </SelectItem>
                    ))}
                </SelectContent>
              </Select>
              {errors.departmentId && <p className="text-xs text-destructive">{errors.departmentId}</p>}
            </div>
          )}

          {/* Nombre actividad */}
          <div className="space-y-1.5">
            <Label htmlFor="nombre">Actividad</Label>
            <Input
              id="nombre"
              value={nombreActividad}
              onChange={(e) => setNombreActividad(e.target.value)}
              placeholder="Ej. Taller de matemáticas"
            />
            {errors.nombreActividad && <p className="text-xs text-destructive">{errors.nombreActividad}</p>}
          </div>

          {/* Horario inicio */}
          <div className="space-y-1.5">
            <Label htmlFor="ini">Inicio</Label>
            <Select value={horarioInicio} onValueChange={setHorarioInicio}>
              <SelectTrigger id="ini">
                <SelectValue />
              </SelectTrigger>
              <SelectContent className="max-h-72">
                {TIMES.filter((t) => t !== "22:00").map((t) => (
                  <SelectItem key={t} value={t}>
                    {t}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
            {errors.horarioInicio && <p className="text-xs text-destructive">{errors.horarioInicio}</p>}
          </div>

          {/* Horario fin */}
          <div className="space-y-1.5">
            <Label htmlFor="fin">Fin</Label>
            <Select value={horarioFin} onValueChange={setHorarioFin}>
              <SelectTrigger id="fin">
                <SelectValue />
              </SelectTrigger>
              <SelectContent className="max-h-72">
                {TIMES.filter((t) => t !== "07:00").map((t) => (
                  <SelectItem key={t} value={t}>
                    {t}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
            {errors.horarioFin && <p className="text-xs text-destructive">{errors.horarioFin}</p>}
          </div>

          {errors.horario && (
            <div className="sm:col-span-2">
              <p className="text-xs text-destructive">{errors.horario}</p>
            </div>
          )}

          {/* Tipo de reserva: INTERNA / EXTERNA */}
          <div className="space-y-1.5">
            <Label>Tipo</Label>
            <ToggleGroup
              type="single"
              value={tipoBase}
              onValueChange={(v) => {
                if (v) setTipoBase(v as ReservationBaseType);
              }}
              variant="outline"
              className="w-full"
            >
              <ToggleGroupItem value="INTERNA" className="flex-1 data-[state=on]:bg-blue-900 data-[state=on]:text-white">
                Interna
              </ToggleGroupItem>
              <ToggleGroupItem value="EXTERNA" className="flex-1 data-[state=on]:bg-blue-900 data-[state=on]:text-white">
                Externa
              </ToggleGroupItem>
            </ToggleGroup>
            {errors.tipoReserva && <p className="text-xs text-destructive">{errors.tipoReserva}</p>}
          </div>

          {/* Sub-tipo externo: Préstamo / Alquiler */}
          {tipoBase === "EXTERNA" && (
            <div className="space-y-1.5">
              <Label>Modalidad</Label>
              <ToggleGroup
                type="single"
                value={tipoSub}
                onValueChange={(v) => {
                  if (v) setTipoSub(v);
                }}
                variant="outline"
                className="w-full"
              >
                {EXTERNAL_SUBTYPES.map((st) => (
                  <ToggleGroupItem
                    key={st.value}
                    value={st.value}
                    className="flex-1 data-[state=on]:bg-blue-900 data-[state=on]:text-white"
                  >
                    {st.label}
                  </ToggleGroupItem>
                ))}
              </ToggleGroup>
            </div>
          )}

          {/* Factura (solo alquiler externo) */}
          {needsInvoice && (
            <div className="space-y-1.5">
              <Label htmlFor="factura">Factura N.º</Label>
              <Input
                id="factura"
                value={numeroFactura}
                onChange={(e) => setNumeroFactura(e.target.value)}
                placeholder="Requerido"
              />
              {errors.numeroFactura && <p className="text-xs text-destructive">{errors.numeroFactura}</p>}
            </div>
          )}

          {/* Responsable */}
          <div className="space-y-1.5">
            <Label htmlFor="resp">Responsable</Label>
            <Input
              id="resp"
              value={responsable}
              onChange={(e) => setResponsable(e.target.value)}
              placeholder="Ej. Lic. Pérez"
            />
            {errors.responsable && <p className="text-xs text-destructive">{errors.responsable}</p>}
          </div>

          {/* Contacto */}
          <div className="space-y-1.5">
            <Label htmlFor="contacto">Contacto</Label>
            <Input
              id="contacto"
              value={contacto}
              onChange={(e) => setContacto(e.target.value)}
              placeholder="correo@dominio.com"
            />
          </div>

          {/* Notas */}
          <div className="space-y-1.5 sm:col-span-2">
            <Label htmlFor="notas">Notas</Label>
            <Textarea
              id="notas"
              value={notas}
              onChange={(e) => setNotas(e.target.value)}
              placeholder="Ej. Se requiere proyector, sillas y mesas..."
              rows={3}
            />
          </div>
        </div>

        <DialogFooter className="flex flex-col-reverse sm:flex-row sm:justify-between gap-2 pt-2">
          <div>
            {isEdit && initial?.estado !== "CANCELADO" && (
              <Button
                variant="destructive"
                onClick={handleCancel}
                disabled={cancelling || saving}
                className="w-full sm:w-auto"
              >
                {cancelling ? (
                  <>
                    <Loader2 className="size-4 mr-2 animate-spin" /> Cancelando...
                  </>
                ) : (
                  <>
                    <Ban className="size-4 mr-2" /> Cancelar reserva
                  </>
                )}
              </Button>
            )}
          </div>
          <div className="flex gap-2">
            <Button variant="outline" onClick={() => onOpenChange(false)} disabled={saving || cancelling}>
              Cerrar
            </Button>
            <Button onClick={handleSave} disabled={saving || cancelling}>
              {saving ? (
                <>
                  <Loader2 className="size-4 mr-2 animate-spin" /> Guardando...
                </>
              ) : (
                <>
                  <Save className="size-4 mr-2" /> {isEdit ? "Guardar cambios" : "Crear reserva"}
                </>
              )}
            </Button>
          </div>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
