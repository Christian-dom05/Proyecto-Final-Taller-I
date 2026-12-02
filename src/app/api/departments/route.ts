import { NextResponse } from "next/server";
import { db } from "@/lib/db";
import { getRequestUser } from "@/lib/auth";

export const runtime = "nodejs";

// List departments (for selecting who reserves, used by Informaciones)
export async function GET(req: Request) {
  const me = await getRequestUser(req);
  if (!me) {
    return NextResponse.json({ error: "No autenticado" }, { status: 401 });
  }
  const departments = await db.department.findMany({
    orderBy: { name: "asc" },
    select: { id: true, name: true, code: true, canManageAll: true, locationType: true },
  });
  return NextResponse.json({ departments });
}
