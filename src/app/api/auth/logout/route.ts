import { NextResponse } from "next/server";
import { COOKIE_NAME, COOKIE_OPTIONS, COOKIE_OPTIONS_CROSS_SITE } from "@/lib/auth";

export const runtime = "nodejs";

export async function POST(req: Request) {
  // Clear the session cookie. The client also removes its stored token from
  // localStorage (the primary auth mechanism in iframe contexts).
  const response = NextResponse.json({ ok: true });
  const forwardedProto = req.headers.get("x-forwarded-proto");
  const isHttps =
    (forwardedProto && forwardedProto.includes("https")) || req.url.startsWith("https://");
  response.cookies.set(COOKIE_NAME, "", {
    ...(isHttps ? COOKIE_OPTIONS_CROSS_SITE : COOKIE_OPTIONS),
    maxAge: 0,
  });
  return response;
}
