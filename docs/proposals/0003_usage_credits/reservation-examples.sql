-- PROPOSAL ONLY. NOT EXECUTED. These are templates for the application's reservation code, written to
-- review the concurrency rules. $1..$n are bind parameters. Run inside ONE transaction, in this order.
-- Isolation: READ COMMITTED is NOT enough for the budget check in step 2 (two transactions can each see
-- the old sum). Either use SERIALIZABLE with a retry, or take a per-user advisory lock first:
--     SELECT pg_advisory_xact_lock(hashtext($userId));
-- The choice is an open question in README.md.

BEGIN;

-- 1. Idempotency. A retry with the same reservationKey finds the existing row and must not reserve again.
--    Zero rows returned = this reservation was already written; the caller reads the existing row and stops.
INSERT INTO "UsageRecord" (
    "id", "userId", "projectId", "runId", "reservationKey", "provider", "model", "status",
    "estimatedInputTokens", "estimatedCredits", "createdAt"
)
VALUES ($1, $2, $3, $4, $5, $6, $7, 'reserved', $8, $9, CURRENT_TIMESTAMP)
ON CONFLICT ("reservationKey") DO NOTHING
RETURNING "id";

-- 2. Budget check (same transaction). Sums the user's reserved and settled cost for the day. Refuse if over budget.
--    The per-project monthly total is checked the same way against "projectId".
SELECT COALESCE(SUM("estimatedCredits"), 0) AS "spentToday"
FROM "UsageRecord"
WHERE "userId" = $2 AND "status" IN ('reserved', 'settled') AND "createdAt" >= date_trunc('day', now());

-- 3. Atomic debit. One conditional UPDATE: it changes the row only when the balance covers the amount.
--    No row returned = not enough credits. The CHECK constraint is the second guard.
UPDATE "CreditAccount"
SET "balance" = "balance" - $9, "updatedAt" = CURRENT_TIMESTAMP
WHERE "userId" = $2 AND "balance" >= $9
RETURNING "id", "balance";

-- 4. Ledger row. referenceKey = 'reserve:' || reservationKey, so a retry cannot write it twice.
INSERT INTO "CreditLedger" (
    "id", "userId", "accountId", "kind", "amount", "balanceAfter", "referenceKey", "usageId", "createdAt"
)
VALUES ($10, $2, $11, 'reserve', -$9, $12, 'reserve:' || $5, $1, CURRENT_TIMESTAMP);

COMMIT;

-- Settlement (after the provider answers): set inputTokens, outputTokens, providerCostMicros, status = 'settled',
-- settledAt = now(), and write a 'settle' ledger row whose amount is the difference between the reserved
-- and the actual credits. Release (provider failed, nothing charged): status = 'released', refund the
-- reserved amount with a 'release' ledger row. Both must be conditional on status = 'reserved' so that a
-- retry cannot settle or release twice:
--     UPDATE "UsageRecord" SET "status" = 'settled', ... WHERE "id" = $1 AND "status" = 'reserved';
