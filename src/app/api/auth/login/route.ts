import { NextResponse } from "next/server";
import { db } from "@/lib/db";
import { verifyPassword, createSessionToken, COOKIE_NAME, COOKIE_OPTIONS } from "@/lib/auth";

export const runtime = "nodejs";

export async function POST(req: Request) {
  try {
    const body = await req.json();
    const username = String(body?.username ?? "").trim().toLowerCase();
    const password = String(body?.password ?? "");

    if (!username || !password) {
      return NextResponse.json({ error: "Usuario y contraseña son obligatorios" }, { status: 400 });
    }

    const user = await db.user.findUnique({
      where: { username },
      include: { department: true },
    });

    if (!user || !verifyPassword(password, user.passwordHash)) {
      return NextResponse.json({ error: "Usuario o contraseña incorrectos" }, { status: 401 });
    }

    // Build the signed session token and attach it directly to the response so
    // the Set-Cookie header is reliably sent to the browser.
    const token = createSessionToken(user.id);
    const response = NextResponse.json({
      id: user.id,
      username: user.username,
      displayName: user.displayName,
      departmentId: user.departmentId,
      department: {
        id: user.department.id,
        name: user.department.name,
        code: user.department.code,
        canManageAll: user.department.canManageAll,
        locationType: user.department.locationType,
      },
    });
    response.cookies.set(COOKIE_NAME, token, COOKIE_OPTIONS);
    return response;
  } catch (e) {
    console.error("Login error:", e);
    return NextResponse.json({ error: "Error interno del servidor" }, { status: 500 });
  }
}
