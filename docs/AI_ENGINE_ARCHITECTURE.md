# AI Engine Architecture

Status key: **Exists** (in code, tested), **Partial**, **Missing**, **Proposed** (designed, not built).

This document describes the engine NEROMA needs and how it fits the code that exists now. It does not describe built behaviour beyond what is marked **Exists**.

---

## 1. What exists today

| Capability | Status | Where |
|---|---|---|
| Chat completion through TARS, falling back to AvalAI | Exists (text only; no streaming, no tools, no structured output) | `src/app/api/chat/route.ts` |
| AI activation gate (fail-closed, exact `"true"`) | Exists | `src/lib/ai-gate.ts` |
| Per-user chat rate limit (20/min, DB-backed) | Exists | `src/lib/rate-limit.ts` |
| Input budget, output cap, response size limit | Exists (added in the infrastructure pass) | `src/lib/ai-cost.ts`, chat route |
| Conversation and message persistence | Exists | `Conversation`, `Message` models; `/api/conversations*` |
| Project files with full-replacement save and version snapshots | Exists | `/api/projects/[id]/files`, `/versions`, `project-store.ts` |
| Restore a version | Exists | `/api/projects/[id]/versions/[n]/restore` |
| GitHub push (Contents API) | Exists; token per request | `/api/connections/github` |
| Skill registry (prompt-level skills) | Exists | `src/lib/studio.ts`, `skills-registry.ts` |
| AI output applied to files | **Missing**. AI replies are text. No parser or applier exists. | - |
| Application specification, plan, task execution | **Missing** | - |
| Build, typecheck, lint, or test of generated code | **Missing** | - |
| Preview runtime | **Missing** | - |
| Credit ledger, usage records, billing | **Missing** (billing page is mock data) | - |

The current chat route is the only AI entry point. It is safe to open only after the gate, session, and rate-limit checks, as described in section 7.

---

## 2. Target responsibilities

Five roles, each with one responsibility. They run inside one orchestrator process. Specialized prompts (planner, coder, fixer) are roles of the same engine, not separate services.

```mermaid
flowchart LR
  UI[Studio UI] -->|REST / SSE| API[API routes]
  API --> ORCH[Run Orchestrator]
  ORCH --> PLAN[Planner]
  ORCH --> GW[AI Gateway]
  ORCH --> TOOLS[Tool System]
  TOOLS --> CR[Coding Runtime]
  TOOLS --> VAL[Validation]
  VAL --> SB[Sandbox Worker]
  ORCH --> PREV[Preview Service]
  PREV --> SB
  GW --> TARS[(TARS)]
  GW --> AVAL[(AvalAI)]
  ORCH --> DB[(Postgres via Prisma)]
  GW --> COST[Cost Ledger]
  COST --> DB
```

| Component | Responsibility | Does not do |
|---|---|---|
| **AI Gateway** | Provider call, model choice, fallback, timeout, output cap, usage capture, price lookup | Business decisions about what to generate |
| **Planner** | Turns a request into a spec, asks for missing essentials, produces a task list with dependencies | Writes files |
| **Run Orchestrator** | Runs tasks in order, holds run state, enforces retry and budget limits, handles cancellation and recovery | Calls providers directly (goes through the gateway) |
| **Coding Runtime** | Reads, writes, edits, and deletes project files under explicit rules; creates version snapshots | Executes code |
| **Tool System** | Typed tools the model may call, each with a permission level and size limits | Decides which tool to call (the model does, within the step) |
| **Validation** | Syntax, typecheck, lint, build, and test results as structured errors | Fixes errors (the repair step does) |
| **Sandbox Worker** | Runs generated project commands in isolation with resource limits | Holds secrets or user credentials |
| **Preview Service** | Starts, serves, and stops a preview of a built project | Stores files |

Why one orchestrator and not many agents: the steps are sequential and share state (the file tree and the spec). A single orchestrator with stages and explicit tool permissions is easier to test, cost, and stop than several agents talking to each other. A specialized role is added only where it measurably improves results.

---

## 3. Execution lifecycle

### Run states

```mermaid
stateDiagram-v2
  [*] --> queued
  queued --> running: worker claims run (lease)
  running --> awaiting_user: clarification needed
  awaiting_user --> running: user answers
  running --> validating: tasks done
  validating --> repairing: errors and attempts left
  repairing --> validating: fixes applied
  validating --> succeeded: checks pass
  running --> failed: budget or time exhausted, or unrecoverable error
  validating --> failed: repair attempts exhausted
  running --> cancelled: user cancels
  validating --> cancelled: user cancels
  failed --> [*]
  succeeded --> [*]
  cancelled --> [*]
```

### Stages of one run

1. **Understand**: classify the request; list missing essentials (name, audience, data, auth, payments, language). If any are missing, the run pauses in `awaiting_user` with the questions.
2. **Specify**: produce a specification (goals, pages, entities, integrations, non-goals). Stored as a `Specification` row. The user approves it.
3. **Plan**: produce an architecture decision and an ordered task list with dependencies. Stored as a `Plan` and `Task` rows. The user approves the plan before any file changes.
4. **Execute**: for each task in dependency order, the model calls tools (read, write, edit, list, search). Each file change is applied to a draft snapshot, not the live project.
5. **Validate**: run syntax, typecheck, lint, build, and tests in the sandbox. Results are structured (file, line, rule, message).
6. **Repair**: feed structured errors back to the model with the relevant files. At most 3 repair rounds per run. Each round is a separate tool-call step with its own budget.
7. **Commit**: if validation passes, the draft becomes a new `ProjectVersion` in one transaction. If it fails, nothing is written to the live project. The user keeps the previous version.
8. **Preview**: start a preview session for the new version (section 6).

### Limits (proposed defaults, configurable)

| Limit | Default | Enforced by |
|---|---|---|
| Repair rounds per run | 3 | Orchestrator |
| Tool calls per task | 20 | Orchestrator |
| Wall-clock per run | 15 min | Orchestrator, with lease expiry |
| Wall-clock per sandbox command | 120 s | Sandbox worker |
| Estimated input tokens per model call | 6,000 (already in `ai-cost.ts`) | Gateway |
| Output tokens per model call | 1,500 (already in `ai-cost.ts`) | Gateway |
| Files changed per run | 100 (matches `MAX_FILES_PER_PROJECT`) | Coding runtime |
| File size | 200 KB (matches `MAX_FILE_BYTES`) | Coding runtime |

### Cancellation

The orchestrator checks a `cancelRequestedAt` column between tasks and between tool calls. It does not interrupt a provider call mid-stream; the call is allowed to finish, its usage is settled, and no further step starts. A sandbox command is killed when its run is cancelled.

### Crash recovery

Each running run holds a lease (`lockedUntil`, renewed on every step). A worker that finds an expired lease marks the run `failed` with reason `lease_expired`, settles any open cost reservation as released, and never resumes a half-applied draft. Drafts are discarded, not replayed.

---

## 4. Tool system

Every tool has: a name, a permission level, input schema, a size limit, and a timeout.

| Tool | Permission | Input | Limits | Notes |
|---|---|---|---|---|
| `list_files` | read | prefix | 500 entries | Draft tree |
| `read_file` | read | path | 200 KB | Draft tree |
| `search_project` | read | pattern (literal or regex with a timeout) | 50 matches | No shell |
| `write_file` | write | path, content | 200 KB, path rules | Creates or replaces |
| `edit_file` | write | path, search, replace | exactly one match required | Patch-style; fails on ambiguity |
| `delete_file` | destructive | path | requires explicit plan entry | Plan must list the deletion; user approves the plan |
| `run_typecheck` | sandbox | none | 120 s | Structured diagnostics |
| `run_lint` | sandbox | none | 120 s | Structured diagnostics |
| `run_tests` | sandbox | filter | 300 s | Unit tests only; no network |
| `run_build` | sandbox | none | 600 s | Output size capped |
| `inspect_errors` | read | run id | - | Returns the last validation result |
| `preview_app` | preview | version id | - | Starts a preview session (section 6) |

Tools never receive secrets, database credentials, or provider keys. Paths are normalized and must stay inside the project (the existing `PATH_RE` and `..` rule). `delete_file` is the only destructive tool and cannot run unless the approved plan lists the file.

The model receives tool results as data. A tool result that contains instructions is not treated as an instruction (prompt-injection boundary: tool output is quoted and labelled).

---

## 5. Validation and repair

| Check | Where it runs | Output |
|---|---|---|
| Syntax | Sandbox (parser per file type) | file, line, message |
| TypeScript | Sandbox, `tsc --noEmit` | file, line, code, message |
| Lint | Sandbox, project ESLint config | file, line, rule, message |
| Build | Sandbox, project build script | pass or first error block |
| Tests | Sandbox, unit tests only | test name, message |
| Runtime errors | Preview: console and uncaught errors captured by the preview page | message, stack (truncated) |

Repair loop:

1. Collect structured errors. Keep at most 20 and the files they name.
2. Send the errors and those files (not the whole project) to the fixer step.
3. Apply the returned edits to the draft.
4. Re-run only the failed checks, then the full set once before commit.
5. After 3 rounds, fail the run and keep the last good version. The user sees the errors, not a silent failure.

Rollback: nothing reaches the live project until validation passes. A committed version can be restored with the existing restore endpoint.

---

## 6. Preview runtime

### Isolation requirements

- Generated code never runs in the NEROMA application origin. Preview is served from a separate origin (for example `preview.<domain>`) with no shared cookies.
- The preview page sets a strict Content-Security-Policy and a sandboxed `iframe` (`sandbox="allow-scripts"`, no `allow-same-origin`).
- Preview processes run in the sandbox worker, not in the web process.
- CPU, memory, disk, and network limits per preview. Network egress is denied by default.
- A preview has a TTL (default 30 min idle) and is killed on run cancel, version change, or user logout.

### Options evaluated

| Option | Pros | Cons | Decision |
|---|---|---|---|
| Server-side sandbox workers (containers or VMs on a separate host) | Full control over limits and isolation | Needs infrastructure beyond Liara's web process; cost and ops | **Preferred target** |
| Client-side in-browser runtime (for example WebContainers) | No server execution for previews | Third-party runtime; dependency on browser features; limited control | Evaluate in a spike |
| Static-only preview (build output served from the app origin) | Simple | Unsafe if output is untrusted JavaScript on the app origin | **Rejected** for untrusted code |
| Run inside the Liara web process | Simplest | No isolation; crashes the app; shares secrets | **Rejected** |

Liara's runtime file system is read-only (observed earlier as an `EROFS` error at runtime, which is why `scripts/copy-static.mjs` copies assets at build time). Sandbox workspaces must use a writable temporary location. Whether Liara provides one with enough space and time limits is **not verified**.

### Preview lifecycle

`requested` -> `starting` -> `ready` -> (`idle` timeout or stop) -> `stopped`, with `failed` for start errors. Each transition is a row update in `PreviewSession`. Stop is idempotent.

---

## 7. Security boundaries

| Boundary | Rule | Enforced where |
|---|---|---|
| Public to authenticated | Every AI and project route needs a session | Route guard (`getUser`), tested by HTTP suite |
| Authenticated to project | Editor or owner to write, viewer to read | `checkAccess` |
| Gate to provider | No provider call while `AI_CHAT_ENABLED` is not exactly `"true"` | `chatEnabled` |
| Kill switch to provider | No provider call while `NEROMA_DISABLE_PROVIDER_CALLS` is `"true"` | `providerCallsDisabled` |
| Quota to provider | Reservation succeeds before any provider call (Part 8) | Cost ledger (proposed) |
| Model output to file system | Output is data; file writes go through the coding runtime and its path rules | Coding runtime |
| Tool output to model | Labelled as data | Orchestrator |
| Secrets to model and logs | Never included in prompts, tool results, or logs | Gateway and logger |
| Generated code to NEROMA origin | Not allowed | Preview isolation (section 6) |

Route order for `/api/chat` (verified): gate (503) -> session (401) -> rate limit (429; limiter failure 503) -> body size and validation (400) -> conversation ownership (404) -> input budget (400) -> kill switch (503) -> provider fallback (502 if all fail).

---

## 8. Cost-control strategy

### Concepts kept separate

| Concept | Meaning | Stored as |
|---|---|---|
| AI provider cost | What NEROMA pays the provider, in micro-units, from configured prices | `UsageRecord.providerCostMicros` |
| User credit consumption | Credits charged to a user for a call, derived from provider cost and a markup rule | `CreditLedger` debit entry |
| Subscription allowance | Credits granted by a plan each period, expiring at period end | `CreditLedger` grant with `expiresAt` |
| Additional credit purchases | Credits bought separately, not expiring by default | `CreditLedger` grant with purchase reference |

Prices are never in application logic. `parsePriceTable` reads them from configuration (JSON in an environment variable); an unpriced model is recorded as unpriced, never as free.

### Reservation and settlement

```mermaid
sequenceDiagram
  participant O as Orchestrator
  participant C as Cost ledger
  participant P as Provider
  O->>C: reserve(userId, estimateCredits, runId) [atomic]
  alt insufficient balance or budget
    C-->>O: refused
    O-->>O: stop run, no provider call
  else reserved
    C-->>O: reservation id
    O->>P: call (max_tokens capped)
    P-->>O: reply + usage (or error)
    O->>C: settle(reservation, actualCredits) or release on error
  end
```

Rules:

1. **Reserve before the call.** The reservation is an atomic conditional update (`UPDATE ... SET balance = balance - n WHERE balance >= n`), the same claim pattern used by the OTP code. Two parallel requests cannot both spend the same balance.
2. **Settle after the call** with real usage when the provider returns it. If it does not, settle with the conservative estimate from `ai-cost.ts`.
3. **Release on failure.** Any error before a successful reply releases the reservation. A crash leaves the reservation open; a sweeper releases reservations older than the lease window.
4. **Budgets.** Per user per day and per month, and per project per month. Checked inside the reservation transaction against usage totals.
5. **Project tracking.** Each `UsageRecord` has a nullable `projectId`, so project totals are a query, not a second counter.
6. **Idempotency.** Each reservation has a key (`runId` plus step number), so a retried request cannot double-charge.

### Current state

- Implemented: input budget, output cap, response size limit, provider kill switch, DB-backed per-user request rate limit, and pure cost functions (tested).
- Not implemented: per-user token usage records, credit balances, reservations, settlements, budgets, project totals, and history. These need the schema in `DATABASE_CHANGE_PROPOSAL.md`.
- Billing is not activated. No user is charged.

---

## 9. Persistence model

| Entity | Status | Source |
|---|---|---|
| Application (project) | Exists as `Project` | Reuse |
| Project files | Exists as `ProjectFile` | Reuse |
| File versions | Exists as `ProjectVersion` with full snapshot | Reuse now; migrate to per-file versions (proposed) |
| Conversation and messages | Exists | Reuse; attach `runId` later |
| Rate limit events | Exists as `RateLimitEvent` | Reuse |
| Specification, plan, tasks | Missing | Proposed |
| Agent runs and steps | Missing | Proposed |
| Tool calls | Missing | Proposed |
| Validation results | Missing | Proposed |
| Usage records and credit ledger | Missing | Proposed |
| Preview sessions | Missing | Proposed |
| Execution errors | Missing (only logs) | Proposed as `RunEvent` |

Schema changes are listed in `DATABASE_CHANGE_PROPOSAL.md`. None is applied.

---

## 10. API contracts

### Existing (verified)

| Method and path | Auth | Result |
|---|---|---|
| `POST /api/chat` | Session | `200 { reply, saved? }`; `400`, `401`, `404`, `429`, `502`, `503` |
| `GET/PUT /api/projects/[id]/files` | Session; viewer read, editor write | `{ files }`; `{ changed, version }` |
| `GET /api/projects/[id]/versions` | Viewer | version list |
| `POST /api/projects/[id]/versions/[n]/restore` | Editor | restored version |
| `POST /api/conversations`, `GET/DELETE /api/conversations/[id]` | Session, owner | conversation |

### Proposed (not built)

All proposed routes require a session and project access. Errors follow the existing `{ error, message }` shape and status codes.

| Method and path | Purpose | Notes |
|---|---|---|
| `POST /api/projects/[id]/runs` | Start a run from a user message | Body: `{ message, mode: "build" or "change" }`. Returns `202 { runId }`. Reserves budget first. |
| `GET /api/runs/[runId]` | Status, stage, pending questions, last validation | Viewer on the project |
| `GET /api/runs/[runId]/events` | Server-sent events: stage, tool call, validation, cost | Last-Event-ID resume |
| `POST /api/runs/[runId]/answers` | Answer clarifying questions | Only in `awaiting_user` |
| `POST /api/runs/[runId]/approve` | Approve spec or plan | Only at the matching stage |
| `POST /api/runs/[runId]/cancel` | Request cancellation | Idempotent |
| `POST /api/projects/[id]/previews` | Start a preview for a version | Returns preview URL and state |
| `DELETE /api/previews/[id]` | Stop a preview | Idempotent |
| `GET /api/usage` | Credit balance, budgets, recent usage | Owner only |

Streaming: provider streaming is **not verified** for TARS or AvalAI. Until it is, the events endpoint emits stage-level events only, and chat stays non-streaming.

---

## 11. Failure handling

| Failure | Behaviour |
|---|---|
| Provider timeout (25 s) | Fallback to the next provider; if all fail, release reservation, return 502 |
| Provider HTTP error | Same as timeout |
| Provider reply too large | Treated as provider error |
| Budget exhausted | Stop before the call; run `failed` with reason `budget`; no charge |
| Invalid model output (not JSON when JSON required) | One retry with a corrective message, then fail the step |
| Tool error | Returned to the model as a labelled error; counts toward the tool-call limit |
| Validation fails after 3 repair rounds | Run `failed`; live project unchanged; errors shown |
| Sandbox timeout or crash | Validation result `error` with reason; counts as a failed check |
| Database error | Route returns 503 with generic message; the run is retried from its last committed step |
| Worker restart | Lease expiry marks the run failed; reservations released; draft discarded |
| User cancels | No new step starts; open reservation settled with usage so far |

---

## 12. Open risks

1. Provider support for `max_tokens`, JSON output, streaming, and tool calling is **not verified** from the provider documentation.
2. Sandbox infrastructure: the preferred target needs an environment outside the Liara web process. Not chosen yet.
3. Writable temporary storage on Liara is **not verified**.
4. Token estimates are conservative (characters / 2) and may reserve more credit than needed; settlement corrects this, but the user may see temporary holds.
5. Price configuration must be maintained by an operator; wrong prices produce wrong costs.
