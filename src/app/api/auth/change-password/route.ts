import { NextResponse } from "next/server";
import { db } from "@/lib/db";
import { verifyPassword, hashPassword, getRequestUser } from "@/lib/auth";

export const runtime = "nodejs";

// POST /api/auth/change-password
// Body: { username?, currentPassword, newPassword }
// - With `username`: pre-auth flow (from the login screen). The current
//   password is verified before allowing the change.
// - Without `username`: in-app flow; the session user (Bearer token / cookie)
//   is the target.
export async function POST(req: Request) {
  try {
    const body = await req.json().catch(() => null);
    if (!body) {
      return NextResponse.json({ error: "Cuerpo de la petición inválido" }, { status: 400 });
    }

    const username = body?.username ? String(body.username).trim().toLowerCase() : "";
    const currentPassword = String(body?.currentPassword ?? "");
    const newPassword = String(body?.newPassword ?? "");

    if (!currentPassword || !newPassword) {
      return NextResponse.json({ error: "Complete todos los campos" }, { status: 400 });
    }
    if (newPassword.length < 6) {
      return NextResponse.json(
        { error: "La nueva contraseña debe tener al menos 6 caracteres" },
        { status: 400 }
      );
    }
    if (newPassword === currentPassword) {
      return NextResponse.json(
        { error: "La nueva contraseña debe ser diferente a la actual" },
        { status: 400 }
      );
    }

    // Resolve the target user.
    let user = null;
    if (username) {
      user = await db.user.findUnique({ where: { username } });
    } else {
      const me = await getRequestUser(req);
      if (me) {
        user = await db.user.findUnique({ where: { id: me.id } });
      }
    }

    if (!user || !verifyPassword(currentPassword, user.passwordHash)) {
      return NextResponse.json({ error: "Usuario o contraseña incorrectos" }, { status: 401 });
    }

    await db.user.update({
      where: { id: user.id },
      data: { passwordHash: hashPassword(newPassword) },
    });

    return NextResponse.json({ ok: true });
  } catch (e) {
    console.error("Change password error:", e);
    return NextResponse.json({ error: "Error interno del servidor" }, { status: 500 });
  }
}
