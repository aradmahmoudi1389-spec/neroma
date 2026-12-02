import { NextResponse } from "next/server";

export const runtime = "nodejs";

/**
 * Reports presence of key environment variables and whether a database is
 * configured. No credentials or values are ever returned, only booleans.
 */
export async function GET() {
  const checks = {
    TARS_API_KEY: !!process.env.TARS_API_KEY,
    AVALAI_API_KEY: !!process.env.AVALAI_API_KEY,
    JWT_SECRET: !!process.env.JWT_SECRET,
    ENCRYPTION_KEY: !!process.env.ENCRYPTION_KEY,
    DATABASE_URL: !!process.env.DATABASE_URL,
  };

  // No Prisma client/schema exists in this project yet, so the database check
  // only confirms a connection string is present — it does not open a connection.
  const database = checks.DATABASE_URL
    ? { configured: true, connected: null as boolean | null, note: "DATABASE_URL is set, but no Prisma client is wired up yet to verify a live connection." }
    : { configured: false, connected: false, note: "DATABASE_URL is not set." };

  const ok = checks.TARS_API_KEY && checks.JWT_SECRET && checks.ENCRYPTION_KEY;

  return NextResponse.json(
    { ok, checks, database, time: new Date().toISOString() },
    { status: ok ? 200 : 503 },
  );
}
