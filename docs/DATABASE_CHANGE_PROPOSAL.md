# Database Change Proposal

**Status: proposal only. Nothing in this document has been applied.**
No change was made to `prisma/schema.prisma`, `prisma/migrations/`, or any database. No migration was created or run. Production migrations require explicit approval.

Current schema (verified in `prisma/schema.prisma` and migrations `0001_init`, `0002_rate_limit`): `User`, `Session`, `OtpCode`, `Project`, `ProjectMember`, `ProjectFile`, `ProjectVersion`, `Conversation`, `Message`, `RateLimitEvent`.

The proposal has four independent phases. Each one is additive first, so the current app keeps working between phases.

---

## Phase 1: usage and credits (cost control)

Needed for: per-user usage tracking, per-request token accounting, daily and monthly budgets, project totals, atomic reservation, settlement, release, and history.

### Proposed models

```prisma
enum UsageStatus {
  reserved
  settled
  released
  failed
}

/// One row per provider call attempt. Created as "reserved" before the call, then settled or released.
model UsageRecord {
  id                    String      @id @default(cuid())
  userId                String
  user                  User        @relation(fields: [userId], references: [id], onDelete: Restrict)
  projectId             String?
  project               Project?    @relation(fields: [projectId], references: [id], onDelete: SetNull)
  runId                 String?
  reservationKey        String      @unique @db.VarChar(120)   // "<runId>:<step>" or "chat:<requestId>"
  provider              String      @db.VarChar(20)            // "tars" | "avalai"
  model                 String      @db.VarChar(60)
  status                UsageStatus @default(reserved)
  estimatedInputTokens  Int
  estimatedCredits      Int
  inputTokens           Int?
  outputTokens          Int?
  providerCostMicros    Int?                                   // null when the model is unpriced
  createdAt             DateTime    @default(now())
  settledAt             DateTime?

  @@index([userId, createdAt])
  @@index([projectId, createdAt])
  @@index([status, createdAt])                                 // sweeper for stale reservations
}

/// One balance per user. The balance is never negative (enforced by a CHECK in SQL, see below).
model CreditAccount {
  id        String   @id @default(cuid())
  userId    String   @unique
  user      User     @relation(fields: [userId], references: [id], onDelete: Cascade)
  balance   Int      @default(0)
  updatedAt DateTime @updatedAt
}

enum LedgerKind {
  grant_subscription
  grant_purchase
  reserve
  settle
  release
  refund
  adjustment
}

/// Append-only history. Every balance change is a row. `referenceKey` makes each write idempotent.
model CreditLedger {
  id           String     @id @default(cuid())
  userId       String
  user         User       @relation(fields: [userId], references: [id], onDelete: Restrict)
  accountId    String
  kind         LedgerKind
  amount       Int                       // signed: grants positive, reserve and settle negative
  balanceAfter Int
  referenceKey String     @unique @db.VarChar(120)
  usageId      String?
  expiresAt    DateTime?                  // set for subscription allowance only
  createdAt    DateTime   @default(now())

  @@index([userId, createdAt])
  @@index([userId, kind, expiresAt])
}
```

### Constraints to add in the migration SQL (not expressible in Prisma)

```sql
ALTER TABLE "CreditAccount" ADD CONSTRAINT "CreditAccount_balance_nonnegative" CHECK ("balance" >= 0);
ALTER TABLE "UsageRecord" ADD CONSTRAINT "UsageRecord_tokens_nonnegative"
  CHECK ("estimatedInputTokens" >= 0 AND "estimatedCredits" >= 0);
```

### Why these shapes

- **Atomic reservation** is a single conditional update on `CreditAccount`: `UPDATE "CreditAccount" SET balance = balance - $n WHERE "userId" = $u AND balance >= $n RETURNING balance`. If no row returns, the reservation is refused. The `CHECK` is a second guard.
- **Idempotency**: `CreditLedger.referenceKey` and `UsageRecord.reservationKey` are unique, so a retry of the same step cannot write twice.
- **Budgets** are sums over `UsageRecord` for the user (day and month) and the project (month), inside the same transaction as the reservation. An index on `(userId, createdAt)` and `(projectId, createdAt)` supports this.
- **Subscription allowance** and **purchased credits** are separate `grant_*` kinds. Allowance rows carry `expiresAt`; purchased credits do not. Debits consume allowance first, then purchased credits (rule in the application, recorded in the ledger).
- **Provider cost** is stored in micro-units, separate from credits. The credit rate (markup) is applied when settling, so the markup can change without rewriting history.

### Index and constraint rationale

| Query | Index |
|---|---|
| User usage per day or month | `UsageRecord(userId, createdAt)` |
| Project usage | `UsageRecord(projectId, createdAt)` |
| Sweeper for reservations older than the lease | `UsageRecord(status, createdAt)` |
| Ledger history for a user | `CreditLedger(userId, createdAt)` |
| Allowance expiry | `CreditLedger(userId, kind, expiresAt)` |

### Migration

`0003_usage_credits`: creates the enum types, the three tables, indexes, the two checks. No existing table is changed. No backfill is needed (no usage exists yet). Rollback: drop the three tables; no other table depends on them.

Billing is **not** part of this phase. No plan, price, or purchase flow is created here.

---

## Phase 2: agent runs and execution state

Needed for: persistent run state, steps, tool calls, validation results, plans, specifications, cancellation, lease-based recovery, and execution errors.

### Proposed models (summary)

```prisma
enum RunStatus {
  queued
  running
  awaiting_user
  validating
  repairing
  succeeded
  failed
  cancelled
}

model AgentRun {
  id               String    @id @default(cuid())
  projectId        String
  project          Project   @relation(fields: [projectId], references: [id], onDelete: Cascade)
  userId           String
  mode             String    @db.VarChar(20)         // "build" | "change"
  status           RunStatus @default(queued)
  stage            String    @db.VarChar(30)
  repairRounds     Int       @default(0)
  baseVersionId    String?                            // ProjectVersion the draft started from
  resultVersion    Int?                               // ProjectVersion number committed on success
  leaseOwner       String?   @db.VarChar(64)
  lockedUntil      DateTime?
  cancelRequestedAt DateTime?
  errorCode        String?   @db.VarChar(60)
  createdAt        DateTime  @default(now())
  updatedAt        DateTime  @updatedAt

  @@index([projectId, createdAt])
  @@index([status, lockedUntil])                      // lease sweeper
}

model RunEvent {
  id        String   @id @default(cuid())
  runId     String
  run       AgentRun @relation(fields: [runId], references: [id], onDelete: Cascade)
  seq       Int                                       // monotonic per run; used for SSE resume
  type      String   @db.VarChar(40)
  payload   Json                                      // size-limited by the writer (for example 4 KB)
  createdAt DateTime @default(now())

  @@unique([runId, seq])
}

model Specification {
  id         String    @id @default(cuid())
  runId      String
  version    Int
  body       Json
  approvedAt DateTime?
  createdAt  DateTime  @default(now())

  @@unique([runId, version])
}

model Plan {
  id         String    @id @default(cuid())
  runId      String
  version    Int
  body       Json
  approvedAt DateTime?
  createdAt  DateTime  @default(now())

  @@unique([runId, version])
}

model Task {
  id        String   @id @default(cuid())
  planId    String
  ordinal   Int
  title     String   @db.VarChar(200)
  status    String   @db.VarChar(20)                   // pending | running | done | failed | skipped
  dependsOn Json                                       // list of task ids; validated by the planner
  createdAt DateTime @default(now())

  @@unique([planId, ordinal])
}

model RunStep {
  id         String   @id @default(cuid())
  runId      String
  ordinal    Int
  kind       String   @db.VarChar(30)                  // "task" | "repair" | "validate"
  status     String   @db.VarChar(20)
  error      String?  @db.VarChar(200)
  startedAt  DateTime?
  finishedAt DateTime?

  @@unique([runId, ordinal])
}

model ToolCall {
  id          String   @id @default(cuid())
  stepId      String
  tool        String   @db.VarChar(40)
  permission  String   @db.VarChar(20)               // read | write | destructive | sandbox | preview
  inputHash   String   @db.VarChar(64)               // hash, not the raw input
  outputBytes Int
  status      String   @db.VarChar(20)
  durationMs  Int
  createdAt   DateTime @default(now())

  @@index([stepId])
}

model ValidationResult {
  id          String   @id @default(cuid())
  runId       String
  attempt     Int
  check       String   @db.VarChar(20)               // syntax | typecheck | lint | build | test
  status      String   @db.VarChar(20)               // pass | fail | error
  diagnostics Json                                    // capped (for example 20 entries)
  createdAt   DateTime @default(now())

  @@index([runId, attempt])
}
```

Relations from `Specification`, `Plan`, `RunStep`, and `ValidationResult` to `AgentRun` are added in the migration (cascade on delete). `Task` belongs to `Plan`, and `ToolCall` belongs to `RunStep`.

### Why these shapes

- `RunEvent` with `(runId, seq)` unique gives ordered, resumable events for server-sent events and is the persistent execution error log.
- `ToolCall.inputHash` stores a hash, not raw input, so tool inputs (which may contain user content) are not duplicated in the table.
- `AgentRun.leaseOwner` and `lockedUntil` implement recovery without a separate queue.
- `Task.dependsOn` is JSON because a plan is small and read as a whole. A join table can be added later if querying dependencies becomes necessary.

### Migration

`0004_agent_runs`: all new tables and indexes, additive. No existing table changes. Rollback: drop the new tables in reverse order.

---

## Phase 3: preview sessions

```prisma
enum PreviewStatus {
  requested
  starting
  ready
  stopped
  failed
}

model PreviewSession {
  id            String        @id @default(cuid())
  projectId     String
  project       Project       @relation(fields: [projectId], references: [id], onDelete: Cascade)
  userId        String
  versionNumber Int
  runId         String?
  status        PreviewStatus @default(requested)
  workerId      String?       @db.VarChar(64)
  url           String?       @db.VarChar(300)
  startedAt     DateTime      @default(now())
  lastSeenAt    DateTime      @default(now())
  stoppedAt     DateTime?

  @@index([projectId, startedAt])
  @@index([status, lastSeenAt])                       // idle sweeper
}
```

`status`, `lastSeenAt`, and the idle sweeper drive the TTL described in `AI_ENGINE_ARCHITECTURE.md` section 6. Migration `0005_preview_sessions`: additive.

---

## Phase 4: version storage (fixes the snapshot growth)

### Problem (verified in code)

`ProjectVersion.snapshot` stores the full file map as JSON. Each save writes a complete copy, and up to 50 versions are kept. With the current limits (100 files of 200 KB each), the worst case is about 1 GB per project, and most saves change only one file.

### Proposed models

```prisma
/// Content-addressed file body. The same content is stored once across all versions and projects.
model ContentBlob {
  hash      String   @id @db.VarChar(64)              // SHA-256 hex of the UTF-8 content
  sizeBytes Int
  content   String   @db.Text
  createdAt DateTime @default(now())
}

/// One row per file in a version. Points at a blob; never stores content directly.
model ProjectVersionFile {
  id        String         @id @default(cuid())
  versionId String
  version   ProjectVersion @relation(fields: [versionId], references: [id], onDelete: Cascade)
  path      String         @db.VarChar(200)
  blobHash  String         @db.VarChar(64)

  @@unique([versionId, path])
  @@index([blobHash])
}
```

`ProjectVersion` keeps its row (number, label, createdBy, createdAt). Its `snapshot` column is kept during the migration and removed only in a later phase, after every version has been read from the new tables and verified.

### Migration order (expand, backfill, switch, contract)

1. `0006_version_blobs`: add `ContentBlob`, `ProjectVersionFile`. Additive. `snapshot` untouched.
2. **Backfill script** (separate, not a migration): for each `ProjectVersion`, hash each file in `snapshot`, insert blobs with `ON CONFLICT DO NOTHING`, insert `ProjectVersionFile` rows. Batched by project. Idempotent: re-running changes nothing. Verified by comparing reconstructed maps with the stored snapshots.
3. **Switch** the application: `saveFiles` writes the new tables; `listVersions` and `restoreVersion` read them. Keep writing `snapshot` during the switch window for rollback.
4. **Contract** (later migration `0007_drop_snapshot`): stop writing `snapshot`, drop the column, only after an agreed observation period. This is destructive and needs explicit approval at that time.

Expected effect: a one-file change adds one blob (if new) and one row per file version, not a full copy of the project.

---

## Migration rules for this project

1. Take a backup (or Supabase point-in-time restore point) before any migration that runs against Production.
2. Run each migration first on a branch or copy database with a realistic data sample.
3. Migrations are additive in one step. Any drop or rename happens in a later migration, after the application has stopped using the old column.
4. Backfills are separate scripts, idempotent, and batched.
5. No migration runs on Production without explicit approval.
6. The current `_prisma_migrations` history must stay in sync. Create migrations with `prisma migrate dev` against a non-production database, then review the SQL.

## Open questions

- Credit rate and markup: a business decision. The schema stores provider cost and credit amounts separately, so the rate can be set later.
- Whether `RunEvent.payload` needs encryption (it may contain user text). Current position: store only summaries, not raw prompts or outputs.
- Retention for `UsageRecord` and `RunEvent`. Proposed default: keep usage for 13 months, run events for 90 days.
