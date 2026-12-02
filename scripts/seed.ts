// Seed script: creates departments, users, and demo reservations.
// Run with: TZ=America/La_Paz bun run scripts/seed.ts
// Dates are stored as plain "YYYY-MM-DD" strings (no timezone involved).
import { PrismaClient } from "@prisma/client";
import crypto from "crypto";
import { format, startOfWeek, addDays } from "date-fns";

const db = new PrismaClient();

const SECRET = "reservas-dev-secret-key-change-me";

function hashPassword(password: string): string {
  const salt = crypto.createHmac("sha256", SECRET).update("salt-reservas").digest().slice(0, 16);
  const hash = crypto.scryptSync(password, salt, 64).toString("hex");
  return `${salt.toString("hex")}:${hash}`;
}

const DEPARTMENTS = [
  { code: "SALA_DOCENTE", name: "Sala Docente", locationType: "AULA", canManageAll: false },
  { code: "MARKETING", name: "Marketing", locationType: "AUDITORIO", canManageAll: false },
  { code: "PLATAFORMA_ESTUDIANTIL", name: "Plataforma Estudiantil", locationType: "CANCHA", canManageAll: false },
  { code: "INFORMACIONES", name: "Informaciones", locationType: "NONE", canManageAll: true },
];

const USERS = [
  { username: "sala.docente", password: "sala2026", displayName: "Sala Docente", code: "SALA_DOCENTE" },
  { username: "marketing", password: "mkt2026", displayName: "Marketing", code: "MARKETING" },
  { username: "plataforma", password: "plat2026", displayName: "Plataforma Estudiantil", code: "PLATAFORMA_ESTUDIANTIL" },
  { username: "informaciones", password: "info2026", displayName: "Informaciones", code: "INFORMACIONES" },
];

async function main() {
  console.log("Seeding database...");

  // Wipe existing
  await db.reservation.deleteMany();
  await db.user.deleteMany();
  await db.department.deleteMany();

  // Create departments
  const deptMap: Record<string, string> = {};
  for (const d of DEPARTMENTS) {
    const created = await db.department.create({ data: d });
    deptMap[d.code] = created.id;
    console.log(`Created department: ${d.name} (${created.id})`);
  }

  // Create users
  for (const u of USERS) {
    await db.user.create({
      data: {
        username: u.username,
        passwordHash: hashPassword(u.password),
        displayName: u.displayName,
        departmentId: deptMap[u.code],
      },
    });
    console.log(`Created user: ${u.username}`);
  }

  // Demo reservations for the current week (Monday..Sunday).
  // fecha is a plain "YYYY-MM-DD" string: what you pick is what is stored.
  const monday = startOfWeek(new Date(), { weekStartsOn: 1 });
  const day = (offset: number) => format(addDays(monday, offset), "yyyy-MM-dd");

  const demo: Array<{
    fecha: string; dept: string; nombre: string; ini: string; fin: string; lugar: string;
    notas: string; resp: string; tipo: string; factura?: string; contacto: string; estado: string;
  }> = [
    // ---- Monday: several aulas in parallel (great for the aggregate view) ----
    { fecha: day(0), dept: "SALA_DOCENTE", nombre: "Clase de Quimica", ini: "07:00", fin: "08:00", lugar: "AULA 104", notas: "Laboratorio movil", resp: "Lic. Perez", tipo: "INTERNA", contacto: "perez@nur.edu", estado: "CONFIRMADO" },
    { fecha: day(0), dept: "SALA_DOCENTE", nombre: "Taller de Matematicas", ini: "09:00", fin: "11:00", lugar: "AULA 406", notas: "Proyector", resp: "Lic. Perez", tipo: "INTERNA", contacto: "perez@nur.edu", estado: "CONFIRMADO" },
    { fecha: day(0), dept: "SALA_DOCENTE", nombre: "Clase de Fisica", ini: "07:00", fin: "08:30", lugar: "AULA 201", notas: "", resp: "Ing. Gomez", tipo: "INTERNA", contacto: "gomez@nur.edu", estado: "CONFIRMADO" },
    { fecha: day(0), dept: "SALA_DOCENTE", nombre: "Idiomas - Ingles", ini: "07:30", fin: "09:00", lugar: "AULA 312", notas: "Audio", resp: "Lic. Mamani", tipo: "INTERNA", contacto: "mamani@nur.edu", estado: "CONFIRMADO" },
    { fecha: day(0), dept: "MARKETING", nombre: "Grabacion Institucional", ini: "08:00", fin: "10:00", lugar: "AUDITORIO", notas: "Camara y microfonos", resp: "Alvaro", tipo: "INTERNA", contacto: "alvaro@nur.edu", estado: "CONFIRMADO" },
    { fecha: day(0), dept: "PLATAFORMA_ESTUDIANTIL", nombre: "Recreacion Deportiva", ini: "15:00", fin: "17:00", lugar: "CANCHA", notas: "Se requieren pelotas", resp: "Pedro", tipo: "INTERNA", contacto: "pedro@nur.edu", estado: "CONFIRMADO" },

    // ---- Tuesday ----
    { fecha: day(1), dept: "SALA_DOCENTE", nombre: "Examen Final", ini: "07:00", fin: "10:00", lugar: "AULA 201", notas: "Silencio", resp: "Lic. Quispe", tipo: "INTERNA", contacto: "quispe@nur.edu", estado: "CONFIRMADO" },
    { fecha: day(1), dept: "SALA_DOCENTE", nombre: "Seminario de Lenguas", ini: "07:00", fin: "09:00", lugar: "AULA 411", notas: "Audio", resp: "Lic. Mamani", tipo: "INTERNA", contacto: "mamani@nur.edu", estado: "CONFIRMADO" },
    { fecha: day(1), dept: "MARKETING", nombre: "Conferencia Externa", ini: "18:00", fin: "21:00", lugar: "AUDITORIO", notas: "Catering", resp: "Sra. Rios", tipo: "EXTERNA - ALQUILER", factura: "324252", contacto: "rios@externa.com", estado: "CONFIRMADO" },
    { fecha: day(1), dept: "PLATAFORMA_ESTUDIANTIL", nombre: "Entrenamiento de Voleibol", ini: "16:00", fin: "18:00", lugar: "CANCHA", notas: "", resp: "Coach Lima", tipo: "INTERNA", contacto: "lima@nur.edu", estado: "CONFIRMADO" },

    // ---- Wednesday ----
    { fecha: day(2), dept: "SALA_DOCENTE", nombre: "Tutorias Academicas", ini: "08:00", fin: "10:00", lugar: "AULA 208", notas: "", resp: "Lic. Perez", tipo: "INTERNA", contacto: "perez@nur.edu", estado: "CONFIRMADO" },
    { fecha: day(2), dept: "SALA_DOCENTE", nombre: "Clase de Programacion", ini: "08:00", fin: "10:00", lugar: "AULA 309", notas: "Laboratorio", resp: "Ing. Gomez", tipo: "INTERNA", contacto: "gomez@nur.edu", estado: "CONFIRMADO" },
    { fecha: day(2), dept: "PLATAFORMA_ESTUDIANTIL", nombre: "Torneo Interno", ini: "16:00", fin: "20:00", lugar: "CANCHA", notas: "Equipos completos", resp: "Pedro", tipo: "INTERNA", contacto: "pedro@nur.edu", estado: "CONFIRMADO" },
    { fecha: day(2), dept: "SALA_DOCENTE", nombre: "Sesion Cancelada", ini: "11:00", fin: "12:00", lugar: "AULA 308", notas: "Cancelada por lluvia", resp: "Lic. Perez", tipo: "INTERNA", contacto: "perez@nur.edu", estado: "CANCELADO" },

    // ---- Thursday ----
    { fecha: day(3), dept: "MARKETING", nombre: "Evento Corporativo", ini: "09:00", fin: "13:00", lugar: "AUDITORIO", notas: "Pantalla LED", resp: "Alvaro", tipo: "EXTERNA - ALQUILER", factura: "656757", contacto: "alvaro@externa.com", estado: "CONFIRMADO" },
    { fecha: day(3), dept: "SALA_DOCENTE", nombre: "Clase de Redes", ini: "14:00", fin: "16:00", lugar: "AULA 403", notas: "", resp: "Ing. Gomez", tipo: "INTERNA", contacto: "gomez@nur.edu", estado: "CONFIRMADO" },

    // ---- Friday ----
    { fecha: day(4), dept: "SALA_DOCENTE", nombre: "Seminario de Lenguas", ini: "13:00", fin: "15:00", lugar: "AULA 411", notas: "Audio", resp: "Lic. Mamani", tipo: "INTERNA", contacto: "mamani@nur.edu", estado: "CONFIRMADO" },
    { fecha: day(4), dept: "PLATAFORMA_ESTUDIANTIL", nombre: "Futbol de los Viernes", ini: "17:00", fin: "20:00", lugar: "CANCHA", notas: "", resp: "Pedro", tipo: "INTERNA", contacto: "pedro@nur.edu", estado: "CONFIRMADO" },
  ];

  for (const r of demo) {
    await db.reservation.create({
      data: {
        fechaActividad: r.fecha,
        departmentId: deptMap[r.dept],
        nombreActividad: r.nombre,
        horarioInicio: r.ini,
        horarioFin: r.fin,
        lugar: r.lugar,
        notas: r.notas,
        responsable: r.resp,
        tipoReserva: r.tipo,
        numeroFactura: r.factura ?? null,
        contacto: r.contacto,
        estado: r.estado,
        createdBy: "seed",
      },
    });
  }

  console.log(`Created ${demo.length} demo reservations.`);
  console.log("Seed complete.");
}

main()
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(async () => {
    await db.$disconnect();
  });
