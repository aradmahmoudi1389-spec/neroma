import { NextResponse } from "next/server";
import { sendOtp } from "@/lib/auth/service";
import { readBody, fail, badRequest, dbFailure } from "@/lib/http";

export const runtime = "nodejs";

export async function POST(req: Request) {
  const body = await readBody(req);
  if (!body) return badRequest("درخواست نامعتبر است.");
  try {
    const result = await sendOtp(body.phone);
    if ("code" in result) return fail(result);
    // Same response shape regardless of whether the phone is registered.
    return NextResponse.json(result);
  } catch (e) {
    return dbFailure(e, "auth/send-otp");
  }
}
