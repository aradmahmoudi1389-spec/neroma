import { NextResponse } from "next/server";
import { verifyOtp } from "@/lib/auth/service";
import { SESSION_COOKIE, SESSION_DAYS, sessionCookieOptions } from "@/lib/auth/session";
import { readBody, fail, badRequest, dbFailure } from "@/lib/http";

export const runtime = "nodejs";

export async function POST(req: Request) {
  const body = await readBody(req);
  if (!body) return badRequest("درخواست نامعتبر است.");
  try {
    const result = await verifyOtp(body.phone, body.code);
    if ("code" in result) return fail(result);

    const res = NextResponse.json({
      ok: true,
      user: { id: result.user.id, phone: result.user.phone, name: result.user.name },
    });
    res.cookies.set(SESSION_COOKIE, result.token, sessionCookieOptions(SESSION_DAYS * 24 * 60 * 60));
    return res;
  } catch (e) {
    return dbFailure(e, "auth/verify-otp");
  }
}
