import { db } from "@/lib/db";
import { Prisma } from "@prisma/client";
import { MAX_VERSIONS, validateFiles } from "@/lib/validation";
import { projectAccess } from "@/lib/auth/guard";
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
 * When `localId` is given and already imported for this owner, the existing project is returned,
 * which makes re-running a localStorage import safe.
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
      data: {
        ownerId: input.ownerId,
        name: input.name,
        space: input.space,
        localId: input.localId ?? null,
      },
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

export async function updateProject(
  projectId: string,
  userId: string,
  patch: { name?: string; space?: "general" | "build" | "crm" },
): Promise<boolean> {
  const access = await projectAccess(projectId, userId, "owner");
  if (!access) return false;
  await db.project.update({ where: { id: projectId }, data: patch });
  return true;
}

export async function softDeleteProject(projectId: string, userId: string): Promise<boolean> {
  const access = await projectAccess(projectId, userId, "owner");
  if (!access) return false;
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

export type SaveResult = { changed: boolean; version: number | null };

/**
 * Replaces the project's files with `next`. Files missing from `next` are deleted.
 * A new version is written only when the content actually changed. Old versions beyond
 * MAX_VERSIONS are pruned in the same transaction.
 */
export async function saveFiles(
  projectId: string,
  userId: string,
  next: FileMap,
  label?: string,
): Promise<SaveResult | "forbidden" | "invalid"> {
  const access = await projectAccess(projectId, userId, "editor");
  if (!access) return "forbidden";
  if (validateFiles(next).length > 0) return "invalid";

  return db.$transaction(
    async (tx) => {
      const current = await tx.projectFile.findMany({ where: { projectId }, select: { path: true, content: true } });
      const currentMap = Object.fromEntries(current.map((c) => [c.path, c.content]));
      const same =
        Object.keys(currentMap).length === Object.keys(next).length &&
        Object.entries(next).every(([p, c]) => currentMap[p] === c);
      if (same) return { changed: false, version: null };

      const removed = Object.keys(currentMap).filter((p) => !(p in next));
      if (removed.length) await tx.projectFile.deleteMany({ where: { projectId, path: { in: removed } } });

      for (const [path, content] of Object.entries(next)) {
        if (currentMap[path] === content) continue;
        await tx.projectFile.upsert({
          where: { projectId_path: { projectId, path } },
          update: { content, sizeBytes: Buffer.byteLength(content, "utf8") },
          create: { projectId, path, content, sizeBytes: Buffer.byteLength(content, "utf8") },
        });
      }

      const last = await tx.projectVersion.findFirst({
        where: { projectId },
        orderBy: { number: "desc" },
        select: { number: true },
      });
      const number = (last?.number ?? 0) + 1;
      await tx.projectVersion.create({
        data: { projectId, number, createdById: userId, label: label?.slice(0, 120) ?? null, snapshot: next },
      });
      await tx.projectVersion.deleteMany({ where: { projectId, number: { lte: number - MAX_VERSIONS } } });
      await tx.project.update({ where: { id: projectId }, data: { updatedAt: new Date() } });
      return { changed: true, version: number };
    },
    { isolationLevel: Prisma.TransactionIsolationLevel.Serializable },
  );
}

export async function listVersions(projectId: string, userId: string) {
  const access = await projectAccess(projectId, userId, "viewer");
  if (!access) return null;
  return db.projectVersion.findMany({
    where: { projectId },
    orderBy: { number: "desc" },
    select: { number: true, label: true, createdAt: true, createdById: true },
    take: MAX_VERSIONS,
  });
}

export async function restoreVersion(
  projectId: string,
  userId: string,
  number: number,
): Promise<SaveResult | "forbidden" | "not_found" | "invalid"> {
  const access = await projectAccess(projectId, userId, "editor");
  if (!access) return "forbidden";
  const v = await db.projectVersion.findUnique({
    where: { projectId_number: { projectId, number } },
    select: { snapshot: true },
  });
  if (!v) return "not_found";
  const snap = v.snapshot as unknown;
  if (!snap || typeof snap !== "object" || Array.isArray(snap)) return "invalid";
  return saveFiles(projectId, userId, snap as FileMap, `بازگردانی نسخه ${number}`);
}
