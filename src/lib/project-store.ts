import { db } from "@/lib/db";
import { MAX_VERSIONS, validateFiles } from "@/lib/validation";
import { checkAccess, type Denied } from "@/lib/auth/guard";
import type { Role } from "@/lib/auth/access";

export type FileMap = Record<string, string>;

export type ProjectSummary = {
  id: string;
  name: string;
  space: string;
  updatedAt: Date;
  role: Role;
};

export async function listProjects(userId: string): Promise<ProjectSummary[]> {
  const rows = await db.project.findMany({
    where: {
      deletedAt: null,
      OR: [{ ownerId: userId }, { members: { some: { userId } } }],
    },
    orderBy: { updatedAt: "desc" },
    select: {
      id: true,
      name: true,
      space: true,
      updatedAt: true,
      ownerId: true,
      members: { where: { userId }, select: { role: true } },
    },
    take: 200,
  });
  return rows.map((r) => ({
    id: r.id,
    name: r.name,
    space: r.space,
    updatedAt: r.updatedAt,
    role: r.ownerId === userId ? "owner" : ((r.members[0]?.role as Role) ?? "viewer"),
  }));
}

/**
 * Creates a project with its first files and version 1 in one transaction.
 * When `localId` is given and already imported for this owner, the existing project is returned.
 */
export async function createProject(input: {
  ownerId: string;
  name: string;
  space: "general" | "build" | "crm";
  files: FileMap;
  localId?: string;
}): Promise<{ id: string; created: boolean }> {
  if (input.localId) {
    const existing = await db.project.findUnique({
      where: { ownerId_localId: { ownerId: input.ownerId, localId: input.localId } },
      select: { id: true },
    });
    if (existing) return { id: existing.id, created: false };
  }

  const project = await db.$transaction(async (tx) => {
    const p = await tx.project.create({
      data: { ownerId: input.ownerId, name: input.name, space: input.space, localId: input.localId ?? null },
      select: { id: true },
    });
    await tx.projectFile.createMany({
      data: Object.entries(input.files).map(([path, content]) => ({
        projectId: p.id,
        path,
        content,
        sizeBytes: Buffer.byteLength(content, "utf8"),
      })),
    });
    await tx.projectVersion.create({
      data: { projectId: p.id, number: 1, createdById: input.ownerId, label: "ساخت اولیه", snapshot: input.files },
    });
    return p;
  });
  return { id: project.id, created: true };
}

/** Owner only. */
export async function updateProject(
  projectId: string,
  userId: string,
  patch: { name?: string; space?: "general" | "build" | "crm" },
): Promise<true | Denied> {
  const access = await checkAccess(projectId, userId, "owner");
  if (!access.ok) return access;
  await db.project.update({ where: { id: projectId }, data: patch });
  return true;
}

/** Owner only. */
export async function softDeleteProject(projectId: string, userId: string): Promise<true | Denied> {
  const access = await checkAccess(projectId, userId, "owner");
  if (!access.ok) return access;
  await db.project.update({ where: { id: projectId }, data: { deletedAt: new Date() } });
  return true;
}

export async function readFiles(projectId: string): Promise<FileMap> {
  const rows = await db.projectFile.findMany({
    where: { projectId },
    select: { path: true, content: true },
    orderBy: { path: "asc" },
  });
  return Object.fromEntries(rows.map((r) => [r.path, r.content]));
}

/** Files plus the revision token the client must send back with its next save. */
export async function readFilesWithRevision(projectId: string): Promise<{ files: FileMap; revision: string | null }> {
  const [files, project] = await Promise.all([
    readFiles(projectId),
    db.project.findUnique({ where: { id: projectId }, select: { updatedAt: true } }),
  ]);
  return { files, revision: project ? revisionOf(project.updatedAt) : null };
}

export type SaveResult = { changed: boolean; version: number | null; revision: string };
/** Returned when `expectedRevision` no longer matches: another save happened after the client last read. */
export type SaveConflict = { conflict: true; revision: string };

/**
 * Autosaves write a version snapshot at most this often. Labelled saves (manual save, restore) always
 * write one. Between snapshots only the live files change, so an autosave does not copy the whole project.
 */
export const AUTO_SNAPSHOT_INTERVAL_MS = 10 * 60 * 1000;

/**
 * Revision token: the project's `updatedAt`, ISO string. Every changed save moves it forward, so a client
 * that sends its last-read revision can detect a concurrent edit without a schema change.
 */
export function revisionOf(updatedAt: Date): string {
  return updatedAt.toISOString();
}

/**
 * Replaces the project's files with `next` (editor or owner). Files missing from `next` are deleted.
 * When `expectedRevision` is given and the project has changed since, the save is refused with a conflict
 * and nothing is written. Unchanged content writes nothing. Older versions beyond MAX_VERSIONS are pruned.
 */
export async function saveFiles(
  projectId: string,
  userId: string,
  next: FileMap,
  label?: string,
  expectedRevision?: string,
): Promise<SaveResult | SaveConflict | Denied | "invalid"> {
  const access = await checkAccess(projectId, userId, "editor");
  if (!access.ok) return access;
  if (validateFiles(next).length > 0) return "invalid";

  return db.$transaction(
    async (tx) => {
      // A slow statement inside the save cannot hold locks beyond this bound.
      await tx.$executeRaw`SET LOCAL statement_timeout = '10s'`;
      // Row lock on this project: saves to one project run one at a time. A save that waited reads the revision
      // the earlier save wrote and is refused as a conflict. Other projects are not affected. Serializable
      // isolation was tried first: its false conflicts on unrelated rows surfaced as save errors under load.
      const locked = await tx.$queryRaw<{ updatedAt: Date }[]>`SELECT "updatedAt" FROM "Project" WHERE "id" = ${projectId} AND "deletedAt" IS NULL FOR UPDATE`;
      const project = locked[0] ? { updatedAt: locked[0].updatedAt } : null;
      if (!project) return { ok: false as const, denied: 404 as const };
      const revision = revisionOf(project.updatedAt);
      if (expectedRevision !== undefined && Date.parse(expectedRevision) !== project.updatedAt.getTime()) {
        return { conflict: true as const, revision };
      }

      const current = await tx.projectFile.findMany({ where: { projectId }, select: { path: true, content: true } });
      const currentMap = Object.fromEntries(current.map((c) => [c.path, c.content]));
      const same =
        Object.keys(currentMap).length === Object.keys(next).length &&
        Object.entries(next).every(([p, c]) => currentMap[p] === c);
      if (same) return { changed: false, version: null, revision };

      const removed = Object.keys(currentMap).filter((p) => !(p in next));
      if (removed.length) await tx.projectFile.deleteMany({ where: { projectId, path: { in: removed } } });

      for (const [path, content] of Object.entries(next)) {
        if (currentMap[path] === content) continue;
        const size = Buffer.byteLength(content, "utf8");
        await tx.projectFile.upsert({
          where: { projectId_path: { projectId, path } },
          update: { content, sizeBytes: size },
          create: { projectId, path, content, sizeBytes: size },
        });
      }

      const last = await tx.projectVersion.findFirst({
        where: { projectId },
        orderBy: { number: "desc" },
        select: { number: true, createdAt: true },
      });
      const snapshotDue =
        !last || label !== undefined || Date.now() - last.createdAt.getTime() >= AUTO_SNAPSHOT_INTERVAL_MS;
      let version: number | null = null;
      if (snapshotDue) {
        const number = (last?.number ?? 0) + 1;
        await tx.projectVersion.create({
          data: { projectId, number, createdById: userId, label: label?.slice(0, 120) ?? null, snapshot: next },
        });
        await tx.projectVersion.deleteMany({ where: { projectId, number: { lte: number - MAX_VERSIONS } } });
        version = number;
      }
      const updated = await tx.project.update({
        where: { id: projectId },
        data: { updatedAt: new Date() },
        select: { updatedAt: true },
      });
      return { changed: true, version, revision: revisionOf(updated.updatedAt) };
    },
    { maxWait: 5_000, timeout: 15_000 },
  );
}


/** Any member with viewer access. */
export async function listVersions(projectId: string, userId: string) {
  const access = await checkAccess(projectId, userId, "viewer");
  if (!access.ok) return access;
  return db.projectVersion.findMany({
    where: { projectId },
    orderBy: { number: "desc" },
    select: { number: true, label: true, createdAt: true, createdById: true },
    take: MAX_VERSIONS,
  });
}

/** Editor or owner. */
export async function restoreVersion(
  projectId: string,
  userId: string,
  number: number,
): Promise<SaveResult | SaveConflict | Denied | "not_found" | "invalid"> {
  const access = await checkAccess(projectId, userId, "editor");
  if (!access.ok) return access;
  const v = await db.projectVersion.findUnique({
    where: { projectId_number: { projectId, number } },
    select: { snapshot: true },
  });
  if (!v) return "not_found";
  const snap = v.snapshot as unknown;
  if (!snap || typeof snap !== "object" || Array.isArray(snap)) return "invalid";
  return saveFiles(projectId, userId, snap as FileMap, `بازگردانی نسخه ${number}`);
}
