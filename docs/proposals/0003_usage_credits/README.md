# 0003 usage and credits: proposal package

**Status: proposal. Nothing here is applied.**

- Not in `prisma/migrations/`. `prisma/schema.prisma` is unchanged.
- `migration.sql`: additive DDL (2 enums, 3 tables, indexes, foreign keys, 3 CHECK constraints).
- `schema-additions.prisma`: the matching Prisma models and the back-relations to add to `User` and `Project`.
- `reservation-examples.sql`: the reserve, settle and release transactions, as templates to review.
- Checks: `tests/usage-credits-proposal.test.ts` (plain `node --test`, reads these files, touches no database).

## What a real run would need (not done here)

1. Approval of this package (owner decision).
2. A non-production database. Apply `migration.sql` there first, then run the concurrency checks (below).
3. Only after both: move the SQL into `prisma/migrations/0003_usage_credits/migration.sql` and merge the schema additions.

## Concurrency rules the reservation code must follow

| Risk | Rule | Where |
|---|---|---|
| Two requests spend the same credits | One conditional `UPDATE ... WHERE balance >= n`; no row returned = refused | template step 3 |
| Retry after a lost response reserves twice | `reservationKey` is unique; `INSERT ... ON CONFLICT DO NOTHING` | template step 1 |
| Two requests both pass the budget check | Budget sum and reservation in one transaction under SERIALIZABLE (with retry) or a per-user advisory lock | template header |
| Settle or release twice | Both `UPDATE`s are conditional on `status = 'reserved'` | end of templates |
| Balance goes negative | CHECK on `CreditAccount.balance` and `CreditLedger.balanceAfter` | migration.sql |

## Open questions (owner or product decision)

1. **Isolation for the budget check**: SERIALIZABLE with retry, or advisory lock per user? The templates assume one of them. Pick one before implementation.
2. **Relations not in the original proposal**: `CreditLedger.accountId` and `usageId` get foreign keys with RESTRICT in this package. Confirm.
3. **Credit rate and markup**: the proposal stores provider cost in micro-units and applies the markup when settling. The price table and its source are not defined yet.
4. **Allowance expiry**: `expiresAt` is set only on subscription grants. The rule that allowance is consumed before purchased credits lives in the application, not in SQL.
5. **Reservation estimate**: `estimatedCredits` comes from `checkInputBudget` and the estimated token count (chars/2). The estimate is conservative; the real provider usage is only known after the call.
6. **Retention**: `UsageRecord` grows with every provider call. Decide how long to keep settled rows.

## Verified here (static only)

- The SQL matches the enum and model names in `docs/DATABASE_CHANGE_PROPOSAL.md` (checked by `tests/usage-credits-proposal.test.ts`).
- Every `ALTER TABLE` in `migration.sql` targets one of the three new tables. No existing table is touched.
- No DROP, TRUNCATE, or DELETE statement appears in the migration.
- `prisma/schema.prisma` does not yet define the new models, and `prisma/migrations/0003_usage_credits` does not exist.

## Not verified

- The SQL has not run on Postgres. A syntax or type error is possible until a non-production apply succeeds.
- No concurrency test has run against a database. The race rules above are reasoned, not measured.
- `prisma validate` with the additions has not been run (it would require editing the schema, which is out of scope here).
