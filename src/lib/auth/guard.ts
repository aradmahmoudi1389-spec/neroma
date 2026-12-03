import { cookies } from "next/headers";
import { SESSION_COOKIE } from "./session";
import { currentUser } from "./service";
import { db } from "@/lib/db";
import { asRole, roleAtLeast, type Role } from "./access";

export type AuthUser = { id: string; phone: string; name: string | null };

/** Current user from the session cookie, or null. Always checked on the server. */
export async function getUser(): Promise<AuthUser | null> {
  const store = await cookies();
  return currentUser(store.get(SESSION_COOKIE)?.value);
}

/** Read-only project lookup for a user. Returns null for missing, deleted, or not-a-member. */
export async function projectAccess(projectId: string, userId: string, required: Role) {
  const res = await checkAccess(projectId, userId, required);
  return res.ok ? { project: res.project, role: res.role } : null;
}

export type Denied = { ok: false; denied: 403 | 404 };
export type AccessResult =
  | { ok: true; project: { id: string; ownerId: string; name: string; space: string; updatedAt: Date }; role: Role }
  | Denied;

/**
 * Permission rule (server-side, every call):
 *  - project missing, deleted, or the user is not a member  -> 404 (existence is not revealed)
 *  - member whose role is below the required role          -> 403
 *  - otherwise                                             -> ok
 */
export async function checkAccess(projectId: string, userId: string, required: Role): Promise<AccessResult> {
  const project = await db.project.findFirst({
    where: { id: projectId, deletedAt: null },
    select: { id: true, ownerId: true, name: true, space: true, updatedAt: true },
  });
  if (!project) return { ok: false, denied: 404 };

  let role: Role | null = null;
  if (project.ownerId === userId) {
    role = "owner";
  } else {
    const member = await db.projectMember.findUnique({
      where: { projectId_userId: { projectId, userId } },
      select: { role: true },
    });
    role = asRole(member?.role ?? null);
  }
  if (!role) return { ok: false, denied: 404 };
  if (!roleAtLeast(role, required)) return { ok: false, denied: 403 };
  return { ok: true, project, role };
}
