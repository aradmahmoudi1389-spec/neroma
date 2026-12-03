# AI Engine Implementation Roadmap

Each phase lists its objective, the files it touches, what it depends on, how it is accepted, how it is tested, and its risks. Phases are ordered by dependency. Phase 0 is done (this pass). Phases marked **schema** need approval first (see `DATABASE_CHANGE_PROPOSAL.md`).

Test labels: **[mock]** uses a fake provider or fake sandbox; **[real]** uses a real database or real service; **[manual]** needs a person to check.

---

## Phase 0: infrastructure hardening (done in this pass)

**Objective:** make the current backend safe to build on.

- Files: `package.json` and lockfile (effect override); `src/lib/request-body.ts` (new); `src/lib/http.ts`; `src/lib/ai-cost.ts` (new); `src/lib/ai-gate.ts`; `src/app/api/chat/route.ts`; `src/app/api/projects/[id]/files/route.ts`; `src/lib/auth/service.ts`; `src/lib/project-store.ts`.
- Depends on: nothing.
- Acceptance: lint, typecheck, unit tests, integration tests, HTTP suite, and build pass; kill switch returns 503 for an authenticated chat request.
- Tests: unit 35 **[mock-free, pure]**; integration 15 **[real]**; HTTP 33 **[real: dev server, real database, provider keys empty]**; kill switch run **[real]**.
- Risks: `max_tokens` not verified against providers; serializable retry not verified under concurrency.

---

## Phase 1: finish the account and project foundation

**Objective:** the UI uses the real APIs for sign-in, projects, and saving. Removes localStorage as the source of truth.

- Files: `src/app/auth/page.tsx` (replace direct `router.push` with `send-otp` and `verify-otp`), `src/app/dashboard/page.tsx`, `src/components/studio/Studio.tsx`, `src/app/studio/[id]/page.tsx`, `src/app/studio/chat/page.tsx`, `src/components/dashboard/DashNav.tsx`, `src/components/studio/StudioNav.tsx`, `src/lib/client-state.ts`, `src/lib/projects.ts`.
- Depends on: Phase 0. SMS must be configured in the target environment (not configured anywhere now).
- Acceptance: a user can sign in with a real OTP; projects load from `/api/projects`; editing saves to `/api/projects/[id]/files` with a debounce; the version list shows saved versions; restore works from the UI.
- Tests: component tests for the auth flow **[mock: SMS]**; HTTP suite already covers the APIs **[real]**; manual pass of the full flow **[manual]**.
- Risks: SMS is not configured, so the OTP flow cannot be run end to end outside tests; the localStorage migration path for existing local projects needs a decision (import with `localId` already supported).

---

## Phase 2: cost ledger (schema required)

**Objective:** every provider call is reserved, settled, or released against a user balance, with budgets and history. No charges yet.

- Schema: migration `0003_usage_credits` (approval needed).
- Files: `src/lib/cost/ledger.ts` (new: reserve, settle, release, balance); `src/lib/cost/budget.ts` (new: daily and monthly checks); `src/lib/ai-gate.ts` (unchanged); `src/app/api/chat/route.ts` (reserve before the provider call, settle after); `src/app/api/usage/route.ts` (new, owner only).
- Depends on: Phase 0 (ai-cost functions); schema approval.
- Acceptance:
  - Reservation is refused when the balance is insufficient, and no provider call is made.
  - A failed provider call releases the reservation.
  - Two parallel requests cannot spend the same balance.
  - Budgets refuse calls before the reservation.
  - A retried step does not write twice (idempotency key).
- Tests:
  - Unit: reserve, settle, release arithmetic **[mock]**.
  - Integration: parallel reservation against one balance (N requests, balance for K) **[real]**.
  - HTTP: chat with zero balance returns 402 or 429 and makes no provider call **[real; fake provider via kill switch off and a stub URL]**.
- Risks: a crash between reserve and settle leaves holds; the sweeper must release them. Provider usage may be missing; the estimate is used.

---

## Phase 3: AI gateway hardening

**Objective:** one gateway for all providers: timeouts, retry policy, fallback order, structured output, and usage capture.

- Files: `src/lib/ai/gateway.ts` (new; moved out of the route); `src/lib/ai/providers/tars.ts`, `avalai.ts` (new adapters); `src/app/api/chat/route.ts` (calls the gateway).
- Depends on: Phase 2 (for settlement); provider documentation for `max_tokens`, JSON mode, and streaming.
- Acceptance:
  - Provider adapters match documented request and response shapes, verified against the provider docs (not assumed).
  - Retry: at most one retry on network error, none on 4xx.
  - Timeout: 25 s per attempt, configurable.
  - Structured output: JSON parse with one corrective retry.
  - Streaming: only if verified; otherwise the gateway stays non-streaming.
- Tests: adapter tests with recorded provider responses **[mock]**; one manual call per provider with a test key in a non-production environment **[manual, real]**.
- Risks: provider API differences; JSON output may not be supported by both providers; cost of manual calls.

---

## Phase 4: planner (specification and plan)

**Objective:** turn a user message into a specification, clarifying questions, and an approved plan.

- Schema: migration `0004_agent_runs` (approval needed).
- Files: `src/lib/engine/planner.ts` (new); `src/lib/engine/schemas.ts` (new: spec and plan shapes, validated); `src/app/api/projects/[id]/runs/route.ts` (new, stages until approval); `src/app/api/runs/[runId]/*` (new: status, answers, approve).
- Depends on: Phase 3 (structured output); Phase 2 (budget reservation per call).
- Acceptance:
  - Missing essentials produce questions; the run waits in `awaiting_user`.
  - A spec and a plan are stored and can be approved only at their stage.
  - Plan tasks form a valid dependency graph (no cycles, no unknown ids); invalid plans are rejected and retried once.
- Tests: schema validation **[mock]** with fixtures for valid and invalid specs and plans; cycle detection **[mock]**; stage transitions over HTTP **[real database, mock model output]**.
- Risks: the planner may produce plausible but unbuildable plans; mitigated by the validation phase and by user approval.

---

## Phase 5: coding runtime and tools (no execution yet)

**Objective:** the model can read, write, edit, delete (with approval), list, and search files in a draft, with all changes committed atomically.

- Files: `src/lib/engine/draft.ts` (new: in-memory draft over the current version); `src/lib/engine/tools.ts` (new: read, write, edit, list, search, delete); `src/lib/engine/orchestrator.ts` (new: runs tasks in order, enforces tool and step limits, cancellation checks); `src/lib/project-store.ts` (commit draft as one version).
- Depends on: Phase 4 (plans); Phase 2 (budget).
- Acceptance:
  - `edit_file` fails when the search text matches zero or more than one place.
  - Path rules match the existing `PATH_RE` and reject `..`.
  - `delete_file` is refused unless the approved plan lists the file.
  - A cancelled run makes no further calls and commits nothing.
  - Commit is one transaction producing one version, or nothing.
- Tests: tool unit tests **[mock]**; orchestrator tests with a fake model that emits scripted tool calls **[mock]**; commit atomicity test **[real database]**.
- Risks: edit-by-search can fail on whitespace differences; the model may loop, which the tool-call limit must stop.

---

## Phase 6: sandbox and validation

**Objective:** run typecheck, lint, build, and tests on the draft in an isolated worker, with structured results and a repair loop.

- Files: `src/lib/engine/sandbox/*` (new: worker client, resource limits, timeouts); `src/lib/engine/validate.ts` (new: parse each tool's output into diagnostics); `src/lib/engine/repair.ts` (new: repair round, max 3); `scripts/sandbox-worker.mjs` (new; runs outside the web process).
- Depends on: Phase 5; an infrastructure decision for where workers run (see section Open decisions).
- Acceptance:
  - Each check returns pass, fail, or error with capped diagnostics.
  - A command over its timeout is killed and reported as error.
  - Worker has no access to secrets, the database, or the network (egress denied).
  - After 3 failed repair rounds the run fails and the live project is unchanged.
- Tests: diagnostics parsing **[mock]** with recorded tool output; timeout and kill **[real sandbox, not Liara web process]**; end-to-end run with a deliberately broken file **[real sandbox]**.
- Risks: the sandbox target is not chosen; Liara's writable storage is not verified; running build and tests on untrusted code is the highest-risk step in the whole engine.

---

## Phase 7: preview runtime

**Objective:** a generated application can be previewed from its own origin, isolated, with lifecycle and TTL.

- Schema: migration `0005_preview_sessions` (approval needed).
- Files: `src/lib/engine/preview.ts` (new: start, status, stop, idle sweep); `src/app/api/projects/[id]/previews/route.ts` (new); `src/app/api/previews/[id]/route.ts` (new); preview host configuration (separate domain or subdomain; cookies not shared).
- Depends on: Phase 6 (a built artefact); DNS and TLS for the preview origin (not configured).
- Acceptance:
  - The preview loads only from the preview origin; it cannot read the app's cookies or local storage.
  - CSP and sandboxed iframe attributes are set; a test page cannot reach `/api/*` on the app origin.
  - Idle sessions stop after the TTL; stop is idempotent.
  - A preview of one user's project is not reachable by another user.
- Tests: header and CSP checks **[real, deployed to a non-production host]**; cross-origin access attempt **[real]**; TTL sweep **[mock clock]**; ownership **[real database]**.
- Risks: DNS and TLS setup; the isolation depends on configuration that is easy to get wrong; an in-browser runtime is an alternative that needs a separate spike.

---

## Phase 8: version storage migration (schema required)

**Objective:** stop writing full snapshots; store one blob per unique file content.

- Schema: migration `0006_version_blobs` (approval needed); backfill script; later `0007_drop_snapshot` (separate approval).
- Files: `src/lib/project-store.ts` (write and read the new tables); `scripts/backfill-version-blobs.mjs` (new).
- Depends on: Phase 5 (commit path); backup before the backfill.
- Acceptance:
  - Backfill is idempotent; a second run changes nothing.
  - For every version, the reconstructed file map equals the stored snapshot.
  - Restore returns the same files as before the switch.
  - Storage for a one-file change is one blob plus file rows, not a full copy.
- Tests: backfill round-trip **[real database, copy of data]**; restore equality **[real]**.
- Risks: a bug in the backfill loses history if the snapshot is dropped too early; mitigated by keeping `snapshot` until verified.

---

## Phase 9: billing (separate approval; not part of this engine work)

**Objective:** subscriptions, allowances, and purchases feed the ledger.

- Schema: `Subscription` and payment records (designed later).
- Depends on: Phase 2; a payment provider; legal and tax review.
- Acceptance: none defined here. Billing requires a separate plan.
- Risks: charging users before reservation, settlement, and refunds are proven would be harmful. Do not start this phase before Phase 2 is verified in production-like conditions.

---

## Open decisions (need an owner)

| Decision | Options | Blocks |
|---|---|---|
| Sandbox infrastructure | Separate host or container service; in-browser runtime | Phases 6 and 7 |
| Preview domain | Subdomain of the product domain with separate cookies | Phase 7 |
| Credit rate and markup | Set by the business | Phase 2 settlement (store provider cost regardless) |
| Provider features | Verify `max_tokens`, JSON output, streaming against TARS and AvalAI documentation | Phase 3 |
| Production database connection | Transaction pooler on 6543 with `pgbouncer=true` (recommended in the infrastructure audit) | Production rollout of any phase |
| `deepmerge-ts` major upgrade | Adopt the tested override `8.0.2` | Clearing the last High audit items |

---

## Milestones

1. Phase 0 done. Verifiable now.
2. Phase 1 and Phase 2 together give a usable, metered, persistent product without the engine.
3. Phases 3 to 5 give a planner and a draft editor that can be tested without a sandbox.
4. Phases 6 and 7 are the first point where generated code runs. They must not start until the sandbox decision is made.
5. Phase 8 can run in parallel with 6 and 7 once Phase 5 is in place.
