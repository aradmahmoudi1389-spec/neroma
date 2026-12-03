import { test, before, after } from "node:test";
import assert from "node:assert/strict";
import { randomBytes } from "node:crypto";

// Integration test against the real database (DATABASE_URL). Creates two throwaway users and their
// projects under a unique tag, and deletes everything it created in `after`. Nothing existing is read or changed.

process.env.OTP_SECRET ??= randomBytes(24).toString("base64url");

const RUN = `rev-${Date.now().toString(36)}-${randomBytes(3).toString("hex")}`;
const phoneFor = () => "09" + String(Math.floor(Math.random() * 1e9)).padStart(9, "0");

type Db = typeof import("../../src/lib/db.ts").db;
let db: Db;
let store: typeof import("../../src/lib/project-store.ts");

const userIds: string[] = [];
const projectIds: string[] = [];

before(async () => {
  db = (await import("../../src/lib/db.ts")).db;
  store = await import("../../src/lib/project-store.ts");
  await db.$queryRaw`SELECT 1`;
});

after(async () => {
  if (projectIds.length) await db.project.deleteMany({ where: { id: { in: projectIds } } }).catch(() => undefined);
  if (userIds.length) await db.user.deleteMany({ where: { id: { in: userIds } } }).catch(() => undefined);
  await db.$disconnect();
});

async function makeProject(files: Record<string, string>) {
  const user = await db.user.create({ data: { phone: phoneFor() }, select: { id: true } });
  userIds.push(user.id);
  const p = await store.createProject({ ownerId: user.id, name: `${RUN}-${userIds.length}`, space: "build", files });
  projectIds.push(p.id);
  return { userId: user.id, projectId: p.id };
}

const versionCount = (projectId: string) => db.projectVersion.count({ where: { projectId } });

test("revision: GET-style read returns the revision that the next save must send", async () => {
  const { projectId, userId } = await makeProject({ "a.txt": "1" });
  const read = await store.readFilesWithRevision(projectId);
  assert.equal(typeof read.revision, "string");
  const saved = await store.saveFiles(projectId, userId, { "a.txt": "2" }, undefined, read.revision!);
  assert.ok(typeof saved === "object" && "changed" in saved && saved.changed, "a save with the current revision must succeed");
  assert.notEqual(saved && "revision" in saved ? saved.revision : null, read.revision, "a changed save moves the revision");
});

test("revision: a stale revision is refused with a conflict and writes nothing", async () => {
  const { projectId, userId } = await makeProject({ "a.txt": "1" });
  const stale = (await store.readFilesWithRevision(projectId)).revision!;
  // Another save (for example from a second tab) moves the revision on.
  await store.saveFiles(projectId, userId, { "a.txt": "from other tab" });

  const r = await store.saveFiles(projectId, userId, { "a.txt": "mine" }, undefined, stale);
  assert.ok(typeof r === "object" && "conflict" in r && r.conflict === true, "stale save must be a conflict");
  const files = await store.readFiles(projectId);
  assert.equal(files["a.txt"], "from other tab", "the refused save must not write anything");
});

test("revision: two saves sent with the same revision in parallel -> exactly one lands", async () => {
  const { projectId, userId } = await makeProject({ "a.txt": "1" });
  const rev = (await store.readFilesWithRevision(projectId)).revision!;
  const [x, y] = await Promise.all([
    store.saveFiles(projectId, userId, { "a.txt": "A" }, undefined, rev),
    store.saveFiles(projectId, userId, { "a.txt": "B" }, undefined, rev),
  ]);
  const results = [x, y];
  const conflicts = results.filter((r) => typeof r === "object" && "conflict" in r);
  const saves = results.filter((r) => typeof r === "object" && "changed" in r && r.changed);
  assert.equal(saves.length, 1, "exactly one save must be applied");
  assert.equal(conflicts.length, 1, "the other must be a conflict, not a silent overwrite");
  const files = await store.readFiles(projectId);
  assert.ok(["A", "B"].includes(files["a.txt"]), "the stored content is one of the two saves, never a mix");
});

test("snapshots: a labelled save always writes a version; unlabelled saves within 10 minutes do not", async () => {
  const { projectId, userId } = await makeProject({ "a.txt": "1" });
  const labelled = await store.saveFiles(projectId, userId, { "a.txt": "2" }, "manual save");
  assert.ok(typeof labelled === "object" && labelled.version !== null, "labelled save writes a version");
  const before = await versionCount(projectId);

  for (let i = 3; i <= 6; i += 1) {
    const r = await store.saveFiles(projectId, userId, { "a.txt": String(i) });
    assert.ok(typeof r === "object" && r.changed, "autosave still writes the live files");
    assert.equal(typeof r === "object" && r.version, null, "autosave within the interval writes no version");
  }
  assert.equal(await versionCount(projectId), before, "no extra versions from autosaves");
  assert.equal((await store.readFiles(projectId))["a.txt"], "6", "live files hold the latest autosave");
});

test("snapshots: an autosave after the interval writes a version", async () => {
  const { projectId, userId } = await makeProject({ "a.txt": "1" });
  await store.saveFiles(projectId, userId, { "a.txt": "2" }, "start");
  // Age the last version beyond the interval (test-only backdating of our own rows).
  const last = await db.projectVersion.findFirst({ where: { projectId }, orderBy: { number: "desc" }, select: { id: true } });
  await db.projectVersion.update({
    where: { id: last!.id },
    data: { createdAt: new Date(Date.now() - store.AUTO_SNAPSHOT_INTERVAL_MS - 60_000) },
  });
  const r = await store.saveFiles(projectId, userId, { "a.txt": "3" });
  assert.ok(typeof r === "object" && r.version !== null, "autosave after the interval writes a version");
});

test("ownership: a non-member cannot save even with a valid revision", async () => {
  const owner = await makeProject({ "a.txt": "1" });
  const intruder = await db.user.create({ data: { phone: phoneFor() }, select: { id: true } });
  userIds.push(intruder.id);
  const rev = (await store.readFilesWithRevision(owner.projectId)).revision!;
  const r = await store.saveFiles(owner.projectId, intruder.id, { "a.txt": "x" }, undefined, rev);
  assert.deepEqual(r, { ok: false, denied: 404 });
  assert.equal((await store.readFiles(owner.projectId))["a.txt"], "1");
});
