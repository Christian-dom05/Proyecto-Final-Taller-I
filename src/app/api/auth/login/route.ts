import { NextResponse } from "next/server";
import { db } from "@/lib/db";
import {
  verifyPassword,
  createSessionToken,
  COOKIE_NAME,
  COOKIE_OPTIONS,
  COOKIE_OPTIONS_CROSS_SITE,
} from "@/lib/auth";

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

    // Build the signed session token.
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
      // The client stores this token and sends it back via the
      // Authorization header, which works even when cookies are blocked
      // (cross-site iframes, third-party cookie blocking, etc.).
      token,
    });

    // Cookie fallback for first-party contexts. Use SameSite=None + Secure
    // when the request arrived over HTTPS (e.g. through the gateway), since
    // Lax cookies are never sent in cross-site iframe contexts.
    const forwardedProto = req.headers.get("x-forwarded-proto");
    const isHttps =
      (forwardedProto && forwardedProto.includes("https")) || req.url.startsWith("https://");
    response.cookies.set(COOKIE_NAME, token, isHttps ? COOKIE_OPTIONS_CROSS_SITE : COOKIE_OPTIONS);

    return response;
  } catch (e) {
    console.error("Login error:", e);
    return NextResponse.json({ error: "Error interno del servidor" }, { status: 500 });
  }
}
