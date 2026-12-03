import { NextResponse } from "next/server";
import { Prisma } from "@prisma/client";
import type { ServiceError } from "@/lib/auth/service";

export function fail(e: ServiceError) {
  return NextResponse.json({ error: e.code, message: e.message }, { status: e.status });
}

export function ok<T>(data: T, status = 200) {
  return NextResponse.json(data, { status });
}

/** Reads a JSON object body. Returns null for invalid JSON or non-object bodies. */
export async function readBody(req: Request): Promise<Record<string, unknown> | null> {
  try {
    const data = (await req.json()) as unknown;
    return data && typeof data === "object" && !Array.isArray(data) ? (data as Record<string, unknown>) : null;
  } catch {
    return null;
  }
}

export const badRequest = (message: string) => NextResponse.json({ error: "bad_request", message }, { status: 400 });
export const notFound = () => NextResponse.json({ error: "not_found", message: "موردی پیدا نشد." }, { status: 404 });
export const unauthorized = () =>
  NextResponse.json({ error: "unauthorized", message: "برای ادامه وارد حساب خود شوید." }, { status: 401 });

/**
 * Converts a database failure into a safe response. Only the Prisma error code is logged,
 * never the query, the row values, or any secret.
 */
export function dbFailure(e: unknown, route: string) {
  const code = e instanceof Prisma.PrismaClientKnownRequestError ? e.code : e instanceof Error ? e.name : "unknown";
  console.error(`[${route}] database error: ${code}`);
  return NextResponse.json(
    { error: "db_unavailable", message: "خطا در دسترسی به اطلاعات. کمی بعد دوباره تلاش کنید." },
    { status: 503 },
  );
}

/** Maps a permission denial to its response: 404 hides existence, 403 means a member lacks the role. */
export function deniedResponse(d: { denied: 403 | 404 }) {
  if (d.denied === 403) {
    return NextResponse.json({ error: "forbidden", message: "این کار با نقش شما مجاز نیست." }, { status: 403 });
  }
  return notFound();
}

export function tooManyRequests(retryAfterSec: number) {
  return NextResponse.json(
    { error: "rate_limited", message: "تعداد درخواست‌ها زیاد است. کمی بعد دوباره تلاش کنید." },
    { status: 429, headers: { "Retry-After": String(retryAfterSec) } },
  );
}
