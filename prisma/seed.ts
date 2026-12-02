/**
 * Seed script for the `skills_registry` table.
 *
 * NOT WIRED UP YET: this project currently has no Prisma schema and no
 * DATABASE_URL (see /api/health). Running `prisma db seed` will fail until
 * Prisma is installed and a `schema.prisma` with a `SkillsRegistry` model
 * (matching the shape below) is added — intentionally not done here, since
 * that requires adding the `prisma` and `@prisma/client` packages, which was
 * out of scope for this change ("no new npm packages").
 *
 * Until then, the same five skills are selectable in the studio from
 * `src/lib/skills-registry.ts`, which this file mirrors exactly.
 */
import { SKILLS_REGISTRY } from "../src/lib/skills-registry";

async function main() {
  // Replace this stub with `prisma.skillsRegistry.upsert(...)` once Prisma is set up.
  for (const skill of SKILLS_REGISTRY) {
    console.log(`[seed] would upsert skill: ${skill.id} (${skill.label})`);
  }
  console.log(`[seed] ${SKILLS_REGISTRY.length} skills ready to seed once Prisma is configured.`);
}

main().catch((err) => {
  console.error(err);
  process.exitCode = 1;
});
