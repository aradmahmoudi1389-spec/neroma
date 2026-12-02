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

/**
 * Loads a project only if the user owns it or is a member with at least `required` role.
 * Returns null for both "missing" and "not yours", so existence is never revealed.
 */
export async function projectAccess(projectId: string, userId: string, required: Role) {
  const project = await db.project.findFirst({
    where: { id: projectId, deletedAt: null },
    select: { id: true, ownerId: true, name: true, space: true, updatedAt: true },
  });
  if (!project) return null;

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
  return roleAtLeast(role, required) ? { project, role: role as Role } : null;
}
