/** Role order used for access checks. Higher number = more rights. */
export type Role = "viewer" | "editor" | "owner";

const RANK: Record<Role, number> = { viewer: 1, editor: 2, owner: 3 };

export function roleAtLeast(actual: Role | null, required: Role): boolean {
  if (!actual) return false;
  return RANK[actual] >= RANK[required];
}

/** Maps the Prisma enum (owner/editor/viewer) to the same string union. */
export function asRole(value: string | null | undefined): Role | null {
  return value === "owner" || value === "editor" || value === "viewer" ? value : null;
}
