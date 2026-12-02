# Technical Baseline

Snapshot of the Neroma repository at the start of the stabilization phase. It records the facts; it does not propose features.

- Branch: `foundation/stabilization`, created from `main` at commit `4ba16be`.
- `dev` is 14 commits behind `main` and was not used as a base.
- Production (Liara app `neroma`) was not changed.

## 1. Current architecture

- **Framework:** Next.js 16.4.6 (App Router), React 19.3.0, TypeScript (strict), Tailwind CSS 4.3.3 via PostCSS. Most styling is hand-written CSS in `src/app/**/*.css` and `globals.css`.
- **Output:** `output: "standalone"` in `next.config.ts`. `npm start` runs `scripts/start.mjs`, which starts `.next/standalone/server.js`. `npm run build` also copies static assets (`scripts/copy-static.mjs`), because the runtime filesystem is read-only.
- **Hosting:** Liara (node platform, port 3000, build location `germany`) via `liara.json`. There is no automatic deploy from GitHub; deploys are run manually with the Liara CLI.
- **State:** None on the server. Projects, chat history, and the message counter live in browser `localStorage`. There is no database.
- **External calls:** `/api/chat` calls TARS, then falls back to AvalAI. Keys come from environment variables.
- **Auth:** None. The phone entry page (`/auth`) shows a form and accepts any code. Nothing is verified server-side.

## 2. Folder structure

```
.github/workflows/ci.yml     CI: lint and build on PR to main and push to main/dev/foundation/**
prisma/seed.ts               Stub for the skills seed (logs only, no Prisma installed)
public/                      Static files, manifest.webmanifest, sw.js (PWA)
scripts/                     copy-static.mjs (build), start.mjs (runtime)
src/app/                     Routes (see section 3); global CSS; layout.tsx
src/components/              Shared UI; dashboard/ and studio/ subfolders
src/lib/                     Helpers: crypto, security-audit, inspect-tagger, preview-bridge,
                             projects (localStorage), studio (sample files), skills-registry, templates
```

## 3. Main routes

Pages:

| Route | Purpose | Status |
|---|---|---|
| `/` | Marketing home | Static |
| `/auth` | Phone entry + code step | UI only, no verification |
| `/dashboard` | Project list and prompt box | Uses localStorage |
| `/studio` | Studio sample project | Sample files only |
| `/studio/[id]` | Per-project studio | Loads name and first reply from localStorage |
| `/studio/new` | Creates an empty project and redirects | localStorage |
| `/studio/chat` | Chat history in the browser | Calls `/api/chat` |
| `/studio/crm` | Sample users, orders, tickets | Demo data |
| `/studio/connections` | GitHub push form, Liara config preview | Calls `/api/connections/github` |
| `/studio/billing` | Balance (zero), disabled packs, sample usage | Demo data |
| `/studio/account`, `/studio/support` | Forms | Local state only |
| `/mobile` | Mobile tab shell | Projects, health, CRM link, quick note |
| `/product`, `/pricing`, `/templates`, `/guides`, `/trust` | Marketing pages | Static |

API routes:

| Route | Method | Purpose |
|---|---|---|
| `/api/chat` | POST | Proxy to TARS with AvalAI fallback. No auth, no quota, no rate limit |
| `/api/health` | GET | Reports which env vars are set (booleans only) |
| `/api/security/audit` | POST | Pattern scan of submitted files |
| `/api/connections/github` | POST | Pushes files via GitHub Contents API; token used per request, not stored |

Important: `/api/chat` and `/api/connections/github` accept requests from anyone. That's a cost and abuse risk for the AI proxy.

## 4. Build and lint status

Measured on `main` at `4ba16be`, with `npm ci` from the lockfile (Node 22.18.0, Windows).

- **`npm ci`:** success, 361 packages.
- **`npm run build`:** **success** (exit 0). All 22 routes compiled. TypeScript check passed.
- **`npm run lint`:** **fails** with 10 errors and 5 warnings.

Lint details:

| Severity | Count | Rule | Location |
|---|---|---|---|
| error | 8 | `react-hooks/set-state-in-effect` | `dashboard/page.tsx:58`, `mobile/page.tsx:31`, `studio/chat/page.tsx:27`, `studio/connections/page.tsx:25`, `Header.tsx:20`, `DashNav.tsx:53`, `Studio.tsx:190,199`, `StudioNav.tsx:25` |
| error | 1 | `@next/next/no-html-link-for-pages` | `mobile/page.tsx:94` |
| warning | 1 | `@next/next/no-page-custom-font` | `layout.tsx:24` |
| warning | 1 | `@typescript-eslint/no-unused-vars` | `DashNav.tsx:7` (`IcUser`) |
| warning | 2 | `@next/next/no-location-assign-relative-destination` | `DashNav.tsx:70`, `Studio.tsx:511` |
| warning | 1 | unused `eslint-disable` directive | `Studio.tsx:225` |

Nothing was fixed in this phase. The lint errors are in client code that reads `localStorage` inside `useEffect`. Fixing them changes behavior, so that belongs in stabilization work with tests.

## 5. CI status

- Workflow added: `.github/workflows/ci.yml`. It runs `npm ci`, `npm run lint`, and `npm run build` on Node 22.
- It has no secrets and no environment values, and never deploys.
- **Not yet verified on GitHub Actions.** The workflow is committed on the branch; its first run will show the real result. Lint is expected to fail until the errors above are fixed, so the job will be red at first.
- No test files exist. `npm test` is not defined.

## 6. Dependencies

Runtime: `next`, `react`, `react-dom`.

Dev: `tailwindcss`, `@tailwindcss/postcss`, `@tailwindcss/turbopack`, `eslint`, `eslint-config-next`, TypeScript and type packages.

Observations:
- `@tailwindcss/turbopack` is listed but not referenced in config or source. It is probably unnecessary.
- Tailwind is used only lightly (a few utility classes, e.g., in the inspect helpers and `shrink-0`/`h-6` style snippets). Most styling is custom CSS.
- `eslint@9.39.5` is reported as deprecated by npm.
- No Prisma, no database client, and no payment or auth library are installed. Earlier request text mentioned these; they were not added.
- Lockfile is present (`package-lock.json`).

## 7. Environment variables (names only)

Read by code: `TARS_API_KEY`, `AVALAI_API_KEY`, `JWT_SECRET`, `ENCRYPTION_KEY`, `DATABASE_URL`, `HOSTNAME`.

- `HOSTNAME` is set by the runtime (Node/Liara); it is not a secret.
- `DATABASE_URL` is read only by `/api/health`. No database client exists.
- `JWT_SECRET` is checked by `/api/health` but not used anywhere else.

`.env.example` lists all five names with empty values. `.gitignore` ignores `.env*` except `.env.example`.

## 8. Technical and security risks

1. **No authentication.** `/auth` accepts any code. `/api/chat`, `/api/connections/github`, and `/api/security/audit` have no session check.
2. **Open AI proxy.** `/api/chat` has no auth, quota, or rate limit. Anyone who finds the URL can spend the TARS/AvalAI budget.
3. **Token handling in the browser.** `/studio/connections` sends a GitHub token from the browser to the server for one request. The token is not stored, but it does pass through the page, and users may paste it into the wrong field.
4. **Stored data is browser-only.** Projects and chat history live in `localStorage`. They are lost when the browser profile is cleared and are not shared across devices.
5. **Demo data shown as real.** CRM, billing, and usage tables show sample numbers. The copy says "نمایشی", but the UI looks real.
6. **Lint errors in production code.** Eight `setState` calls inside effects can cause extra renders and hydration issues.
7. **Runtime env validation is shallow.** `/api/health` reports booleans but does not check that values are well formed.
8. **Git history.** A scan of all commits found no matches for GitHub tokens (`ghp_`, `github_pat_`), OpenAI-style keys (`sk-…`), AWS access keys, private key blocks, or assigned literal secrets. A positive control in the same scan matched the literal text of a pattern in our own code, so the scan works. No `.env` file has ever been committed.
9. **Secrets pasted in chat.** Two GitHub tokens (`github_pat_…` and `ghp_…`) were pasted into this conversation. They were not committed to git, but they remain valid until revoked. **They must be revoked by the account owner.**
10. **Liara auth file.** A local Liara credential file exists under the user's home directory. It is outside the repository and was not read or copied.

## 9. Problems to resolve in stage one

1. Fix the 10 lint errors and 5 warnings, then make CI green.
2. Decide on authentication and implement it server-side before any user data is stored.
3. Add a database (Prisma or similar) and move projects, users, and tokens out of `localStorage`. Encrypt stored tokens with `src/lib/crypto.ts`.
4. Add auth and rate limiting to `/api/chat` and the connection routes.
5. Remove or clearly label demo data in CRM, billing, and support.
6. Add a test runner and first tests for `security-audit.ts`, `inspect-tagger.ts`, and `crypto.ts`.
7. Remove the unused `@tailwindcss/turbopack` dependency after confirming it is unused.
8. Revoke the two GitHub tokens that were pasted into chat.
