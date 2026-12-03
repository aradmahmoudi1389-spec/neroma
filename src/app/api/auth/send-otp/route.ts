import { NextResponse } from "next/server";
import { sendOtp } from "@/lib/auth/service";
import { readBody, fail, badRequest, dbFailure, tooManyRequests } from "@/lib/http";
import { trustedClientIp } from "@/lib/client-ip";
import { consumeRate } from "@/lib/rate-limit";

export const runtime = "nodejs";

const HOUR = 60 * 60 * 1000;
/** Per trusted IP: sends per hour. Skipped entirely when no trusted IP is configured. */
const IP_SENDS_PER_HOUR = 20;

export async function POST(req: Request) {
  const body = await readBody(req);
  if (!body) return badRequest("درخواست نامعتبر است.");
  try {
    const ip = trustedClientIp(req);
    if (ip) {
      const gate = await consumeRate(`ip:send:${ip}`, HOUR, IP_SENDS_PER_HOUR);
      if (!gate.allowed) return tooManyRequests(gate.retryAfterSec);
    }
    const result = await sendOtp(body.phone);
    if ("code" in result) return fail(result);
    // Same response shape regardless of whether the phone is registered.
    return NextResponse.json(result);
  } catch (e) {
    return dbFailure(e, "auth/send-otp");
  }
}
