import { test, before, after } from "node:test";
import assert from "node:assert/strict";
import { randomBytes } from "node:crypto";

// Integration test against the configured database (DATABASE_URL). It creates one throwaway user
// with a unique phone number and deletes that user in `after` (sessions cascade). No other row is read or changed.

type Db = typeof import("../../src/lib/db.ts").db;
type Purge = typeof import("../../src/lib/auth/service.ts").purgeExpiredSessions;

let db: Db;
let purgeExpiredSessions: Purge;
let userId: string;
const phone = "09" + String(Math.floor(Math.random() * 1e9)).padStart(9, "0");

before(async () => {
  db = (await import("../../src/lib/db.ts")).db;
  purgeExpiredSessions = (await import("../../src/lib/auth/service.ts")).purgeExpiredSessions;
  const user = await db.user.create({ data: { phone } });
  userId = user.id;
});

after(async () => {
  if (userId) await db.user.delete({ where: { id: userId } }).catch(() => undefined);
  await db.$disconnect();
});

const hash = () => randomBytes(32).toString("hex");
const DAY = 24 * 60 * 60 * 1000;

test("purge: removes this user's expired and revoked sessions, keeps the active one", async () => {
  const future = new Date(Date.now() + 30 * DAY);
  const past = new Date(Date.now() - DAY);
  await db.session.createMany({
    data: [
      { userId, tokenHash: hash(), expiresAt: past },
      { userId, tokenHash: hash(), expiresAt: future, revokedAt: new Date() },
      { userId, tokenHash: hash(), expiresAt: future },
    ],
  });

  const removed = await purgeExpiredSessions(userId);
  assert.equal(removed, 2, "the expired and the revoked session must be removed");

  const remaining = await db.session.findMany({ where: { userId }, select: { expiresAt: true, revokedAt: true } });
  assert.equal(remaining.length, 1);
  assert.equal(remaining[0].revokedAt, null);
  assert.ok(remaining[0].expiresAt > new Date(), "the remaining session must still be valid");
});

test("purge: does not touch another user's sessions", async () => {
  const other = await db.user.create({ data: { phone: "09" + String(Math.floor(Math.random() * 1e9)).padStart(9, "0") } });
  try {
    await db.session.create({ data: { userId: other.id, tokenHash: hash(), expiresAt: new Date(Date.now() - DAY) } });
    await purgeExpiredSessions(userId);
    const stillThere = await db.session.count({ where: { userId: other.id } });
    assert.equal(stillThere, 1, "another user's expired session must not be removed by this user's purge");
  } finally {
    await db.user.delete({ where: { id: other.id } }).catch(() => undefined);
  }
});
