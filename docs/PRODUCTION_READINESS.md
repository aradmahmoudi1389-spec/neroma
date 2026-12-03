# Production readiness

**Status: not deployed. Production was not changed.** This document lists what must be true before the current code is deployed, and what the read-only Production probes showed. It contains environment variable names only. No values are recorded here.

## 1. Production probe (read-only, GET or a request that the server refuses)

Probed at https://neroma.liara.run on 2026-12-03 (UTC 21:18 for the health check).

| Request | Result | Meaning |
|---|---|---|
| `GET /api/health` | 503 | `"DATABASE_URL is not set."`. The health check lists 5 variables and not OTP or SMS, so it is an older build. |
| `GET /api/auth/me` | 404 | The route is not in the deployed build. |
| `POST /api/auth/send-otp`, `POST /api/auth/verify-otp` | 404 | The sign-in routes are not in the deployed build. Real users cannot sign in there. |
| `GET /api/projects` | 404 | The project API is not in the deployed build. |
| `POST /api/chat` (empty body) | 503 | The AI gate refuses. Expected, because the gate is closed. |
| `GET /dashboard` | 200 | The old page is served. |

**Conclusion:** Production runs an older build with no database configuration. The deployed commit cannot be confirmed from here (no build ID is exposed). The current code is not deployed.

## 2. Blockers before a Production deployment

1. **Commit state.** The changes in this work are not committed. A commit is needed, and pushing or deploying it requires the owner's approval.
2. **`DATABASE_URL` is not set in Production.** The app cannot read or write projects or sessions until it is set (session pooler, port 5432).
3. **`OTP_SECRET` is not set anywhere** (Production or local `.env.local`). Sign-in returns 503 `otp_not_configured` until it is set (at least 32 characters). Use a new value for Production; never reuse a test value.
4. **SMS is not configured.** Real OTP delivery has never been tested. Faraz SMS is needed for an authorized test. Until then the app reports `sms_not_configured` honestly; it must not fake delivery.
5. **AI stays off.** Keep `AI_CHAT_ENABLED` unset in Production. The provider features (max tokens, streaming, JSON output) are not verified, and the cost ledger (0003) is only a proposal.
6. **The older build must be replaced.** A deployment replaces the current Liara build. Keep the previous version for rollback.

## 3. Deployment checklist (to run after the blockers are cleared and approved)

1. Commit the reviewed changes to a branch. Review `git status` first; do not add `AGENTS.md` or `.github/` (untracked and out of scope).
2. Run the local gate: `npm run lint`, `npx tsc --noEmit`, `npm test`, `npm run test:integration` (against a non-production database), `npm run build`.
3. Check the migration state read-only: `npx prisma migrate status`. Expected: `0001_init` and `0002_rate_limit` applied, nothing pending. This change adds no migration.
4. Set the Production environment variables (section 4). Verify that the names exist, with no values echoed in logs.
5. Deploy the build. Do not run `prisma migrate deploy` unless migration status shows something pending and the owner has approved it.
6. Smoke tests against Production, in this order:
   - `GET /api/health`: expect 200 and `database.connected: true`. OTP and SMS checks must show their configured state.
   - `GET /api/auth/me` with no cookie: expect 401.
   - `POST /api/auth/send-otp` with an invalid phone: expect 400, and no OTP row.
   - `POST /api/auth/send-otp` with a valid phone before SMS is configured: expect 503 `sms_not_configured`.
   - `POST /api/chat` with `AI_CHAT_ENABLED` unset: expect 503.
7. Rollback: this change does not alter the schema, so rolling back is a code-only redeploy of the previous Liara version.

## 4. Environment variable inventory (names only)

Source: `.env.example`, the code (`process.env.*` reads), and the health check.

| Name | Required | Used by | Notes |
|---|---|---|---|
| `DATABASE_URL` | Yes | Prisma (all server code) | Not set in Production. Supabase session pooler. Never print it. |
| `OTP_SECRET` | Yes for sign-in | OTP hashing (`src/lib/auth/otp.ts`) | At least 32 characters. Not set anywhere yet. |
| `ENCRYPTION_KEY` | Yes for connected accounts | Encrypting stored third-party tokens | Health check lists it. Not set in Production. |
| `SMS_API_KEY` | Yes for real OTP delivery | Faraz SMS (`src/lib/sms/farazsms.ts`) | Missing names are logged server-side only. |
| `SMS_PATTERN_CODE` | Yes for real OTP delivery | Faraz SMS template | |
| `SMS_SENDER_LINE` | Yes for real OTP delivery | Faraz SMS sender line | |
| `TARS_API_KEY` | Only when AI is enabled | Primary AI provider | Health check lists it. |
| `AVALAI_API_KEY` | Only when AI is enabled | Fallback AI provider | Health check lists it. |
| `AI_CHAT_ENABLED` | Optional | AI gate (`src/lib/ai-gate.ts`) | Must be exactly `true` to enable chat. Fail-closed. Keep unset in Production. Not in `.env.example`. |
| `NEROMA_DISABLE_PROVIDER_CALLS` | Optional | AI gate | Exactly `true` blocks provider calls with 503 (test or maintenance kill switch). Not in `.env.example`. |
| `TRUSTED_CLIENT_IP_HEADER` | Optional | Per-IP rate limit (`src/lib/client-ip.ts`) | Name of a proxy header the platform overwrites. Unset means no per-IP limit. `X-Forwarded-For` is never trusted. Not in `.env.example`. |
| `JWT_SECRET` | Not used by the sign-in flow | Health check lists it | Confirm whether any code path still needs it before setting it. |
| `NODE_ENV`, `HOSTNAME` | Set by the platform | Next.js and the runtime | Not configured by the owner. |

Recommendation: add `AI_CHAT_ENABLED`, `NEROMA_DISABLE_PROVIDER_CALLS`, and `TRUSTED_CLIENT_IP_HEADER` to `.env.example` as empty names, so the inventory is complete. This was not done in this pass.

## 5. Credential rotation (owner action)

These were exposed in the local Windows environment or in earlier sessions. Rotate them, and do not paste them into chat, issues, or docs:
- GitHub tokens
- Supabase database password
- SMS provider token
- Liara authentication
- TARS API key

## 6. Verification status

| Item | Status |
|---|---|
| Production probe (section 1) | Done (read-only) |
| Local tests (see the final report) | Done, labelled mock or real there |
| Browser E2E on the local dev server | Done (10 of 10), with SMS replaced by the test seeding path |
| Real SMS delivery | Not done (SMS not configured) |
| Real AI provider calls | Not done (AI disabled; no paid calls made) |
| Production deployment | Not done (requires approval) |
