// Shared types for the reservation system

export interface DepartmentInfo {
  id: string;
  name: string;
  code: string;
  canManageAll: boolean;
  locationType: string;
}

export interface UserSession {
  id: string;
  username: string;
  displayName: string;
  departmentId: string;
  department: DepartmentInfo;
}

export interface ReservationData {
  id: string;
  marcaTemporal: string;
  fechaActividad: string; // plain "YYYY-MM-DD" date (no timezone)
  departmentId: string;
  department: DepartmentInfo;
  nombreActividad: string;
  horarioInicio: string; // "HH:MM"
  horarioFin: string; // "HH:MM"
  lugar: string;
  notas: string | null;
  responsable: string;
  tipoReserva: string;
  numeroFactura: string | null;
  contacto: string | null;
  estado: string;
  createdBy: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface CreateReservationInput {
  fechaActividad: string;
  departmentId: string;
  nombreActividad: string;
  horarioInicio: string;
  horarioFin: string;
  lugar: string;
  notas?: string;
  responsable: string;
  tipoReserva: string;
  numeroFactura?: string;
  contacto?: string;
  estado?: string;
}

export interface UpdateReservationInput {
  fechaActividad?: string;
  departmentId?: string;
  nombreActividad?: string;
  horarioInicio?: string;
  horarioFin?: string;
  lugar?: string;
  notas?: string;
  responsable?: string;
  tipoReserva?: string;
  numeroFactura?: string;
  contacto?: string;
  estado?: string;
}

export interface ApiError {
  error: string;
  details?: Record<string, string>;
}
