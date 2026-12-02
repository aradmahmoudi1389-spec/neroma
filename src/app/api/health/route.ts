import { NextResponse } from "next/server";
import { db, databaseConfigured } from "@/lib/db";
import { smsConfigured } from "@/lib/sms";

export const runtime = "nodejs";

const DB_TIMEOUT_MS = 3000;

async function checkDatabase(): Promise<{ configured: boolean; connected: boolean; note: string }> {
  if (!databaseConfigured()) return { configured: false, connected: false, note: "DATABASE_URL تنظیم نشده است." };
  try {
    const timeout = new Promise<never>((_, reject) => setTimeout(() => reject(new Error("timeout")), DB_TIMEOUT_MS));
    await Promise.race([db.$queryRaw`SELECT 1`, timeout]);
    return { configured: true, connected: true, note: "اتصال به دیتابیس برقرار است." };
  } catch {
    // Only a generic reason: never the URL or driver message.
    return { configured: true, connected: false, note: "اتصال به دیتابیس برقرار نشد." };
  }
}

/** Reports presence of required settings (booleans only) and a live database check. Never returns values. */
export async function GET() {
  const checks = {
    TARS_API_KEY: !!process.env.TARS_API_KEY,
    AVALAI_API_KEY: !!process.env.AVALAI_API_KEY,
    JWT_SECRET: !!process.env.JWT_SECRET,
    ENCRYPTION_KEY: !!process.env.ENCRYPTION_KEY,
    OTP_SECRET: !!process.env.OTP_SECRET && process.env.OTP_SECRET.length >= 32,
    DATABASE_URL: databaseConfigured(),
    SMS_PROVIDER: smsConfigured(),
  };
  const database = await checkDatabase();

  // Launch-blocking items: the app cannot store data or sign users in without these.
  const ok = database.connected && checks.OTP_SECRET && checks.ENCRYPTION_KEY && checks.TARS_API_KEY;
  return NextResponse.json(
    { ok, checks, database, time: new Date().toISOString() },
    { status: ok ? 200 : 503 },
  );
}
