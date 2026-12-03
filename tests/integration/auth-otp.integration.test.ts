import { test, before, after } from "node:test";
import assert from "node:assert/strict";

// Integration test against the configured database (DATABASE_URL) and OTP_SECRET.
// Codes are seeded directly as HMAC hashes (the test seeding mechanism). No SMS is sent: sendOtp is only
// called in the case where it must refuse before reaching the provider.
// Every row is created for one throwaway phone number and removed in `after`.

type Db = typeof import("../../src/lib/db.ts").db;
type Svc = typeof import("../../src/lib/auth/service.ts");
type Otp = typeof import("../../src/lib/auth/otp.ts");
type SessionLib = typeof import("../../src/lib/auth/session.ts");

let db: Db;
let svc: Svc;
let otp: Otp;
let sessionLib: SessionLib;
const phone = "09" + String(Math.floor(Math.random() * 1e9)).padStart(9, "0");
const CODE = "482913";
const WRONG = "000000";

before(async () => {
  if (!process.env.OTP_SECRET || process.env.OTP_SECRET.length < 32) {
    throw new Error("OTP_SECRET (>= 32 chars) must be set for this test. Source .env.local in the test shell; values are not printed.");
  }
  db = (await import("../../src/lib/db.ts")).db;
  svc = await import("../../src/lib/auth/service.ts");
  otp = await import("../../src/lib/auth/otp.ts");
  sessionLib = await import("../../src/lib/auth/session.ts");
});

after(async () => {
  if (!db) return;
  await db.otpCode.deleteMany({ where: { phone } }).catch(() => undefined);
  await db.user.deleteMany({ where: { phone } }).catch(() => undefined);
  await db.$disconnect();
});

async function reset() {
  await db.otpCode.deleteMany({ where: { phone } });
}

async function seed(code: string, opts: { expiresInMs?: number; attempts?: number } = {}) {
  await db.otpCode.create({
    data: {
      phone,
      codeHash: otp.hashOtp(phone, code),
      expiresAt: new Date(Date.now() + (opts.expiresInMs ?? otp.OTP_TTL_MS)),
      attempts: opts.attempts ?? 0,
    },
  });
}

test("send-otp refuses before any provider call when OTP_SECRET is missing", async () => {
  const saved = process.env.OTP_SECRET;
  delete process.env.OTP_SECRET;
  try {
    const r = await svc.sendOtp(phone);
    assert.ok(!("ok" in r && r.ok), "must not report success");
    assert.equal((r as { status: number }).status, 503);
    assert.equal((r as { code: string }).code, "otp_not_configured");
    const rows = await db.otpCode.count({ where: { phone } });
    assert.equal(rows, 0, "no reservation row may be written when OTP is not configured");
  } finally {
    process.env.OTP_SECRET = saved;
  }
});

test("verify-otp: correct seeded code signs in once; the same code cannot be reused", async () => {
  await reset();
  await seed(CODE);
  const first = await svc.verifyOtp(phone, CODE);
  assert.ok("token" in first, "first use must succeed");
  assert.ok(first.token.length >= 40, "session token is random and long");
  const stored = await db.session.findFirst({ where: { userId: first.user.id, tokenHash: sessionLib.hashSessionToken(first.token) } });
  assert.ok(stored, "only the hash of the token is stored, and it matches");

  const second = await svc.verifyOtp(phone, CODE);
  assert.ok(!("token" in second), "reuse must fail");
  assert.ok(["code_expired", "code_used"].includes((second as { code: string }).code));
});

test("verify-otp: wrong code counts attempts; after the limit even the right code is refused", async () => {
  await reset();
  await seed(CODE);
  for (let i = 1; i <= otp.OTP_MAX_ATTEMPTS; i += 1) {
    const r = await svc.verifyOtp(phone, WRONG);
    assert.ok(!("token" in r));
    assert.equal((r as { code: string }).code, "code_invalid");
  }
  const blocked = await svc.verifyOtp(phone, CODE);
  assert.ok(!("token" in blocked), "the right code must be refused after too many attempts");
  assert.equal((blocked as { status: number }).status, 429);
  assert.equal((blocked as { code: string }).code, "too_many_attempts");
});

test("verify-otp: an expired code is refused", async () => {
  await reset();
  await seed(CODE, { expiresInMs: -1000 });
  const r = await svc.verifyOtp(phone, CODE);
  assert.ok(!("token" in r));
  assert.equal((r as { code: string }).code, "code_expired");
});

test("verify-otp: malformed input is refused without touching the database", async () => {
  const r = await svc.verifyOtp(phone, "12ab");
  assert.ok(!("token" in r));
  assert.equal((r as { status: number }).status, 400);
});
