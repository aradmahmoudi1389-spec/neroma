import { test } from "node:test";
import assert from "node:assert/strict";
import { existsSync, readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";

// Static checks on the 0003 proposal package. Reads files only: no database, no Prisma, no migration run.
// Purpose: keep the proposal consistent with docs/DATABASE_CHANGE_PROPOSAL.md and make sure nothing was applied.

const root = fileURLToPath(new URL("../", import.meta.url));
const read = (p: string) => readFileSync(root + p, "utf8");

const sql = read("docs/proposals/0003_usage_credits/migration.sql");
const templates = read("docs/proposals/0003_usage_credits/reservation-examples.sql");
const additions = read("docs/proposals/0003_usage_credits/schema-additions.prisma");
const design = read("docs/DATABASE_CHANGE_PROPOSAL.md");
const schema = read("prisma/schema.prisma");

/** Values of a `CREATE TYPE "X" AS ENUM (...)` or a Prisma `enum X { ... }` block. */
function enumValues(text: string, name: string, style: "sql" | "prisma"): string[] {
  if (style === "sql") {
    const m = text.match(new RegExp(`CREATE TYPE "${name}" AS ENUM \\(([^)]*)\\)`, "s"));
    assert.ok(m, `SQL enum ${name} is missing`);
    return [...m[1].matchAll(/'([a-z_]+)'/g)].map((x) => x[1]);
  }
  const m = text.match(new RegExp(`enum ${name} \\{([^}]*)\\}`, "s"));
  assert.ok(m, `Prisma enum ${name} is missing`);
  return m[1].split("\n").map((l) => l.trim()).filter((l) => /^[a-z_]+$/.test(l));
}

test("enums in migration.sql match the design doc and the Prisma additions", () => {
  for (const name of ["UsageStatus", "LedgerKind"]) {
    const fromDesign = enumValues(design, name, "prisma");
    assert.deepEqual(enumValues(sql, name, "sql"), fromDesign, `${name} in SQL differs from the design doc`);
    assert.deepEqual(enumValues(additions, name, "prisma"), fromDesign, `${name} in schema additions differs from the design doc`);
  }
});

test("migration creates exactly the three proposed tables", () => {
  const created = [...sql.matchAll(/CREATE TABLE "([A-Za-z]+)"/g)].map((m) => m[1]).sort();
  assert.deepEqual(created, ["CreditAccount", "CreditLedger", "UsageRecord"]);
});

test("every ALTER TABLE targets a new table (no existing table is changed)", () => {
  const targets = [...sql.matchAll(/ALTER TABLE "([A-Za-z]+)"/g)].map((m) => m[1]);
  assert.ok(targets.length > 0);
  for (const t of targets) assert.ok(["UsageRecord", "CreditAccount", "CreditLedger"].includes(t), `ALTER on existing table ${t}`);
});

test("the migration has no destructive statements", () => {
  // Foreign-key clauses (ON DELETE / ON UPDATE) are allowed; any other DELETE or UPDATE statement is not.
  const body = sql.replace(/--[^\n]*/g, "").replace(/ON (DELETE|UPDATE) (CASCADE|RESTRICT|SET NULL)/g, "");
  assert.equal(/\b(DROP|TRUNCATE|DELETE|UPDATE|RENAME)\b/i.test(body), false);
});

test("both CHECK constraints from the design doc are present", () => {
  assert.match(sql, /CHECK \("balance" >= 0\)/);
  assert.match(sql, /CHECK \("estimatedInputTokens" >= 0 AND "estimatedCredits" >= 0\)/);
});

test("reservation templates use the conditional debit and the idempotent insert", () => {
  assert.match(templates, /WHERE "userId" = \$2 AND "balance" >= \$9/, "conditional debit");
  assert.match(templates, /ON CONFLICT \("reservationKey"\) DO NOTHING/, "idempotent reservation");
  assert.match(templates, /AND "status" = 'reserved'|AND "status" = 'reserved';/, "settle and release only from reserved");
  assert.match(templates, /'reserve:' \|\| \$5/, "ledger referenceKey");
});

test("Prisma additions define the same three models", () => {
  for (const model of ["UsageRecord", "CreditAccount", "CreditLedger"]) {
    assert.match(additions, new RegExp(`model ${model} \\{`));
  }
});

test("the proposal was not applied: no 0003 migration folder and no new models in prisma/schema.prisma", () => {
  assert.equal(existsSync(root + "prisma/migrations/0003_usage_credits"), false);
  assert.equal(/model (UsageRecord|CreditAccount|CreditLedger)\b/.test(schema), false);
  assert.equal(/enum (UsageStatus|LedgerKind)\b/.test(schema), false);
});
