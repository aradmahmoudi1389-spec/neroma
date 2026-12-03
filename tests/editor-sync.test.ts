import { test } from "node:test";
import assert from "node:assert/strict";
import { DocumentSync, sameFiles, type RequestFn } from "../src/lib/document-sync.ts";

// Mocked transport: no network, no database. Each call is recorded and answered by a script.

type Call = { path: string; method: string; body: unknown };
type Reply = { ok: boolean; status: number; code?: string; message?: string; data?: unknown; retryAfterSec?: number };

function fake(handler: (c: Call, n: number) => Reply | Promise<Reply>) {
  const calls: Call[] = [];
  const request = (async (path: string, init?: { method?: string; body?: unknown }) => {
    const call: Call = { path, method: init?.method ?? "GET", body: init?.body };
    calls.push(call);
    const reply = await handler(call, calls.length);
    if (reply.ok) return { ok: true, status: reply.status, data: reply.data };
    return {
      ok: false,
      status: reply.status,
      code: reply.code ?? `http_${reply.status}`,
      message: reply.message ?? "خطا",
      retryAfterSec: reply.retryAfterSec,
      data: reply.data,
    };
  }) as RequestFn;
  return { request, calls };
}

const ok = (data: unknown): Reply => ({ ok: true, status: 200, data });
const fail = (status: number, message = "خطا", data?: unknown): Reply => ({ ok: false, status, message, data });
const wait = (ms: number) => new Promise((r) => setTimeout(r, ms));
const puts = (calls: Call[]) => calls.filter((c) => c.method === "PUT");

const PROJECT = { id: "p1", name: "پروژه", space: "build", role: "editor", updatedAt: "2026-01-01T00:00:00.000Z" };
const R1 = "2026-01-01T00:00:00.000Z";
const R2 = "2026-01-01T00:00:01.000Z";
const R3 = "2026-01-01T00:00:02.000Z";
const R9 = "2026-01-01T00:00:09.000Z";

function sync(request: RequestFn, retryDelaysMs = [1, 1, 1]) {
  return new DocumentSync("p1", { request, debounceMs: 1, retryDelaysMs });
}

test("sameFiles compares key sets and contents exactly", () => {
  assert.equal(sameFiles({ a: "1" }, { a: "1" }), true);
  assert.equal(sameFiles({ a: "1" }, { a: "2" }), false);
  assert.equal(sameFiles({ a: "1" }, { a: "1", b: "" }), false);
  assert.equal(sameFiles({ a: "" }, { b: "" }), false);
});

test("load: reads project, files and revision; status becomes idle", async () => {
  const { request } = fake(() => ok({ project: PROJECT, files: { "a.txt": "1" }, revision: R1 }));
  const s = sync(request);
  await s.load();
  const st = s.getState();
  assert.equal(st.status, "idle");
  assert.deepEqual(st.files, { "a.txt": "1" });
  assert.equal(st.revision, R1);
  assert.equal(st.unsaved, false);
});

test("load: 404 means missing, any other failure means load_error", async () => {
  const missing = sync(fake(() => fail(404, "پروژه پیدا نشد.")).request);
  await missing.load();
  assert.equal(missing.getState().status, "missing");

  const broken = sync(fake(() => fail(500, "خطای سرور")).request);
  await broken.load();
  assert.equal(broken.getState().status, "load_error");
});

test("save: one PUT carries the loaded revision; status is saved only after the server confirms", async () => {
  const { request, calls } = fake((c) => {
    if (c.method === "GET") return ok({ project: PROJECT, files: { "a.txt": "1" }, revision: R1 });
    return ok({ changed: true, version: null, revision: R2 });
  });
  const s = sync(request);
  await s.load();
  s.edit({ "a.txt": "2" });
  await wait(30);
  assert.equal(puts(calls).length, 1);
  assert.equal((puts(calls)[0].body as { expectedRevision: string }).expectedRevision, R1);
  assert.equal(s.getState().status, "saved");
  assert.equal(s.getState().revision, R2);
  assert.equal(s.getState().unsaved, false);
});

test("never reports saved before the server answers", async () => {
  let release!: () => void;
  const gate = new Promise<void>((r) => (release = r));
  const { request } = fake(async (c) => {
    if (c.method === "GET") return ok({ project: PROJECT, files: {}, revision: R1 });
    await gate;
    return ok({ changed: true, version: null, revision: R2 });
  });
  const s = sync(request);
  await s.load();
  s.edit({ "a.txt": "x" });
  await wait(20);
  assert.equal(s.getState().status, "saving");
  assert.equal(s.getState().unsaved, true);
  release();
  await wait(10);
  assert.equal(s.getState().status, "saved");
});

test("debounce: several quick edits produce one PUT with the latest content", async () => {
  const { request, calls } = fake((c) =>
    c.method === "GET" ? ok({ project: PROJECT, files: {}, revision: R1 }) : ok({ changed: true, version: null, revision: R2 }),
  );
  const s = new DocumentSync("p1", { request, debounceMs: 25, retryDelaysMs: [] });
  await s.load();
  s.edit({ a: "1" });
  s.edit({ a: "12" });
  s.edit({ a: "123" });
  await wait(80);
  assert.equal(puts(calls).length, 1);
  assert.deepEqual((puts(calls)[0].body as { files: unknown }).files, { a: "123" });
});

test("edits made while a save is in flight are saved next, with the newer revision", async () => {
  let release!: () => void;
  const gate = new Promise<void>((r) => (release = r));
  const { request, calls } = fake(async (c, n) => {
    if (c.method === "GET") return ok({ project: PROJECT, files: {}, revision: R1 });
    if (n === 2) {
      await gate;
      return ok({ changed: true, version: null, revision: R2 });
    }
    return ok({ changed: true, version: null, revision: R3 });
  });
  const s = sync(request);
  await s.load();
  s.edit({ a: "first" });
  await wait(10);
  s.edit({ a: "second" });
  release();
  await wait(40);
  const sent = puts(calls);
  assert.equal(sent.length, 2);
  assert.equal((sent[1].body as { expectedRevision: string }).expectedRevision, R2);
  assert.deepEqual((sent[1].body as { files: unknown }).files, { a: "second" });
  assert.equal(s.getState().revision, R3);
  assert.equal(s.getState().status, "saved");
});

test("two saveNow calls while one is in flight send only one PUT", async () => {
  let release!: () => void;
  const gate = new Promise<void>((r) => (release = r));
  const { request, calls } = fake(async (c) => {
    if (c.method === "GET") return ok({ project: PROJECT, files: {}, revision: R1 });
    await gate;
    return ok({ changed: true, version: null, revision: R2 });
  });
  const s = new DocumentSync("p1", { request, debounceMs: 10_000, retryDelaysMs: [] });
  await s.load();
  s.edit({ a: "x" });
  const first = s.saveNow();
  const second = s.saveNow();
  await wait(5);
  assert.equal(puts(calls).length, 1);
  release();
  await Promise.all([first, second]);
  assert.equal(puts(calls).length, 1);
});

test("conflict: server changed since load -> conflict, local edits kept, nothing overwritten silently", async () => {
  const { request, calls } = fake((c) => {
    if (c.method === "GET") {
      if (c.path.endsWith("/files")) return ok({ files: { "a.txt": "server" }, revision: R9 });
      return ok({ project: PROJECT, files: { "a.txt": "1" }, revision: R1 });
    }
    return fail(409, "تغییر همزمان", { error: "conflict", revision: R9 });
  });
  const s = sync(request);
  await s.load();
  s.edit({ "a.txt": "mine" });
  await wait(30);
  const st = s.getState();
  assert.equal(st.status, "conflict");
  assert.equal(st.conflictRevision, R9);
  assert.deepEqual(st.files, { "a.txt": "mine" }, "local edit is still there");
  // Further edits during a conflict are kept but not sent.
  s.edit({ "a.txt": "mine again" });
  await wait(30);
  assert.equal(puts(calls).length, 1, "no automatic re-send while in conflict");
});

test("conflict: overwrite sends the local files against the server's current revision", async () => {
  let putN = 0;
  const { request, calls } = fake((c) => {
    if (c.method === "GET") {
      if (c.path.endsWith("/files")) return ok({ files: { "a.txt": "server" }, revision: R9 });
      return ok({ project: PROJECT, files: { "a.txt": "1" }, revision: R1 });
    }
    putN += 1;
    if (putN === 1) return fail(409, "تغییر همزمان", { error: "conflict", revision: R9 });
    return ok({ changed: true, version: null, revision: R3 });
  });
  const s = sync(request);
  await s.load();
  s.edit({ "a.txt": "mine" });
  await wait(30);
  assert.equal(s.getState().status, "conflict");
  s.overwrite();
  await wait(30);
  const sent = puts(calls);
  assert.equal(sent.length, 2);
  assert.equal((sent[1].body as { expectedRevision: string }).expectedRevision, R9);
  assert.equal(s.getState().status, "saved");
  assert.equal(s.getState().revision, R3);
});

test("conflict: reload discards local edits and takes the server's files", async () => {
  const { request } = fake((c) => {
    if (c.method === "GET") {
      if (c.path.endsWith("/files")) return ok({ files: { "a.txt": "server" }, revision: R9 });
      return ok({ project: PROJECT, files: { "a.txt": "1" }, revision: R1 });
    }
    return fail(409, "تغییر همزمان", { error: "conflict", revision: R9 });
  });
  const s = sync(request);
  await s.load();
  s.edit({ "a.txt": "mine" });
  await wait(30);
  await s.reload();
  const st = s.getState();
  assert.equal(st.status, "idle");
  assert.deepEqual(st.files, { "a.txt": "server" });
  assert.equal(st.revision, R9);
  assert.equal(st.unsaved, false);
});

test("409 after a lost response: if the server already holds our files, it is saved, not a conflict", async () => {
  const { request } = fake((c) => {
    if (c.method === "GET") {
      if (c.path.endsWith("/files")) return ok({ files: { "a.txt": "mine" }, revision: R2 });
      return ok({ project: PROJECT, files: { "a.txt": "1" }, revision: R1 });
    }
    return fail(409, "تغییر همزمان", { error: "conflict", revision: R2 });
  });
  const s = sync(request);
  await s.load();
  s.edit({ "a.txt": "mine" });
  await wait(30);
  const st = s.getState();
  assert.equal(st.status, "saved");
  assert.equal(st.revision, R2);
  assert.equal(st.unsaved, false);
});

test("network failure: retried with backoff and saved when the retry succeeds (same revision, so retry is safe)", async () => {
  const { request, calls } = fake((c, n) => {
    if (c.method === "GET") return ok({ project: PROJECT, files: {}, revision: R1 });
    if (n === 2) return fail(0, "اتصال");
    return ok({ changed: true, version: null, revision: R2 });
  });
  const s = sync(request, [1]);
  await s.load();
  s.edit({ a: "1" });
  await wait(40);
  const sent = puts(calls);
  assert.equal(sent.length, 2);
  assert.equal((sent[0].body as { expectedRevision: string }).expectedRevision, R1);
  assert.equal((sent[1].body as { expectedRevision: string }).expectedRevision, R1);
  assert.equal(s.getState().status, "saved");
});

test("retries run out -> offline; retry() resumes the save", async () => {
  const { request, calls } = fake((c, n) => {
    if (c.method === "GET") return ok({ project: PROJECT, files: {}, revision: R1 });
    // Call 1 is the GET; calls 2-4 are the first save and its two retries, all failing.
    if (n <= 4) return fail(0, "اتصال");
    return ok({ changed: true, version: null, revision: R2 });
  });
  const s = sync(request, [1, 1]);
  await s.load();
  s.edit({ a: "1" });
  await wait(60);
  assert.equal(s.getState().status, "offline");
  assert.equal(s.getState().unsaved, true, "nothing is marked saved");
  s.retry();
  await wait(30);
  assert.equal(s.getState().status, "saved");
  assert.equal(puts(calls).length, 4);
});

test("server 5xx is retried; 403 is not retried and reports error once", async () => {
  const flaky = fake((c, n) => {
    if (c.method === "GET") return ok({ project: PROJECT, files: {}, revision: R1 });
    if (n === 2) return fail(503, "کمی بعد");
    return ok({ changed: true, version: null, revision: R2 });
  });
  const a = sync(flaky.request, [1]);
  await a.load();
  a.edit({ a: "1" });
  await wait(40);
  assert.equal(a.getState().status, "saved");
  assert.equal(puts(flaky.calls).length, 2);

  const denied = fake((c) => (c.method === "GET" ? ok({ project: PROJECT, files: {}, revision: R1 }) : fail(403, "این کار مجاز نیست")));
  const b = sync(denied.request, [1, 1]);
  await b.load();
  b.edit({ a: "1" });
  await wait(40);
  assert.equal(b.getState().status, "error");
  assert.equal(puts(denied.calls).length, 1, "a permission error is not retried");
});

test("a late response from an earlier load never overwrites edits made after a newer load", async () => {
  // React development mode runs the mount effect twice, so two loads can be in flight. The first answer arrives last.
  let getN = 0;
  let releaseFirst!: () => void;
  const firstGate = new Promise<void>((r) => (releaseFirst = r));
  const { request, calls } = fake(async (c) => {
    if (c.method === "GET") {
      getN += 1;
      if (getN === 1) {
        await firstGate;
        return ok({ project: PROJECT, files: { "a.txt": "old" }, revision: R1 });
      }
      return ok({ project: PROJECT, files: { "a.txt": "new" }, revision: R2 });
    }
    return ok({ changed: true, version: null, revision: R3 });
  });
  const s = sync(request, [1]);
  void s.load();
  await s.load();
  s.edit({ "a.txt": "my edit" });
  releaseFirst();
  await wait(60);
  const st = s.getState();
  assert.deepEqual(st.files, { "a.txt": "my edit" }, "the stale load must not replace the edit");
  assert.equal(st.unsaved, false, "the edit was saved, so nothing is pending");
  assert.equal(puts(calls).length, 1, "the edit is saved");
  assert.equal(st.status, "saved");
});

test("dispose stops all further requests", async () => {
  const { request, calls } = fake((c) => (c.method === "GET" ? ok({ project: PROJECT, files: {}, revision: R1 }) : ok({ changed: true, version: null, revision: R2 })));
  const s = sync(request);
  await s.load();
  s.edit({ a: "1" });
  s.dispose();
  await wait(30);
  assert.equal(puts(calls).length, 0);
});
