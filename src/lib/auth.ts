import { cookies } from "next/headers";
import crypto from "crypto";
import { db } from "./db";
import type { UserSession, DepartmentInfo } from "./types";

const SECRET = process.env.AUTH_SECRET || "reservas-dev-secret-key-change-me";
const COOKIE_NAME = "reservas_session";

function sign(payload: string): string {
  const sig = crypto.createHmac("sha256", SECRET).update(payload).digest("hex");
  return `${payload}.${sig}`;
}

function verify(token: string): string | null {
  const idx = token.lastIndexOf(".");
  if (idx === -1) return null;
  const payload = token.slice(0, idx);
  const sig = token.slice(idx + 1);
  const expected = crypto.createHmac("sha256", SECRET).update(payload).digest("hex");
  // timing safe compare
  if (sig.length !== expected.length) return null;
  if (!crypto.timingSafeEqual(Buffer.from(sig), Buffer.from(expected))) return null;
  return payload;
}

export function hashPassword(password: string): string {
  const salt = crypto.createHmac("sha256", SECRET).update("salt-reservas").digest().slice(0, 16);
  const hash = crypto.scryptSync(password, salt, 64).toString("hex");
  return `${salt.toString("hex")}:${hash}`;
}

export function verifyPassword(password: string, stored: string): boolean {
  const [saltHex, hashHex] = stored.split(":");
  if (!saltHex || !hashHex) return false;
  const salt = Buffer.from(saltHex, "hex");
  const hash = crypto.scryptSync(password, salt, 64).toString("hex");
  if (hash.length !== hashHex.length) return false;
  return crypto.timingSafeEqual(Buffer.from(hash), Buffer.from(hashHex));
}

export async function createSession(userId: string): Promise<void> {
  const payload = JSON.stringify({ uid: userId, ts: Date.now() });
  const token = sign(Buffer.from(payload).toString("base64url"));
  const store = await cookies();
  store.set(COOKIE_NAME, token, {
    httpOnly: true,
    sameSite: "lax",
    path: "/",
    maxAge: 60 * 60 * 24 * 7, // 7 days
  });
}

export async function destroySession(): Promise<void> {
  const store = await cookies();
  store.delete(COOKIE_NAME);
}

export async function getCurrentUser(): Promise<UserSession | null> {
  const store = await cookies();
  const token = store.get(COOKIE_NAME)?.value;
  if (!token) return null;
  const payloadB64 = verify(token);
  if (!payloadB64) return null;
  let payload: { uid: string; ts: number };
  try {
    payload = JSON.parse(Buffer.from(payloadB64, "base64url").toString("utf8"));
  } catch {
    return null;
  }
  const user = await db.user.findUnique({
    where: { id: payload.uid },
    include: { department: true },
  });
  if (!user) return null;
  const dept: DepartmentInfo = {
    id: user.department.id,
    name: user.department.name,
    code: user.department.code,
    canManageAll: user.department.canManageAll,
    locationType: user.department.locationType,
  };
  return {
    id: user.id,
    username: user.username,
    displayName: user.displayName,
    departmentId: user.departmentId,
    department: dept,
  };
}
