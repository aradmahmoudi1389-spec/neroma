import { NextResponse } from "next/server";
import { verifyOtp } from "@/lib/auth/service";
import { SESSION_COOKIE, SESSION_DAYS, sessionCookieOptions } from "@/lib/auth/session";
import { readBody, fail, badRequest, dbFailure, tooManyRequests } from "@/lib/http";
import { trustedClientIp } from "@/lib/client-ip";
import { consumeRate } from "@/lib/rate-limit";

export const runtime = "nodejs";

const MINUTE = 60 * 1000;
/** Per trusted IP: code checks per minute. Stops one source from guessing across many numbers. */
const IP_VERIFY_PER_MINUTE = 30;

export async function POST(req: Request) {
  const body = await readBody(req);
  if (!body) return badRequest("درخواست نامعتبر است.");
  try {
    const ip = trustedClientIp(req);
    if (ip) {
      const gate = await consumeRate(`ip:verify:${ip}`, MINUTE, IP_VERIFY_PER_MINUTE);
      if (!gate.allowed) return tooManyRequests(gate.retryAfterSec);
    }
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
