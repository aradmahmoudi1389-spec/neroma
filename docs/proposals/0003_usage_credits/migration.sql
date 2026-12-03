-- PROPOSAL ONLY. NOT APPLIED. NOT A PRISMA MIGRATION.
-- Lives outside prisma/migrations on purpose. Moving it there needs explicit approval, and it must be
-- run first against a non-production database. Source: docs/DATABASE_CHANGE_PROPOSAL.md, Phase 1.
--
-- Additive only: creates two enums and three tables. No existing table is altered, dropped, or backfilled.
-- Rollback (if applied and then reverted): drop the three tables, then the two enum types, in that order.

CREATE TYPE "UsageStatus" AS ENUM ('reserved', 'settled', 'released', 'failed');

CREATE TYPE "LedgerKind" AS ENUM (
  'grant_subscription',
  'grant_purchase',
  'reserve',
  'settle',
  'release',
  'refund',
  'adjustment'
);

-- One row per provider call attempt. Created as 'reserved' before the call, then settled or released.
CREATE TABLE "UsageRecord" (
    "id" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "projectId" TEXT,
    "runId" TEXT,
    "reservationKey" VARCHAR(120) NOT NULL,
    "provider" VARCHAR(20) NOT NULL,
    "model" VARCHAR(60) NOT NULL,
    "status" "UsageStatus" NOT NULL DEFAULT 'reserved',
    "estimatedInputTokens" INTEGER NOT NULL,
    "estimatedCredits" INTEGER NOT NULL,
    "inputTokens" INTEGER,
    "outputTokens" INTEGER,
    "providerCostMicros" INTEGER,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "settledAt" TIMESTAMP(3),

    CONSTRAINT "UsageRecord_pkey" PRIMARY KEY ("id"),
    CONSTRAINT "UsageRecord_tokens_nonnegative" CHECK ("estimatedInputTokens" >= 0 AND "estimatedCredits" >= 0),
    CONSTRAINT "UsageRecord_cost_nonnegative" CHECK ("providerCostMicros" IS NULL OR "providerCostMicros" >= 0)
);

-- One balance per user. Balance is never negative (CHECK below and the conditional UPDATE in reservation-examples.sql).
CREATE TABLE "CreditAccount" (
    "id" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "balance" INTEGER NOT NULL DEFAULT 0,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "CreditAccount_pkey" PRIMARY KEY ("id"),
    CONSTRAINT "CreditAccount_balance_nonnegative" CHECK ("balance" >= 0)
);

-- Append-only history. Every balance change is one row. referenceKey makes each write idempotent.
CREATE TABLE "CreditLedger" (
    "id" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "accountId" TEXT NOT NULL,
    "kind" "LedgerKind" NOT NULL,
    "amount" INTEGER NOT NULL,
    "balanceAfter" INTEGER NOT NULL,
    "referenceKey" VARCHAR(120) NOT NULL,
    "usageId" TEXT,
    "expiresAt" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "CreditLedger_pkey" PRIMARY KEY ("id"),
    CONSTRAINT "CreditLedger_balanceAfter_nonnegative" CHECK ("balanceAfter" >= 0)
);

-- Indexes (names follow the Prisma convention so a later schema diff stays clean).
CREATE UNIQUE INDEX "UsageRecord_reservationKey_key" ON "UsageRecord"("reservationKey");
CREATE INDEX "UsageRecord_userId_createdAt_idx" ON "UsageRecord"("userId", "createdAt");
CREATE INDEX "UsageRecord_projectId_createdAt_idx" ON "UsageRecord"("projectId", "createdAt");
CREATE INDEX "UsageRecord_status_createdAt_idx" ON "UsageRecord"("status", "createdAt");

CREATE UNIQUE INDEX "CreditAccount_userId_key" ON "CreditAccount"("userId");

CREATE UNIQUE INDEX "CreditLedger_referenceKey_key" ON "CreditLedger"("referenceKey");
CREATE INDEX "CreditLedger_userId_createdAt_idx" ON "CreditLedger"("userId", "createdAt");
CREATE INDEX "CreditLedger_userId_kind_expiresAt_idx" ON "CreditLedger"("userId", "kind", "expiresAt");

-- Foreign keys. Same delete rules as the rest of the schema: user data is protected (RESTRICT),
-- the account follows its user (CASCADE), and a deleted project only loses its link (SET NULL).
ALTER TABLE "UsageRecord" ADD CONSTRAINT "UsageRecord_userId_fkey"
    FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "UsageRecord" ADD CONSTRAINT "UsageRecord_projectId_fkey"
    FOREIGN KEY ("projectId") REFERENCES "Project"("id") ON DELETE SET NULL ON UPDATE CASCADE;

ALTER TABLE "CreditAccount" ADD CONSTRAINT "CreditAccount_userId_fkey"
    FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;

ALTER TABLE "CreditLedger" ADD CONSTRAINT "CreditLedger_userId_fkey"
    FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
-- OPEN QUESTION: the proposal gives accountId and usageId no relation. These two keys are a suggestion
-- (RESTRICT) and need review before approval.
ALTER TABLE "CreditLedger" ADD CONSTRAINT "CreditLedger_accountId_fkey"
    FOREIGN KEY ("accountId") REFERENCES "CreditAccount"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "CreditLedger" ADD CONSTRAINT "CreditLedger_usageId_fkey"
    FOREIGN KEY ("usageId") REFERENCES "UsageRecord"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
