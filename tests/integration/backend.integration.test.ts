import { test, before, after } from "node:test";
import assert from "node:assert/strict";
import { randomBytes } from "node:crypto";

// Integration tests against the real database (DATABASE_URL). Each run creates its own users
// and projects with a unique tag, and deletes everything it created in `after`. Existing
// rows are never read or changed. OTP_SECRET is set only for this process.

process.env.OTP_SECRET ??= randomBytes(24).toString("base64url");
process.env.ENCRYPTION_KEY ??= randomBytes(24).toString("base64url");

const RUN = `itest-${Date.now().toString(36)}-${randomBytes(3).toString("hex")}`;
const PHONE_A = "09190000001";
const PHONE_B = "09190000002";

type Db = typeof import("../../src/lib/db.ts").db;
let db: Db;
let svc: typeof import("../../src/lib/auth/service.ts");
let store: typeof import("../../src/lib/project-store.ts");
let guard: typeof import("../../src/lib/auth/guard.ts");

const createdUserIds: string[] = [];
const createdProjectIds: string[] = [];

async function sendAndGetCode(phone: string): Promise<string> {
  // Test-only shortcut: the real SMS adapter is not called. A known code is stored as its HMAC,
  // exactly as sendOtp would store a random one, so verifyOtp is exercised unchanged.
  const otp = await import("../../src/lib/auth/otp.ts");
  const code = "424242";
  await db.otpCode.deleteMany({ where: { phone } });
  await db.otpCode.create({
    data: { phone, codeHash: otp.hashOtp(phone, code), expiresAt: new Date(Date.now() + 120_000) },
  });
  return code;
}

before(async () => {
  db = (await import("../../src/lib/db.ts")).db;
  svc = await import("../../src/lib/auth/service.ts");
  store = await import("../../src/lib/project-store.ts");
  guard = await import("../../src/lib/auth/guard.ts");
  await db.$queryRaw`SELECT 1`;
});

after(async () => {
  // Remove only what this run created, in dependency order.
  if (createdProjectIds.length) {
    await db.project.deleteMany({ where: { id: { in: createdProjectIds } } });
  }
  if (createdUserIds.length) {
    await db.user.deleteMany({ where: { id: { in: createdUserIds } } });
  }
  await db.otpCode.deleteMany({ where: { phone: { in: [PHONE_A, PHONE_B] } } });
  await db.$disconnect();
});

test("database connection: SELECT 1 succeeds", async () => {
  const rows = await db.$queryRaw<{ ok: number }[]>`SELECT 1 AS ok`;
  assert.equal(rows[0].ok, 1);
});

test("OTP: a correct code verifies once, then cannot be reused", async () => {
  const code = await sendAndGetCode(PHONE_A);
  const first = await svc.verifyOtp(PHONE_A, code);
  assert.ok(!("code" in first), "first verification must succeed");
  createdUserIds.push((first as { user: { id: string } }).user.id);

  const second = await svc.verifyOtp(PHONE_A, code);
  assert.ok("code" in second, "same code must not verify twice");
});

test("OTP: wrong code is rejected and attempts are limited", async () => {
  await sendAndGetCode(PHONE_B);
  for (let i = 0; i < 4; i++) {
    const r = await svc.verifyOtp(PHONE_B, "000000");
    assert.ok("code" in r);
  }
  const fifth = await svc.verifyOtp(PHONE_B, "000000");
  assert.ok("code" in fifth);
  // Even the correct code is refused after the limit.
  const correct = await svc.verifyOtp(PHONE_B, "424242");
  assert.ok("code" in correct, "correct code must be refused after 5 attempts");
  const row = await db.otpCode.findFirst({ where: { phone: PHONE_B }, orderBy: { createdAt: "desc" } });
  assert.ok(row && row.attempts >= 5);
});

test("OTP: stored value is a hash, never the plain code", async () => {
  const code = await sendAndGetCode(PHONE_A);
  const row = await db.otpCode.findFirst({ where: { phone: PHONE_A }, orderBy: { createdAt: "desc" } });
  assert.ok(row);
  assert.match(row.codeHash, /^[0-9a-f]{64}$/);
  assert.notEqual(row.codeHash, code);
  await svc.verifyOtp(PHONE_A, code); // consume so later tests start clean
});

test("session: token works, then is revoked after logout", async () => {
  const code = await sendAndGetCode(PHONE_A);
  const result = (await svc.verifyOtp(PHONE_A, code)) as { token: string; user: { id: string } };
  createdUserIds.push(result.user.id);

  const me = await svc.currentUser(result.token);
  assert.equal(me?.id, result.user.id);

  await svc.revokeSession(result.token);
  const after = await svc.currentUser(result.token);
  assert.equal(after, null, "revoked session must be rejected");
});

test("session: a random token that was never issued is rejected", async () => {
  const user = await svc.currentUser(randomBytes(32).toString("base64url"));
  assert.equal(user, null);
});

async function makeUser(phone: string) {
  const u = await db.user.create({ data: { phone } });
  createdUserIds.push(u.id);
  return u;
}

test("projects: create, read, update and soft-delete under owner", async () => {
  const owner = await makeUser("09190000101");
  const created = await store.createProject({
    ownerId: owner.id,
    name: `${RUN}-proj`,
    space: "build",
    files: { "index.html": "<h1>hi</h1>", "styles/app.css": "h1{}" },
    localId: `${RUN}-local-1`,
  });
  createdProjectIds.push(created.id);
  assert.equal(created.created, true);

  const files = await store.readFiles(created.id);
  assert.equal(files["index.html"], "<h1>hi</h1>");

  const again = await store.createProject({
    ownerId: owner.id,
    name: "dup",
    space: "build",
    files: {},
    localId: `${RUN}-local-1`,
  });
  assert.equal(again.id, created.id, "re-importing the same localId must not duplicate");
  assert.equal(again.created, false);

  const renamed = await store.updateProject(created.id, owner.id, { name: `${RUN}-renamed` });
  assert.equal(renamed, true);

  const deleted = await store.softDeleteProject(created.id, owner.id);
  assert.equal(deleted, true);
  const access = await guard.projectAccess(created.id, owner.id, "viewer");
  assert.equal(access, null, "soft-deleted project must not be accessible");
});

test("files: save, change, delete, and version history", async () => {
  const owner = await makeUser("09190000102");
  const p = await store.createProject({ ownerId: owner.id, name: `${RUN}-files`, space: "build", files: { "a.txt": "1" } });
  createdProjectIds.push(p.id);

  const unchanged = await store.saveFiles(p.id, owner.id, { "a.txt": "1" });
  assert.equal(typeof unchanged === "object" && unchanged.changed, false, "same content must not be saved");
  assert.equal(typeof unchanged === "object" && unchanged.version, null, "same content must not create a version");
  assert.equal(typeof unchanged === "object" && typeof unchanged.revision, "string", "the current revision is returned for the next save");

  const changed = await store.saveFiles(p.id, owner.id, { "a.txt": "2", "b.txt": "x" }, "edit");
  assert.equal(typeof changed === "object" && changed.changed, true);
  assert.equal(typeof changed === "object" && changed.version, 2);

  const removed = await store.saveFiles(p.id, owner.id, { "b.txt": "x" }, "delete a");
  assert.equal(typeof removed === "object" && removed.changed, true);
  const files = await store.readFiles(p.id);
  assert.deepEqual(Object.keys(files), ["b.txt"], "file missing from the new set must be deleted");

  const restored = await store.restoreVersion(p.id, owner.id, 1);
  assert.equal(typeof restored === "object" && restored.changed, true);
  const back = await store.readFiles(p.id);
  assert.equal(back["a.txt"], "1");
});

test("ownership: a second user cannot read, edit, or delete the first user's project", async () => {
  const owner = await makeUser("09190000103");
  const intruder = await makeUser("09190000104");
  const p = await store.createProject({ ownerId: owner.id, name: `${RUN}-private`, space: "build", files: { "s.txt": "secret" } });
  createdProjectIds.push(p.id);

  assert.equal(await guard.projectAccess(p.id, intruder.id, "viewer"), null, "read must be denied");
  assert.deepEqual(await guard.checkAccess(p.id, intruder.id, "viewer"), { ok: false, denied: 404 }, "non-member read: 404");
  assert.deepEqual(await store.saveFiles(p.id, intruder.id, { "s.txt": "hacked" }), { ok: false, denied: 404 }, "non-member write: 404");
  assert.deepEqual(await store.updateProject(p.id, intruder.id, { name: "x" }), { ok: false, denied: 404 }, "non-member rename: 404");
  assert.deepEqual(await store.softDeleteProject(p.id, intruder.id), { ok: false, denied: 404 }, "non-member delete: 404");
  assert.deepEqual(await store.listVersions(p.id, intruder.id), { ok: false, denied: 404 }, "non-member versions: 404");

  const stillSecret = await store.readFiles(p.id);
  assert.equal(stillSecret["s.txt"], "secret", "owner data must be unchanged");
});

test("membership: a viewer can read but not edit", async () => {
  const owner = await makeUser("09190000105");
  const viewer = await makeUser("09190000106");
  const p = await store.createProject({ ownerId: owner.id, name: `${RUN}-shared`, space: "build", files: { "v.txt": "a" } });
  createdProjectIds.push(p.id);
  await db.projectMember.create({ data: { projectId: p.id, userId: viewer.id, role: "viewer" } });

  assert.ok(await guard.projectAccess(p.id, viewer.id, "viewer"), "viewer can read");
  assert.deepEqual(await store.saveFiles(p.id, viewer.id, { "v.txt": "b" }), { ok: false, denied: 403 }, "viewer write: 403");
});

test("conversations and messages: stored per owner, invisible to others", async () => {
  const owner = await makeUser("09190000107");
  const other = await makeUser("09190000108");
  const conv = await db.conversation.create({
    data: { userId: owner.id, mode: "chat", title: `${RUN}-chat`, model: "claude-haiku-5-5" },
  });
  await db.message.createMany({
    data: [
      { conversationId: conv.id, role: "user", content: "سلام" },
      { conversationId: conv.id, role: "assistant", content: "سلام!" },
    ],
  });

  const msgs = await db.message.findMany({ where: { conversationId: conv.id }, orderBy: { createdAt: "asc" } });
  assert.equal(msgs.length, 2);
  assert.equal(msgs[0].role, "user");

  const seenByOther = await db.conversation.findFirst({ where: { id: conv.id, userId: other.id } });
  assert.equal(seenByOther, null, "another user must not see the conversation");

  await db.conversation.delete({ where: { id: conv.id } });
});
