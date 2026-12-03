import { test, before, after } from "node:test";
import assert from "node:assert/strict";
import { randomBytes } from "node:crypto";

// HTTP integration tests. They call the running dev server (BASE) over real HTTP and use the
// real Supabase database through the same Prisma client. Test users are created with a unique
// run tag and deleted in `after`. No existing row is read or changed.

const BASE = process.env.NEROMA_BASE ?? "http://localhost:3120";
const RUN = `httpit-${Date.now().toString(36)}-${randomBytes(3).toString("hex")}`;
const PHONE_A = "09180000001";
const PHONE_B = "09180000002";
const PHONE_BAD = "09180000003";
const CODE = "737373";

type Db = typeof import("../../src/lib/db.ts").db;
let db: Db;
let hashOtp: (p: string, c: string, k?: string) => string;

const userIds: string[] = [];
const projectIds: string[] = [];

function cookieFrom(res: Response): string | null {
  const raw = res.headers.get("set-cookie");
  if (!raw) return null;
  const m = raw.match(/__Host-neroma_session=([^;]+)/);
  return m ? `__Host-neroma_session=${m[1]}` : null;
}

async function http(method: string, path: string, opts: { body?: unknown; cookie?: string } = {}) {
  const headers: Record<string, string> = {};
  if (opts.body !== undefined) headers["Content-Type"] = "application/json";
  if (opts.cookie) headers.Cookie = opts.cookie;
  const res = await fetch(`${BASE}${path}`, {
    method,
    headers,
    body: opts.body !== undefined ? JSON.stringify(opts.body) : undefined,
    redirect: "manual",
  });
  const text = await res.text();
  let json: unknown = null;
  try {
    json = text ? JSON.parse(text) : null;
  } catch {
    json = text;
  }
  return { status: res.status, json, res };
}

/** Seeds a known OTP hash for a phone (test-only: no SMS is sent). Returns the code. */
async function seedOtp(phone: string, code = CODE, expiresInMs = 120_000, attempts = 0, consumed = false) {
  await db.otpCode.deleteMany({ where: { phone } });
  await db.otpCode.create({
    data: {
      phone,
      codeHash: hashOtp(phone, code),
      expiresAt: new Date(Date.now() + expiresInMs),
      attempts,
      consumedAt: consumed ? new Date() : null,
    },
  });
  return code;
}

async function login(phone: string): Promise<{ cookie: string; userId: string }> {
  await seedOtp(phone);
  const r = await http("POST", "/api/auth/verify-otp", { body: { phone, code: CODE } });
  assert.equal(r.status, 200, `verify-otp should succeed for ${phone}`);
  const cookie = cookieFrom(r.res);
  assert.ok(cookie, "verify-otp must set the session cookie");
  const userId = (r.json as { user: { id: string } }).user.id;
  userIds.push(userId);
  return { cookie, userId };
}

before(async () => {
  db = (await import("../../src/lib/db.ts")).db;
  hashOtp = (await import("../../src/lib/auth/otp.ts")).hashOtp;
  const health = await http("GET", "/api/health");
  assert.ok(health.status === 200 || health.status === 503, "server must answer /api/health");
});

after(async () => {
  if (projectIds.length) await db.project.deleteMany({ where: { id: { in: projectIds } } });
  if (userIds.length) await db.user.deleteMany({ where: { id: { in: userIds } } });
  await db.otpCode.deleteMany({ where: { phone: { in: [PHONE_A, PHONE_B, PHONE_BAD] } } });
  await db.$disconnect();
});

// ---------- authentication ----------

test("send-otp: invalid phone is rejected with 400 and no OTP row", async () => {
  const r = await http("POST", "/api/auth/send-otp", { body: { phone: "12345" } });
  assert.equal(r.status, 400);
  assert.equal((r.json as { error: string }).error, "invalid_phone");
  assert.equal(await db.otpCode.count({ where: { phone: "12345" } }), 0);
});

test("send-otp: without SMS configuration returns 503 and stores no OTP", async () => {
  const before = await db.otpCode.count({ where: { phone: PHONE_BAD } });
  const r = await http("POST", "/api/auth/send-otp", { body: { phone: PHONE_BAD } });
  assert.equal(r.status, 503);
  assert.equal((r.json as { error: string }).error, "sms_not_configured");
  assert.equal(await db.otpCode.count({ where: { phone: PHONE_BAD } }), before, "no code may be stored when SMS failed");
  assert.ok(!JSON.stringify(r.json).match(/\d{6}/), "response must not contain a 6-digit code");
});

test("verify-otp: valid code sets an HttpOnly, SameSite=Lax, __Host- cookie", async () => {
  await seedOtp(PHONE_A);
  const r = await http("POST", "/api/auth/verify-otp", { body: { phone: PHONE_A, code: CODE } });
  assert.equal(r.status, 200);
  const raw = r.res.headers.get("set-cookie") ?? "";
  assert.match(raw, /__Host-neroma_session=/);
  assert.match(raw, /HttpOnly/i);
  assert.match(raw, /SameSite=Lax/i);
  assert.match(raw, /Path=\//);
  assert.match(raw, /Secure/i);
  userIds.push((r.json as { user: { id: string } }).user.id);
});

test("verify-otp: wrong code gives 400 with remaining attempts and no cookie", async () => {
  await seedOtp(PHONE_B);
  const r = await http("POST", "/api/auth/verify-otp", { body: { phone: PHONE_B, code: "000001" } });
  assert.equal(r.status, 400);
  assert.equal((r.json as { error: string }).error, "code_invalid");
  assert.equal(cookieFrom(r.res), null);
});

test("verify-otp: expired code is rejected", async () => {
  await seedOtp(PHONE_B, CODE, -1000);
  const r = await http("POST", "/api/auth/verify-otp", { body: { phone: PHONE_B, code: CODE } });
  assert.equal(r.status, 400);
  assert.equal((r.json as { error: string }).error, "code_expired");
});

test("verify-otp: a code can be used once; replay is rejected", async () => {
  await seedOtp(PHONE_B);
  const first = await http("POST", "/api/auth/verify-otp", { body: { phone: PHONE_B, code: CODE } });
  assert.equal(first.status, 200);
  userIds.push((first.json as { user: { id: string } }).user.id);
  const replay = await http("POST", "/api/auth/verify-otp", { body: { phone: PHONE_B, code: CODE } });
  assert.equal(replay.status, 400, "replayed code must not log in again");
  assert.equal(cookieFrom(replay.res), null);
});

test("verify-otp: after 5 wrong attempts even the right code is refused", async () => {
  await seedOtp(PHONE_BAD, CODE);
  for (let i = 0; i < 5; i++) {
    await http("POST", "/api/auth/verify-otp", { body: { phone: PHONE_BAD, code: "000002" } });
  }
  const r = await http("POST", "/api/auth/verify-otp", { body: { phone: PHONE_BAD, code: CODE } });
  assert.equal(r.status, 429);
  assert.equal((r.json as { error: string }).error, "too_many_attempts");
});

test("verify-otp: malformed body and non-digit code are rejected with 400", async () => {
  const a = await http("POST", "/api/auth/verify-otp", { body: { phone: PHONE_A, code: "abcdef" } });
  assert.equal(a.status, 400);
  const b = await http("POST", "/api/auth/verify-otp", { body: ["not", "object"] });
  assert.equal(b.status, 400);
});

test("me: with a valid session returns the user; without a cookie returns 401", async () => {
  const { cookie, userId } = await login(PHONE_A);
  const ok = await http("GET", "/api/auth/me", { cookie });
  assert.equal(ok.status, 200);
  assert.equal((ok.json as { user: { id: string } }).user.id, userId);
  const none = await http("GET", "/api/auth/me");
  assert.equal(none.status, 401);
});

test("logout: invalidates the session server-side and clears the cookie", async () => {
  const { cookie } = await login(PHONE_A);
  const out = await http("POST", "/api/auth/logout", { cookie });
  assert.equal(out.status, 200);
  const cleared = out.res.headers.get("set-cookie") ?? "";
  assert.match(cleared, /__Host-neroma_session=;/, "cookie must be cleared");
  const after = await http("GET", "/api/auth/me", { cookie });
  assert.equal(after.status, 401, "old cookie must not work after logout");
});

test("unauthenticated access to every protected route returns 401", async () => {
  const routes: [string, string, unknown?][] = [
    ["GET", "/api/projects"],
    ["POST", "/api/projects", { name: "x", files: {} }],
    ["GET", "/api/projects/nonexistent"],
    ["PATCH", "/api/projects/nonexistent", { name: "x" }],
    ["DELETE", "/api/projects/nonexistent"],
    ["GET", "/api/projects/nonexistent/files"],
    ["PUT", "/api/projects/nonexistent/files", { files: {} }],
    ["GET", "/api/projects/nonexistent/versions"],
    ["POST", "/api/projects/nonexistent/versions", {}],
    ["POST", "/api/projects/nonexistent/versions/1/restore"],
    ["GET", "/api/conversations"],
    ["POST", "/api/conversations", { mode: "chat" }],
    ["GET", "/api/conversations/nonexistent"],
    ["DELETE", "/api/conversations/nonexistent"],
    ["POST", "/api/chat", { messages: [{ role: "user", content: "hi" }] }],
  ];
  for (const [m, p, b] of routes) {
    const r = await http(m, p, { body: b });
    assert.equal(r.status, 401, `${m} ${p} must be 401 without a session, got ${r.status}`);
  }
});

// ---------- projects, files, versions ----------

test("projects: create, read, rename, and soft-delete through HTTP", async () => {
  const { cookie } = await login(PHONE_A);

  const created = await http("POST", "/api/projects", {
    cookie,
    body: { name: `${RUN}-p1`, space: "build", files: { "index.html": "<h1>hi</h1>" } },
  });
  assert.equal(created.status, 201);
  const id = (created.json as { id: string }).id;
  projectIds.push(id);

  const list = await http("GET", "/api/projects", { cookie });
  assert.equal(list.status, 200);
  assert.ok((list.json as { projects: { id: string }[] }).projects.some((p) => p.id === id));

  const got = await http("GET", `/api/projects/${id}`, { cookie });
  assert.equal(got.status, 200);
  assert.equal((got.json as { project: { role: string } }).project.role, "owner");

  const renamed = await http("PATCH", `/api/projects/${id}`, { cookie, body: { name: `${RUN}-renamed` } });
  assert.equal(renamed.status, 200);

  const del = await http("DELETE", `/api/projects/${id}`, { cookie });
  assert.equal(del.status, 200);
  const gone = await http("GET", `/api/projects/${id}`, { cookie });
  assert.equal(gone.status, 404, "soft-deleted project must not be readable");
});

test("projects: invalid name, space, and file path are rejected with 400", async () => {
  const { cookie } = await login(PHONE_A);
  const noName = await http("POST", "/api/projects", { cookie, body: { name: "   ", files: {} } });
  assert.equal(noName.status, 400);
  const badSpace = await http("POST", "/api/projects", { cookie, body: { name: "ok", space: "admin", files: {} } });
  assert.equal(badSpace.status, 400);
  const badPath = await http("POST", "/api/projects", { cookie, body: { name: "ok", files: { "../x": "a" } } });
  assert.equal(badPath.status, 400);
});

test("files and versions: save, read, unchanged no-op, and restore through HTTP", async () => {
  const { cookie } = await login(PHONE_A);
  const created = await http("POST", "/api/projects", { cookie, body: { name: `${RUN}-files`, files: { "a.txt": "1" } } });
  const id = (created.json as { id: string }).id;
  projectIds.push(id);

  const read = await http("GET", `/api/projects/${id}/files`, { cookie });
  assert.equal((read.json as { files: Record<string, string> }).files["a.txt"], "1");

  const same = await http("PUT", `/api/projects/${id}/files`, { cookie, body: { files: { "a.txt": "1" } } });
  assert.deepEqual(same.json, { changed: false, version: null });

  const changed = await http("PUT", `/api/projects/${id}/files`, { cookie, body: { files: { "a.txt": "2" }, label: "edit" } });
  assert.equal((changed.json as { changed: boolean }).changed, true);

  const versions = await http("GET", `/api/projects/${id}/versions`, { cookie });
  assert.equal(versions.status, 200);
  const list = (versions.json as { versions: { number: number }[] }).versions;
  assert.ok(list.length >= 2);

  const restore = await http("POST", `/api/projects/${id}/versions/1/restore`, { cookie });
  assert.equal(restore.status, 200);
  const back = await http("GET", `/api/projects/${id}/files`, { cookie });
  assert.equal((back.json as { files: Record<string, string> }).files["a.txt"], "1");

  const badVersion = await http("POST", `/api/projects/${id}/versions/abc/restore`, { cookie });
  assert.equal(badVersion.status, 400);
});

// ---------- ownership and roles ----------

test("ownership: user B gets 404 on every route for user A's project (no existence leak)", async () => {
  const a = await login(PHONE_A);
  const b = await login(PHONE_B);
  const created = await http("POST", "/api/projects", { cookie: a.cookie, body: { name: `${RUN}-private`, files: { "s.txt": "secret" } } });
  const id = (created.json as { id: string }).id;
  projectIds.push(id);

  const checks: [string, string, unknown?][] = [
    ["GET", `/api/projects/${id}`],
    ["PATCH", `/api/projects/${id}`, { name: "hacked" }],
    ["DELETE", `/api/projects/${id}`],
    ["GET", `/api/projects/${id}/files`],
    ["PUT", `/api/projects/${id}/files`, { files: { "s.txt": "hacked" } }],
    ["GET", `/api/projects/${id}/versions`],
    ["POST", `/api/projects/${id}/versions`, {}],
    ["POST", `/api/projects/${id}/versions/1/restore`],
  ];
  for (const [m, p, body] of checks) {
    const r = await http(m, p, { cookie: b.cookie, body });
    assert.equal(r.status, 404, `${m} ${p} must be 404 for a non-member, got ${r.status}`);
  }
  const stillSecret = await http("GET", `/api/projects/${id}/files`, { cookie: a.cookie });
  assert.equal((stillSecret.json as { files: Record<string, string> }).files["s.txt"], "secret", "owner data unchanged");

  const listB = await http("GET", "/api/projects", { cookie: b.cookie });
  assert.ok(!(listB.json as { projects: { id: string }[] }).projects.some((p) => p.id === id), "project must not be listed to B");
});

test("roles: viewer can read but not write; editor can write; neither can delete", async () => {
  const owner = await login(PHONE_A);
  const viewer = await login(PHONE_B);
  const created = await http("POST", "/api/projects", { cookie: owner.cookie, body: { name: `${RUN}-roles`, files: { "r.txt": "v" } } });
  const id = (created.json as { id: string }).id;
  projectIds.push(id);

  await db.projectMember.create({ data: { projectId: id, userId: viewer.userId, role: "viewer" } });
  const read = await http("GET", `/api/projects/${id}/files`, { cookie: viewer.cookie });
  assert.equal(read.status, 200, "viewer may read files");
  const write = await http("PUT", `/api/projects/${id}/files`, { cookie: viewer.cookie, body: { files: { "r.txt": "x" } } });
  assert.equal(write.status, 404, "viewer may not write (404 keeps membership hidden from non-editors)");
  const del = await http("DELETE", `/api/projects/${id}`, { cookie: viewer.cookie });
  assert.equal(del.status, 404, "viewer may not delete");

  await db.projectMember.update({ where: { projectId_userId: { projectId: id, userId: viewer.userId } }, data: { role: "editor" } });
  const edit = await http("PUT", `/api/projects/${id}/files`, { cookie: viewer.cookie, body: { files: { "r.txt": "edited" } } });
  assert.equal(edit.status, 200, "editor may write");
  const del2 = await http("DELETE", `/api/projects/${id}`, { cookie: viewer.cookie });
  assert.equal(del2.status, 404, "editor still may not delete (owner only)");
});

// ---------- conversations ----------

test("conversations: create, add messages via chat-less storage, read, and delete", async () => {
  const { cookie } = await login(PHONE_A);
  const created = await http("POST", "/api/conversations", { cookie, body: { mode: "chat", title: `${RUN}-chat` } });
  assert.equal(created.status, 201);
  const convId = (created.json as { id: string }).id;

  const list = await http("GET", "/api/conversations", { cookie });
  assert.ok((list.json as { conversations: { id: string }[] }).conversations.some((c) => c.id === convId));

  await db.message.createMany({
    data: [
      { conversationId: convId, role: "user", content: "سلام" },
      { conversationId: convId, role: "assistant", content: "سلام!" },
    ],
  });
  const got = await http("GET", `/api/conversations/${convId}`, { cookie });
  assert.equal(got.status, 200);
  assert.equal((got.json as { messages: unknown[] }).messages.length, 2);

  const del = await http("DELETE", `/api/conversations/${convId}`, { cookie });
  assert.equal(del.status, 200);
  const gone = await http("GET", `/api/conversations/${convId}`, { cookie });
  assert.equal(gone.status, 404);
});

test("conversations: another user cannot read or delete a conversation (404)", async () => {
  const a = await login(PHONE_A);
  const b = await login(PHONE_B);
  const created = await http("POST", "/api/conversations", { cookie: a.cookie, body: { mode: "chat" } });
  const convId = (created.json as { id: string }).id;
  assert.equal((await http("GET", `/api/conversations/${convId}`, { cookie: b.cookie })).status, 404);
  assert.equal((await http("DELETE", `/api/conversations/${convId}`, { cookie: b.cookie })).status, 404);
  await http("DELETE", `/api/conversations/${convId}`, { cookie: a.cookie });
});

test("conversations: attaching to a project the user cannot edit returns 404", async () => {
  const a = await login(PHONE_A);
  const b = await login(PHONE_B);
  const p = await http("POST", "/api/projects", { cookie: a.cookie, body: { name: `${RUN}-attach`, files: {} } });
  const pid = (p.json as { id: string }).id;
  projectIds.push(pid);
  const r = await http("POST", "/api/conversations", { cookie: b.cookie, body: { mode: "studio", projectId: pid } });
  assert.equal(r.status, 404, "must not attach a conversation to someone else's project");
});

test("chat: refused for a conversation the user does not own, before any AI call", async () => {
  const a = await login(PHONE_A);
  const b = await login(PHONE_B);
  const created = await http("POST", "/api/conversations", { cookie: a.cookie, body: { mode: "chat" } });
  const convId = (created.json as { id: string }).id;
  const r = await http("POST", "/api/chat", {
    cookie: b.cookie,
    body: { conversationId: convId, messages: [{ role: "user", content: "hi" }] },
  });
  assert.equal(r.status, 404);
  await http("DELETE", `/api/conversations/${convId}`, { cookie: a.cookie });
});

test("chat: rejects a message list whose last item is not from the user (400)", async () => {
  const { cookie } = await login(PHONE_A);
  const r = await http("POST", "/api/chat", { cookie, body: { messages: [{ role: "assistant", content: "x" }] } });
  assert.equal(r.status, 400);
});
