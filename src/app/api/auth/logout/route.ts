import { NextResponse } from "next/server";
import { cookies } from "next/headers";
import { revokeSession } from "@/lib/auth/service";
import { SESSION_COOKIE, sessionCookieOptions } from "@/lib/auth/session";
import { dbFailure } from "@/lib/http";

export const runtime = "nodejs";

export async function POST() {
  try {
    const store = await cookies();
    await revokeSession(store.get(SESSION_COOKIE)?.value);
    const res = NextResponse.json({ ok: true });
    res.cookies.set(SESSION_COOKIE, "", sessionCookieOptions(0));
    return res;
  } catch (e) {
    return dbFailure(e, "auth/logout");
  }
}
