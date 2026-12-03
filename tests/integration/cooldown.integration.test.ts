import { test, before, after } from "node:test";
import assert from "node:assert/strict";
import { randomBytes } from "node:crypto";

// Measures the send-OTP cooldown guard alone. The guard's reservation step (lock + count + reserve)
// is run directly with the same SQL and transaction shape as sendOtp, so no SMS call happens.
// Rows for this test phone are removed afterwards.

process.env.OTP_SECRET = process.env.OTP_SECRET ?? randomBytes(24).toString("base64url");
const PHONE = "09180000555";
const COOLDOWN_MS = 60 * 1000;

type Db = typeof import("../../src/lib/db.ts").db;
let db: Db;

async function reserve(phone: string): Promise<"reserved" | "cooldown"> {
  const now = Date.now();
  return db.$transaction(
    async (tx) => {
      await tx.$executeRaw`SELECT pg_advisory_xact_lock(hashtext(${phone}))`;
      const recent = await tx.otpCode.count({ where: { phone, createdAt: { gt: new Date(now - COOLDOWN_MS) } } });
      if (recent > 0) return "cooldown" as const;
      await tx.otpCode.create({
        data: { phone, codeHash: "pending", expiresAt: new Date(now), consumedAt: new Date(now) },
      });
      return "reserved" as const;
    },
    { timeout: 20_000, maxWait: 20_000 },
  );
}

before(async () => {
  db = (await import("../../src/lib/db.ts")).db;
});

after(async () => {
  await db.otpCode.deleteMany({ where: { phone: PHONE } });
  await db.$disconnect();
});

test("cooldown guard: 6 parallel reservations -> exactly 1 reserved, 5 cooldown", { timeout: 300_000 }, async () => {
  await db.otpCode.deleteMany({ where: { phone: PHONE } });
  const outcomes = await Promise.all(Array.from({ length: 6 }, () => reserve(PHONE)));
  const reserved = outcomes.filter((o) => o === "reserved").length;
  const cooldown = outcomes.filter((o) => o === "cooldown").length;
  assert.equal(reserved, 1, `exactly one reservation may succeed, got ${reserved}`);
  assert.equal(cooldown, 5, `five must hit cooldown, got ${cooldown}`);
});

test("cooldown guard: a released reservation (failed SMS) does not block the next attempt", async () => {
  await db.otpCode.deleteMany({ where: { phone: PHONE } });
  assert.equal(await reserve(PHONE), "reserved");
  // Simulate the failed-SMS release used by sendOtp.
  await db.otpCode.deleteMany({ where: { phone: PHONE } });
  assert.equal(await reserve(PHONE), "reserved", "after release, the next attempt must be allowed");
});
