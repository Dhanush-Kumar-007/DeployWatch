# COPILOT_PHASE_PROMPTS — Part 1 (Phases 0–3)

Phases covered here: **0 Scaffolding · 1 Express setup · 2 Mongoose models · 3 Authentication & JWT**
Part 2 (4–6): Projects, Deployments, Incidents · Part 3 (7–9): Frontend, Integration, Dashboard/Analytics · Part 4 (10–11): Testing/Debugging, README/Docs.

---

## How to Use These Prompts (Copilot Free + VS Code)

| Step | Action |
|---|---|
| 1 | Open the **repo root** (`deploywatch/`) in VS Code. Use Copilot Chat in **Agent mode** if your plan/VS Code version offers it; otherwise use Edit mode and approve each file. |
| 2 | **One phase = one fresh chat.** Start a new chat, paste the whole prompt (the fenced block), send. A fresh chat keeps context small, which matters on the Free tier. |
| 3 | Never paste two phases together. Never start phase N+1 before phase N's checkpoint is committed and tagged. |
| 4 | When Copilot finishes, **run the verification commands yourself** and read `git diff`. A Copilot summary is not evidence. |
| 5 | If Copilot stops midway (quota, length, timeout): open a new chat, paste the **same prompt**, and add one line at the top: `Some work from this phase already exists. Inspect it and complete only what is missing.` |
| 6 | If a fix needs more than 2 follow-up requests, stop and debug manually (or ask ChatGPT / me) rather than burning quota. |
| 7 | Free-tier chat/agent requests are capped per month; check your remaining quota before starting. Budget roughly **1 request per phase + 2 for fixes**. |

Every prompt below already embeds the 7-step workflow and the global rules, so each is self-contained.

**Naming conventions used in all prompts (locked here, do not drift):**
- Reference fields end in `Id` (`ownerId`, `projectId`, `deploymentId`, `actorId`, `triggeredById`, `reportedById`, `assigneeId`, `userId`).
- API/JSON exposes `id` (string), never `_id` or `__v`.
- Success envelope `{ success: true, data, meta? }`; error envelope `{ success: false, error: { code, message, details? } }`.
- Error codes: `VALIDATION_ERROR` 400 · `UNAUTHENTICATED` 401 · `TOKEN_EXPIRED` 401 · `FORBIDDEN` 403 · `NOT_FOUND` 404 · `CONFLICT` 409 · `INVALID_STATE_TRANSITION` 422 · `RATE_LIMITED` 429 · `INTERNAL_ERROR` 500.

**Deviations from SYSTEM_ARCHITECTURE.md introduced here (I will reconcile that file later):**
1. `server/jest.config.js` instead of `jest.config.ts` (the `.ts` form needs an extra `ts-node` dependency).
2. Client keeps the Vite/shadcn default `src/index.css` (no `styles/` folder).
3. Validated query params are exposed as `req.validatedQuery` because Express 5 makes `req.query` read-only.

---

# PHASE 0 — Project Scaffolding

**Objective:** Create the empty, runnable skeleton of the monorepo: root files, `server/` (TypeScript + Jest tooling only), `client/` (Vite + React + TS + Tailwind + shadcn/ui + Router), and the Copilot instruction file that governs every later phase.

**Dependencies installed in this phase**

| Where | Packages |
|---|---|
| server (dev) | `typescript`, `tsx`, `@types/node`, `jest`, `ts-jest`, `@types/jest`, `supertest`, `@types/supertest` |
| client | Vite React-TS template defaults, `react-router-dom`, `axios`, `recharts`, Tailwind CSS + shadcn/ui (via the official shadcn Vite setup), `@types/node` (dev, only if the shadcn setup requires it) |

**Exact expected files**
```
deploywatch/
├── .gitignore
├── README.md                          (stub)
├── .github/copilot-instructions.md
├── docs/.gitkeep
├── server/
│   ├── package.json
│   ├── tsconfig.json                  (includes src + tests; used by IDE, jest, typecheck)
│   ├── tsconfig.build.json            (includes src only; used by build)
│   ├── jest.config.js
│   ├── .env.example
│   ├── src/…  (empty folders with .gitkeep, see prompt)
│   └── tests/smoke.test.ts            (temporary; deleted in Phase 1)
└── client/
    ├── package.json, vite.config.ts, tsconfig*.json, components.json, index.html, .env.example
    └── src/
        ├── main.tsx, App.tsx, index.css
        ├── pages/dashboard/DashboardPage.tsx      (temporary placeholder)
        ├── components/ui/{button,card,input,label}.tsx   (shadcn-generated)
        ├── lib/utils.ts                           (shadcn-generated)
        └── api, context, hooks, types, components/{layout,common,projects,deployments,incidents,analytics,routing}  (.gitkeep)
```

## Copilot Prompt — Phase 0

````
ROLE
You are implementing PHASE 0 (Project scaffolding) of DeployWatch, a MERN + TypeScript deployment and incident management platform. Implement ONLY this phase. Do not build routes, models, services, auth, or real UI. This phase produces a runnable skeleton and nothing else.

WORKFLOW — follow these 7 steps in order and label each one in your reply:
1. READ INSTRUCTIONS — open .github/copilot-instructions.md and README.md if they exist and obey them. They will not exist in this phase: say so, then create them as specified below.
2. INSPECT — list what already exists at the repo root, in client/ and in server/. Tell me what exists and what is missing. Never overwrite an existing file without telling me. Never delete anything.
3. PLAN — before editing, list: files to create, packages to install, commands to run. Then continue without waiting for me.
4. IMPLEMENT — only what this prompt lists.
5. RUN — execute the verification commands at the end and show real output.
6. FIX — fix errors caused by your own work (max 3 attempts per error). Do not weaken or delete tests to pass. Do not add packages beyond those listed here. If still failing, stop and report the exact error.
7. SUMMARIZE — files created/modified, packages installed, commands run with their ACTUAL results, deviations, and anything you could not verify. Never claim something works unless you ran it.

GLOBAL RULES
- Stack is locked: React, TypeScript, Vite, Tailwind CSS, shadcn/ui, React Router, Axios, Recharts (client); Node.js, Express, TypeScript, MongoDB, Mongoose (server); JWT + bcrypt; Jest + Supertest. Never add PostgreSQL, Prisma, Redux, or any package not listed in this prompt.
- TypeScript strict mode. No `any` (use `unknown` and narrow). No unused code.
- Do not implement features from other phases. No placeholder or mock implementations.

TASK A — Root files
1. .gitignore covering: node_modules, dist, build, coverage, .env, .env.*.local, *.log, .DS_Store, .vscode/* except extensions.json, *.tsbuildinfo. Do NOT ignore .env.example.
2. README.md stub: project title, a 2-line description (deployment and incident tracking platform), a "Status: under construction" line, and a note that full setup instructions arrive in the final phase.
3. docs/.gitkeep.

TASK B — server/ scaffold (tooling only)
1. Create server/package.json (name "deploywatch-server", private, "main": "dist/server.js"). Install ONLY the dev packages listed above.
2. tsconfig.json: strict true, target ES2022, module commonjs, moduleResolution node, esModuleInterop true, skipLibCheck true, forceConsistentCasingInFileNames true, resolveJsonModule true, outDir dist, rootDir ".", include ["src", "tests"].
3. tsconfig.build.json: extends ./tsconfig.json, rootDir "src", include ["src"], exclude ["tests"].
4. jest.config.js (plain JavaScript, NOT TypeScript): preset ts-jest, testEnvironment node, roots ["<rootDir>/tests"], testMatch ["**/*.test.ts"], clearMocks true, collectCoverageFrom ["src/**/*.ts", "!src/server.ts", "!src/scripts/**"].
5. npm scripts: dev = "tsx watch src/server.ts"; build = "tsc -p tsconfig.build.json"; start = "node dist/server.js"; typecheck = "tsc --noEmit"; test = "jest --runInBand"; test:coverage = "jest --runInBand --coverage".
6. Create these empty folders, each containing a .gitkeep:
   src/config, src/common/errors, src/common/middleware, src/common/utils, src/common/constants, src/common/types,
   src/modules/auth, src/modules/users, src/modules/projects, src/modules/deployments, src/modules/incidents, src/modules/activity, src/modules/analytics, src/modules/dashboard,
   src/routes, src/scripts, tests/setup
7. tests/smoke.test.ts: one trivial test (it asserts true === true) that proves Jest + ts-jest work. Add a comment that it is deleted in Phase 1.
8. .env.example with exactly these keys and safe placeholder values:
   NODE_ENV=development, PORT=5000, MONGODB_URI=mongodb://127.0.0.1:27017/deploywatch,
   JWT_ACCESS_SECRET=replace-with-a-random-string-of-at-least-32-characters,
   JWT_REFRESH_SECRET=replace-with-a-different-random-string-of-32-chars-min,
   JWT_ACCESS_EXPIRES_IN=15m, JWT_REFRESH_EXPIRES_IN=7d, CLIENT_ORIGIN=http://localhost:5173, BCRYPT_SALT_ROUNDS=12
   Do NOT create a real .env file.

TASK C — client/ scaffold
1. Create the app with the official Vite React + TypeScript template into client/ (non-interactive flags if available). Use whatever current stable React/Vite versions the template installs.
2. Install react-router-dom, axios, recharts.
3. Set up Tailwind CSS and shadcn/ui following the CURRENT official shadcn/ui documentation for Vite (do not rely on memory; follow the docs for the versions that get installed). Configure the "@" path alias to ./src in BOTH vite.config.ts and the tsconfig files that Vite generates (tsconfig.json / tsconfig.app.json). Choose the neutral base color and the default style.
4. Add ONLY these shadcn components now: button, card, input, label.
5. Remove the Vite demo content (App.css, assets/react.svg, demo markup). Keep src/index.css as the Tailwind/shadcn entry (do not create a styles/ folder).
6. Create the empty folders (each with .gitkeep): src/api, src/context, src/hooks, src/types, src/components/layout, src/components/common, src/components/projects, src/components/deployments, src/components/incidents, src/components/analytics, src/components/routing, src/pages.
7. src/pages/dashboard/DashboardPage.tsx: a temporary placeholder that renders a shadcn Card titled "DeployWatch" with the text "Scaffold OK" and a Button. Mark it with a comment: replaced in Phase 7.
8. main.tsx wraps <App /> in BrowserRouter. App.tsx defines Routes with a single route "/" rendering DashboardPage.
9. vite.config.ts: dev server port 5173 and a proxy so that requests starting with /api go to http://localhost:5000.
10. client/.env.example containing VITE_API_BASE_URL=/api/v1.

TASK D — .github/copilot-instructions.md
Write a concise file (max ~90 lines) that every later Copilot session must follow. It must contain these sections:
- Project summary (DeployWatch: deployments, incidents, project health; MERN + TypeScript).
- Locked stack (exact list from GLOBAL RULES) and "never add PostgreSQL/Prisma/Redux or unlisted packages without asking".
- Repo layout (client/, server/, docs/) and the backend structure: server/src/{config,common/{errors,middleware,utils,constants,types},modules/<feature>/{<feature>.routes.ts,<feature>.controller.ts,<feature>.service.ts,<feature>.schema.ts,<feature>.model.ts},routes,scripts} and tests in server/tests.
- Layer rules: routes -> controllers -> services -> models; controllers are thin (no business logic, no Mongoose); services never touch req/res; modules talk to each other only through service functions; validation with Zod via a validate middleware; async handlers wrapped with asyncHandler; errors thrown as AppError and handled by one error middleware.
- API conventions: prefix /api/v1; success envelope { success: true, data, meta? }; error envelope { success: false, error: { code, message, details? } }; JSON exposes `id` not `_id`; reference fields end in `Id`; pagination query page/limit (default 10, max 50) returning meta { page, limit, total, totalPages }.
- Error codes list: VALIDATION_ERROR 400, UNAUTHENTICATED 401, TOKEN_EXPIRED 401, FORBIDDEN 403, NOT_FOUND 404, CONFLICT 409, INVALID_STATE_TRANSITION 422, RATE_LIMITED 429, INTERNAL_ERROR 500.
- Frontend layers: pages -> components -> hooks -> api services -> axiosInstance; components never import axios; every data view handles loading, error, empty and success states.
- Code quality: strict TS, no `any`, small focused files, no secrets in code, comments only where logic is non-obvious.
- Working agreement: implement one phase at a time; follow the 7-step workflow (read instructions, inspect, plan, implement, run, fix, summarize); never claim completion without running the commands; never weaken tests to make them pass; never add unlisted dependencies; tell me when a prompt conflicts with these instructions.

VERIFICATION COMMANDS (run them and show output)
  cd server && npm run typecheck
  cd server && npm test
  cd client && npm run build
  cd client && npm run lint
  git status   (confirm node_modules and .env are not listed as untracked)
Then start "cd client && npm run dev" briefly to confirm it boots (report the local URL), and stop it.

DO NOT: create any Express code, any Mongoose code, any API client code, any extra shadcn components, or any real .env file.
````

**Required functionality:** repo skeleton exists; both packages install cleanly; Jest runs; client builds and renders the placeholder with Tailwind + shadcn styling; instructions file exists.

**Acceptance criteria**
- [ ] `server`: `npm run typecheck` exits 0; `npm test` → 1 suite, 1 test passed.
- [ ] `client`: `npm run build` exits 0 with no TypeScript errors; `npm run lint` shows 0 errors.
- [ ] `npm run dev` in `client/` serves a page at `http://localhost:5173` showing a styled card ("Scaffold OK") and a styled button.
- [ ] `@/` imports resolve in the editor and in the build.
- [ ] `.github/copilot-instructions.md` exists and contains every section listed in Task D.
- [ ] No `.env`, no `node_modules` tracked by git. No packages outside the Phase 0 table were installed (check both `package.json` files).

**Commands to run (yourself)**
```
cd server && npm install && npm run typecheck && npm test
cd ../client && npm install && npm run build && npm run lint && npm run dev
git status
```

**Expected results:** server tests `Test Suites: 1 passed, Tests: 1 passed`; client build ends with `built in …s`; browser shows the card.

**Common errors and troubleshooting**
| Symptom | Likely cause / fix |
|---|---|
| `Cannot find module '@/...'` or red squiggles on `@/` | Alias must exist in **both** `vite.config.ts` and the tsconfig that Vite uses for the app (`tsconfig.app.json`, plus a root `tsconfig.json` `paths` entry if shadcn's docs require it). Restart the TS server in VS Code. |
| Tailwind classes have no effect | Entry CSS must contain the Tailwind import/directives from the official docs, the Tailwind Vite plugin (or PostCSS config, depending on the installed version) must be registered, and the dev server must be restarted. |
| `path` or `__dirname` TS errors in `vite.config.ts` | Install `@types/node` in `client` (dev) — allowed in this phase. |
| shadcn CLI prompts hang | Run the init command in your own terminal and answer: TypeScript yes, neutral base color, default style; then ask Copilot to continue from Task C step 4. |
| `Cannot find name 'describe' / 'it'` in the server test | `@types/jest` missing or tsconfig has a restrictive `types` array. |
| npm peer-dependency (ERESOLVE) errors with React | Do **not** force installs blindly. Report the error; use `--legacy-peer-deps` only if the shadcn docs for your versions say so. |
| `node` version errors | Use Node 20 LTS or newer (`node -v`). |

**Git commit checkpoint**
```
git init            # only if the repo is not initialised
git add -A
git commit -m "chore: scaffold client and server (phase 0)"
git tag phase-0
```

---

# PHASE 1 — Express Backend Setup

**Objective:** A production-shaped Express application skeleton with validated config, security middleware, a consistent error model, shared utilities, a health endpoint, and the first real tests. No database yet.

**Dependencies installed in this phase**

| Where | Packages |
|---|---|
| server (runtime) | `express`, `helmet`, `cors`, `cookie-parser`, `dotenv`, `express-rate-limit`, `morgan`, `zod` |
| server (dev) | `@types/express`, `@types/cors`, `@types/cookie-parser`, `@types/morgan` |

**API endpoints:** `GET /api/v1/health` (public).
**Database changes:** none.

**Exact expected files** (all under `server/`)
```
src/config/env.ts
src/common/errors/AppError.ts
src/common/errors/errorCodes.ts
src/common/utils/asyncHandler.ts
src/common/utils/apiResponse.ts
src/common/utils/pagination.ts
src/common/middleware/requestId.ts
src/common/middleware/validate.ts
src/common/middleware/sanitize.ts
src/common/middleware/rateLimiter.ts
src/common/middleware/notFound.ts
src/common/middleware/errorHandler.ts
src/common/types/express.d.ts
src/routes/health.routes.ts
src/routes/index.ts
src/app.ts
src/server.ts
tests/setup/env.ts
tests/health.test.ts
tests/errorHandling.test.ts
tests/pagination.test.ts
tests/validate.test.ts
tests/sanitize.test.ts
```
Modified: `package.json` (deps), `jest.config.js` (add `setupFiles: ["<rootDir>/tests/setup/env.ts"]`).
Deleted: `tests/smoke.test.ts`.

## Copilot Prompt — Phase 1

````
ROLE
You are implementing PHASE 1 (Express backend setup) of DeployWatch, a MERN + TypeScript deployment and incident management platform. Implement ONLY this phase: the Express application foundation in server/. No database, no Mongoose, no authentication, no business modules.

WORKFLOW — follow these 7 steps in order and label each one in your reply:
1. READ INSTRUCTIONS — open .github/copilot-instructions.md and README.md and obey them. If this prompt conflicts with them, stop and tell me.
2. INSPECT — list what already exists in server/ (src, tests, configs, package.json). Tell me what exists and what is missing. Never overwrite an existing file without telling me.
3. PLAN — before editing, list: files to create, files to modify, files to delete, packages to install, commands to run. Then continue without waiting for me.
4. IMPLEMENT — only this phase.
5. RUN — execute the verification commands at the end and show real output (suite and test counts).
6. FIX — fix errors caused by your own work (max 3 attempts per error). Never weaken or delete tests to make them pass. Never add packages beyond those listed. If still failing, stop and report the exact error.
7. SUMMARIZE — files created/modified/deleted, packages installed, commands run with ACTUAL results, deviations, and what you could not verify. Never claim something works unless you ran it.

GLOBAL RULES
- Stack is locked (React/TS/Vite/Tailwind/shadcn/Router/Axios/Recharts; Node/Express/TS/MongoDB/Mongoose; JWT+bcrypt; Jest+Supertest). Never add PostgreSQL, Prisma, Redux, or packages not listed in this prompt.
- TypeScript strict; no `any` (use `unknown` and narrow); no unused code.
- Layering: routes -> controllers -> services -> models. Controllers hold no business logic and no Mongoose calls. Services never touch req/res.
- Envelopes: success { success: true, data, meta? }; error { success: false, error: { code, message, details? } }.
- Do not implement features from other phases. No placeholders or mocks for this phase's features.

INSTALL
Runtime: express, helmet, cors, cookie-parser, dotenv, express-rate-limit, morgan, zod.
Dev: @types/express, @types/cors, @types/cookie-parser, @types/morgan.
After installing, check the installed MAJOR versions of express and zod and write code against THEIR documented APIs (not memory). Important: if Express is v5, req.query is read-only and cannot be reassigned, and async errors propagate automatically (we still use asyncHandler for explicitness). Use plain app.use() for the 404 handler (no wildcard route strings).

TASKS
1. config/env.ts — load dotenv, validate process.env with a Zod schema, export a typed immutable `env` object. Variables: NODE_ENV (development|test|production, default development), PORT (number, default 5000), MONGODB_URI (non-empty string), JWT_ACCESS_SECRET and JWT_REFRESH_SECRET (min 32 chars each, and they must differ), JWT_ACCESS_EXPIRES_IN (default "15m"), JWT_REFRESH_EXPIRES_IN (default "7d"), CLIENT_ORIGIN (valid URL), BCRYPT_SALT_ROUNDS (number 4–15, default 12). On invalid config: print a readable list of the problems and exit the process with code 1, EXCEPT when NODE_ENV is "test", where it must throw an Error instead (so tests do not kill Jest).
2. common/errors — AppError class (statusCode, code, message, optional details, isOperational=true) plus errorCodes.ts exporting the nine error codes as a const object and a type. Provide small static helpers or factory functions for the common cases (badRequest/validation, unauthenticated, tokenExpired, forbidden, notFound, conflict, invalidTransition) so services can throw them in one line.
3. common/utils/asyncHandler.ts — wraps an async route handler and forwards rejections to next().
4. common/utils/apiResponse.ts — sendSuccess(res, data, statusCode = 200, meta?) producing the success envelope.
5. common/utils/pagination.ts — parsePagination(query) -> { page, limit, skip } with defaults page 1, limit 10, clamped (page >= 1, limit between 1 and 50, non-numeric input falls back to defaults); buildMeta(total, page, limit) -> { page, limit, total, totalPages } (totalPages is at least 0, computed with ceil).
6. common/middleware/requestId.ts — assigns req.id (crypto.randomUUID) and sets the X-Request-Id response header.
7. common/middleware/validate.ts — validate({ body?, query?, params? }) taking Zod schemas. On success: replace req.body and req.params with the parsed values, and store parsed query on req.validatedQuery (never assign to req.query). On failure: respond through the error pipeline with a 400 VALIDATION_ERROR whose details is an array of { path: string (dot-joined), message: string } built from the Zod issues.
8. common/middleware/sanitize.ts — recursively removes keys that start with "$" or contain "." from req.body (NoSQL operator injection defence). Query strings are protected by Zod validation instead; params are plain strings.
9. common/middleware/rateLimiter.ts — createRateLimiter({ windowMs, max }) using express-rate-limit with standard headers, returning the 429 RATE_LIMITED error envelope; the limiter must be skipped entirely when NODE_ENV is "test".
10. common/middleware/notFound.ts — responds 404 NOT_FOUND with the method and path in the message.
11. common/middleware/errorHandler.ts — the single error middleware. Mapping: AppError -> its own status/code/message/details; malformed JSON body (body-parser error type "entity.parse.failed") -> 400 VALIDATION_ERROR "Malformed JSON body"; Mongoose ValidationError -> 400 VALIDATION_ERROR with per-field details; Mongoose CastError -> 400 VALIDATION_ERROR; MongoDB duplicate key (error code 11000) -> 409 CONFLICT; anything else -> 500 INTERNAL_ERROR with the generic message "Internal server error" in production and the real message otherwise. Log unexpected errors once (never log passwords or tokens). Never leak stack traces in responses. (Mongoose is not installed yet: detect those errors by their `name` / `code` properties using safe narrowing, WITHOUT importing mongoose.)
12. common/types/express.d.ts — augment Express Request with: id: string; validatedQuery?: unknown. (A `user` field is added in Phase 3.)
13. routes/health.routes.ts — GET /health returns data { status: "ok", uptime (seconds), timestamp (ISO string) } using sendSuccess. routes/index.ts — an Express Router that mounts health routes (more modules are mounted in later phases).
14. app.ts — export createApp(): Express. Middleware order: requestId, helmet, cors({ origin: env.CLIENT_ORIGIN, credentials: true }), express.json({ limit: "10kb" }), cookieParser, morgan("dev") only when NODE_ENV is "development", sanitize, then router at /api/v1, then notFound, then errorHandler. createApp must NOT call listen.
15. server.ts — import createApp and env, listen on env.PORT, log the URL, and implement graceful shutdown on SIGTERM and SIGINT (stop accepting connections, then exit 0; force exit after 10 seconds). No database connection yet.
16. Tests (use Supertest against createApp(); never import server.ts in tests):
   - tests/setup/env.ts: sets test values for every env variable BEFORE modules load (NODE_ENV=test, PORT=0 or any, MONGODB_URI=mongodb://127.0.0.1:27017/deploywatch_test, two different 32+ char secrets, CLIENT_ORIGIN=http://localhost:5173, BCRYPT_SALT_ROUNDS=4). Register it in jest.config.js via setupFiles.
   - health.test.ts: 200 with success envelope and status "ok"; response has an X-Request-Id header.
   - errorHandling.test.ts: unknown route -> 404 NOT_FOUND envelope; malformed JSON -> 400 VALIDATION_ERROR; an AppError thrown in a handler on a small test-only Express app (built inside the test file with asyncHandler + errorHandler) -> its status/code; an unexpected Error -> 500 INTERNAL_ERROR with no stack trace in the body.
   - pagination.test.ts: defaults; clamping above 50 and below 1; non-numeric input; buildMeta totalPages math (including total 0).
   - validate.test.ts (test-only app): valid body passes and is available parsed; invalid body -> 400 with details paths; invalid query is rejected and valid query is available on req.validatedQuery.
   - sanitize.test.ts: removes "$ne"-style and dotted keys from nested bodies; leaves normal keys intact.
17. Delete tests/smoke.test.ts.

VERIFICATION COMMANDS (run and show output)
  cd server && npm run typecheck
  cd server && npm test
  cd server && npm run build
  cp .env.example .env   (use your OS equivalent; the .env must stay untracked; secrets in .env.example already satisfy the length rule)
  cd server && npm run dev   -> then in another terminal:
     curl http://localhost:5000/api/v1/health
     curl http://localhost:5000/api/v1/nope
     curl -X POST http://localhost:5000/api/v1/health -H "Content-Type: application/json" -d "{bad"
  Stop the dev server afterwards.

DO NOT: install mongoose, bcrypt or jsonwebtoken; create any module folder content; add authentication; connect to MongoDB; touch client/.
````

**Required functionality:** validated env; layered app factory; consistent error and success envelopes; pagination helpers; validation and sanitisation middleware; security headers/CORS/cookies; health endpoint; graceful shutdown.

**Acceptance criteria**
- [ ] `npm run typecheck` and `npm run build` succeed.
- [ ] `npm test`: 5 suites, roughly 14 tests, 0 failures; `smoke.test.ts` is gone.
- [ ] `GET /api/v1/health` → `200 {"success":true,"data":{"status":"ok",…}}`.
- [ ] Unknown route → `404` with `error.code = "NOT_FOUND"`; bad JSON → `400 VALIDATION_ERROR`.
- [ ] Booting with a missing/short secret prints a readable error and exits non-zero (try removing a variable from `.env` once).
- [ ] No `any`; no unlisted packages; no Mongoose import anywhere.
- [ ] `createApp()` never calls `listen`; tests never import `server.ts`.

**Commands to run (yourself):** `cd server && npm run typecheck && npm test && npm run build`, then the three `curl` calls above (on Windows PowerShell use `curl.exe` or Postman/Thunder Client).

**Expected results:** `Test Suites: 5 passed, Tests: ~14 passed`; health returns JSON; 404 and 400 come back in the error envelope.

**Common errors and troubleshooting**
| Symptom | Likely cause / fix |
|---|---|
| `Cannot set property query of #<IncomingMessage> which has only a getter` | Express 5: validate middleware must not assign `req.query`; use `req.validatedQuery`. |
| Jest prints `Jest did not exit one second after the test run` | A test imported `server.ts` or something called `listen`. Tests must use `createApp()` only. |
| Env validation throws inside every test | `tests/setup/env.ts` not registered in `jest.config.js` `setupFiles`, or values violate the schema (secrets under 32 chars or identical). |
| `esModuleInterop` / `import express from "express"` errors | `esModuleInterop: true` must be set in `tsconfig.json` (set in Phase 0). |
| 429 errors in tests | Rate limiter must be skipped when `NODE_ENV === "test"`. |
| `EADDRINUSE: :::5000` | Another process holds the port; change `PORT` in `.env`. |
| Zod error shape differs from what Copilot wrote | Zod v3 vs v4 differences: build `details` from `error.issues` (exists in both) and avoid version-specific helpers. |
| Wildcard route error in `notFound` | Express 5 changed wildcard path syntax; use `app.use(handler)` with no path. |

**Git commit checkpoint**
```
git add -A
git commit -m "feat(server): express app foundation, error model, middleware, health endpoint (phase 1)"
git tag phase-1
```

---

# PHASE 2 — MongoDB and Mongoose Models

**Objective:** Connect the API to MongoDB and define all five Mongoose models with validation, enums, relationships, indexes and a clean JSON shape, verified by model tests that run against an in-memory MongoDB.

**Dependencies installed in this phase**

| Where | Packages |
|---|---|
| server (runtime) | `mongoose` |
| server (dev) | `mongodb-memory-server` |

**API endpoints:** none.

**Database changes (collections and relationships)**
```
User 1 ──< Project.ownerId            User >──< Project.members[].userId
Project 1 ──< Deployment.projectId     Project 1 ──< Incident.projectId
Deployment 1 ──< Incident.deploymentId (optional)
User 1 ──< Deployment.triggeredById    User 1 ──< Incident.reportedById / assigneeId
User 1 ──< ActivityLog.actorId         Project 1 ──< ActivityLog.projectId (optional)
```

**Exact expected files** (under `server/`)
```
src/config/db.ts
src/common/constants/enums.ts
src/common/utils/toJsonTransform.ts
src/modules/users/user.model.ts
src/modules/projects/project.model.ts
src/modules/deployments/deployment.model.ts
src/modules/incidents/incident.model.ts
src/modules/activity/activity.model.ts
tests/setup/mongo-memory.ts
tests/models/user.model.test.ts
tests/models/project.model.test.ts
tests/models/deployment.model.test.ts
tests/models/incident.model.test.ts
tests/models/activity.model.test.ts
```
Modified: `src/server.ts` (connect DB before listening; disconnect on shutdown), `package.json`.

## Copilot Prompt — Phase 2

````
ROLE
You are implementing PHASE 2 (MongoDB and Mongoose models) of DeployWatch, a MERN + TypeScript deployment and incident management platform. Implement ONLY this phase: database connection, enums, five Mongoose models, and model tests. No services, controllers, routes, or authentication logic.

WORKFLOW — follow these 7 steps in order and label each one in your reply:
1. READ INSTRUCTIONS — open .github/copilot-instructions.md and README.md and obey them. If this prompt conflicts with them, stop and tell me.
2. INSPECT — list what already exists in server/src and server/tests (Phase 1 should have produced config/env.ts, common/errors, common/middleware, common/utils, app.ts, server.ts). Tell me what exists and what is missing. If Phase 1 files are missing, stop and tell me. Never overwrite an existing file without telling me.
3. PLAN — before editing, list: files to create, files to modify, packages to install, commands to run. Then continue without waiting for me.
4. IMPLEMENT — only this phase.
5. RUN — execute the verification commands at the end and show real output (suite and test counts).
6. FIX — fix errors caused by your own work (max 3 attempts per error). Never weaken or delete tests to make them pass. Never add packages beyond those listed. If still failing, stop and report the exact error.
7. SUMMARIZE — files created/modified, packages installed, commands run with ACTUAL results, deviations, and what you could not verify. Never claim something works unless you ran it.

GLOBAL RULES
- Stack is locked (React/TS/Vite/Tailwind/shadcn/Router/Axios/Recharts; Node/Express/TS/MongoDB/Mongoose; JWT+bcrypt; Jest+Supertest). Never add PostgreSQL, Prisma, Redux, or packages not listed in this prompt.
- TypeScript strict; no `any`; no unused code.
- Layering: routes -> controllers -> services -> models. Models contain schema, indexes and JSON transform only — no business logic, no imports from services.
- Reference fields end in `Id`. JSON output exposes `id` (string) and never `_id` or `__v`.
- Do not implement features from other phases.

INSTALL
Runtime: mongoose. Dev: mongodb-memory-server. Write code against the installed mongoose version's own typings (use HydratedDocument / InferSchemaType or explicit interfaces — pick ONE approach and use it consistently in all five models).

TASKS
1. common/constants/enums.ts — as-const arrays plus derived union types:
   ROLES = admin, developer, viewer
   ENVIRONMENTS = development, staging, production
   DEPLOYMENT_STATUSES = pending, in_progress, success, failed, rolled_back
   INCIDENT_STATUSES = open, investigating, mitigated, resolved
   INCIDENT_SEVERITIES = low, medium, high, critical
   ACTIVITY_ENTITY_TYPES = user, project, deployment, incident
   ACTIVITY_ACTIONS = user.role_changed, project.created, project.updated, project.archived, project.deleted, project.member_added, project.member_removed, deployment.created, deployment.updated, deployment.status_changed, deployment.deleted, incident.created, incident.updated, incident.status_changed, incident.update_added, incident.deleted
2. common/utils/toJsonTransform.ts — one reusable toJSON transform: rename _id to id (string), delete _id and __v, and convert ObjectId references to strings. Apply it to every schema (toJSON option, virtuals not required).
3. config/db.ts — connectDB(uri: string) and disconnectDB(). Set mongoose strictQuery true, log connection success/failure, throw on failure (do not call process.exit here). Enable autoIndex when NODE_ENV is not "production".
4. Modify server.ts: connect with env.MONGODB_URI BEFORE listening; if the connection fails, log and exit with code 1; on shutdown close the HTTP server, then disconnect from MongoDB.
5. Models (all with timestamps unless stated; use the enums; put each in modules/<name>/<name>.model.ts and export the model plus its TypeScript type):

   USER (collection users)
   - name: string, required, trimmed, 2–50 chars
   - email: string, required, unique, lowercase, trimmed, must look like an email
   - password: string, required, select:false (stores a bcrypt hash; hashing is done in Phase 3 services, NOT in the model)
   - role: enum ROLES, default "developer"
   - isActive: boolean, default true
   - toJSON must also remove `password` if present.
   - Indexes: unique on email.

   PROJECT (collection projects)
   - name: string, required, trimmed, 3–80 chars
   - key: string, required, unique, uppercase, trimmed, matches /^[A-Z][A-Z0-9]{1,9}$/ (2–10 chars)
   - description: string, optional, max 500
   - repositoryUrl: string, optional, must start with http:// or https://
   - ownerId: ObjectId ref "User", required
   - members: array of { userId: ObjectId ref "User" (required), addedAt: Date default now }, with _id disabled on subdocuments; no duplicate userId within a project's members (enforce at schema level with a validator)
   - isArchived: boolean, default false
   - Indexes: unique key; ownerId; members.userId; isArchived.

   DEPLOYMENT (collection deployments)
   - projectId: ObjectId ref "Project", required
   - environment: enum ENVIRONMENTS, required
   - version: string, required, trimmed, 1–50 chars
   - branch: string, trimmed, default "main", max 100
   - commitSha: string, optional, trimmed, matches /^[a-f0-9]{7,40}$/i
   - status: enum DEPLOYMENT_STATUSES, default "pending"
   - triggeredById: ObjectId ref "User", required
   - notes: string, optional, max 1000
   - startedAt: Date, default now
   - finishedAt: Date, optional
   - durationSeconds: number, optional, min 0
   - Indexes: { projectId: 1, startedAt: -1 }; { projectId: 1, environment: 1, status: 1 }; { status: 1, startedAt: -1 }.

   INCIDENT (collection incidents)
   - projectId: ObjectId ref "Project", required
   - deploymentId: ObjectId ref "Deployment", optional
   - title: string, required, trimmed, 5–120 chars
   - description: string, optional, max 2000
   - severity: enum INCIDENT_SEVERITIES, required
   - status: enum INCIDENT_STATUSES, default "open"
   - reportedById: ObjectId ref "User", required
   - assigneeId: ObjectId ref "User", optional
   - updates: array of { message: string (required, 1–1000), status: enum INCIDENT_STATUSES (optional), authorId: ObjectId ref "User" (required), createdAt: Date default now }, _id disabled on subdocuments
   - resolvedAt: Date, optional
   - Indexes: { projectId: 1, status: 1, createdAt: -1 }; { projectId: 1, severity: 1 }; { assigneeId: 1 }; { deploymentId: 1 }.

   ACTIVITYLOG (collection activitylogs) — append-only: timestamps with createdAt only (updatedAt disabled)
   - actorId: ObjectId ref "User", required
   - projectId: ObjectId ref "Project", optional (absent for user-level actions)
   - entityType: enum ACTIVITY_ENTITY_TYPES, required
   - entityId: ObjectId, required
   - action: enum ACTIVITY_ACTIONS, required
   - metadata: Mixed object, optional, default {} (small context such as old/new status)
   - Indexes: { projectId: 1, createdAt: -1 }; { actorId: 1, createdAt: -1 }; { entityType: 1, entityId: 1 }.

6. tests/setup/mongo-memory.ts — export a function useTestDb() that registers Jest hooks: beforeAll starts a MongoMemoryServer and connects mongoose; afterEach deletes all documents from every collection; afterAll disconnects and stops the server. Model tests call useTestDb() at the top. Increase the Jest timeout for this setup (first run downloads a MongoDB binary).
7. Model tests (one file per model, tests/models/*.test.ts). Before index-dependent assertions call await Model.init() so indexes exist. Cover at least:
   - User: valid creation; defaults (role developer, isActive true); email is lowercased and trimmed; duplicate email rejects with duplicate-key error code 11000; invalid email rejected; password absent from query results by default and absent from toJSON; toJSON has id and no _id/__v.
   - Project: valid creation; key uppercased; invalid key format rejected; duplicate key rejected; duplicate member userId rejected; defaults (isArchived false, members empty).
   - Deployment: valid creation; defaults (status pending, branch main, startedAt set); invalid environment and invalid status rejected; invalid commitSha rejected; missing required fields rejected; expected indexes exist (check via the collection's index list).
   - Incident: valid creation; defaults (status open, updates empty); invalid severity rejected; updates subdocument requires message and authorId; deploymentId optional; expected indexes exist.
   - ActivityLog: valid creation; invalid action rejected; metadata defaults to {}; has createdAt and no updatedAt.

VERIFICATION COMMANDS (run and show output)
  cd server && npm run typecheck
  cd server && npm test
  cd server && npm run build
  With a local MongoDB (or an Atlas URI) set in server/.env as MONGODB_URI:
  cd server && npm run dev   -> confirm the log shows a MongoDB connection and the server still answers GET /api/v1/health. Stop it afterwards.

DO NOT: write services, controllers, routes, Zod request schemas, password hashing, JWT code, or seed scripts; do not change Phase 1 behaviour; do not mock Mongoose in tests (use mongodb-memory-server).
````

**Required functionality:** DB lifecycle; five typed models; enums centralised; consistent JSON output; indexes defined; in-memory-DB test harness reusable by every later phase.

**Acceptance criteria**
- [ ] `npm test` → Phase 1 suites plus 5 model suites pass (roughly 14 + 25 tests), 0 failures.
- [ ] `npm run dev` logs a successful MongoDB connection; health endpoint still works.
- [ ] Unique indexes enforced (duplicate email, duplicate project key rejected).
- [ ] No JSON output contains `_id`, `__v`, or `password`.
- [ ] No service/controller/route code appeared. All five models use `*Id` naming exactly as specified.
- [ ] Only `mongoose` and `mongodb-memory-server` were added.

**Commands to run (yourself):** `cd server && npm install && npm run typecheck && npm test`, then start MongoDB locally (or use Atlas) and `npm run dev`.

**Expected results:** `Test Suites: 10 passed` (5 from Phase 1 + 5 new), tests ≈ 40 total; server log line confirming the DB connection.

**Common errors and troubleshooting**
| Symptom | Likely cause / fix |
|---|---|
| First test run hangs or times out downloading Mongo | `mongodb-memory-server` downloads a MongoDB binary once (needs internet, ~100 MB+). Wait for it, raise the Jest timeout, or point it at a local binary with the `MONGOMS_SYSTEM_BINARY` environment variable. If it is blocked on your network, tell me and I will give you a fallback that uses a dedicated local test database. |
| `E11000 duplicate key` assertions never fire | Indexes not built yet: `await Model.init()` before the test, and make sure `autoIndex` is not disabled. |
| `MongooseServerSelectionError` on `npm run dev` | MongoDB isn't running or `MONGODB_URI` is wrong. Start `mongod` or use an Atlas connection string with your IP allow-listed. |
| TypeScript errors about `HydratedDocument` / schema generics | Pick one typing approach for all models; do not mix interface-based and inferred types. |
| `OverwriteModelError` in tests | Model compiled twice; use `models.X || model(...)` pattern only if necessary, or ensure each model file is imported once. |
| Tests leak data between cases | `afterEach` cleanup must iterate over **all** collections, not just one. |
| Open-handle warnings | `afterAll` must disconnect mongoose **and** stop the memory server. |

**Git commit checkpoint**
```
git add -A
git commit -m "feat(server): mongo connection, enums, mongoose models and model tests (phase 2)"
git tag phase-2
```

---

# PHASE 3 — Authentication and JWT

**Objective:** Complete authentication and authorization: registration, login, refresh via httpOnly cookie, logout, current-user, authenticate/authorize middleware, and admin user management, fully tested.

**Dependencies installed in this phase**

| Where | Packages |
|---|---|
| server (runtime) | `bcrypt`, `jsonwebtoken` |
| server (dev) | `@types/bcrypt`, `@types/jsonwebtoken` |

**API endpoints**

| Method | Path | Auth | Body / query | Success | Notable errors |
|---|---|---|---|---|---|
| POST | `/api/v1/auth/register` | public (rate-limited) | `{ name, email, password }` | 201 `{ user, accessToken }` + refresh cookie | 400 validation, 409 email taken |
| POST | `/api/v1/auth/login` | public (rate-limited) | `{ email, password }` | 200 `{ user, accessToken }` + refresh cookie | 400, 401 generic "Invalid email or password" |
| POST | `/api/v1/auth/refresh` | refresh cookie | none | 200 `{ accessToken }` | 401 UNAUTHENTICATED (missing/invalid/expired cookie, inactive or missing user) |
| POST | `/api/v1/auth/logout` | public | none | 200 `{ message }` + cookie cleared | — |
| GET | `/api/v1/auth/me` | access token | — | 200 `{ user }` | 401 UNAUTHENTICATED / TOKEN_EXPIRED |
| GET | `/api/v1/users` | admin | `page, limit, role?, search?` | 200 `[users]` + `meta` | 401, 403 |
| PATCH | `/api/v1/users/:id/role` | admin | `{ role }` | 200 `{ user }` | 400 bad id/role, 403 changing own role, 404 |

**Database changes:** none (uses `User` from Phase 2).

**Exact expected files** (under `server/`)
```
src/common/utils/token.ts
src/common/utils/zodHelpers.ts            (objectId schema, shared by later phases)
src/common/middleware/authenticate.ts
src/common/middleware/authorize.ts
src/modules/auth/auth.schema.ts
src/modules/auth/auth.service.ts
src/modules/auth/auth.controller.ts
src/modules/auth/auth.routes.ts
src/modules/users/users.schema.ts
src/modules/users/users.service.ts
src/modules/users/users.controller.ts
src/modules/users/users.routes.ts
tests/setup/factories.ts
tests/setup/testHelpers.ts
tests/auth.test.ts
tests/users.test.ts
```
Modified: `src/common/types/express.d.ts` (add `user`), `src/routes/index.ts` (mount `/auth`, `/users`), `package.json`.

## Copilot Prompt — Phase 3

````
ROLE
You are implementing PHASE 3 (Authentication and JWT) of DeployWatch, a MERN + TypeScript deployment and incident management platform. Implement ONLY this phase: auth module, users admin endpoints, authenticate/authorize middleware, token utilities and tests. No project/deployment/incident features.

WORKFLOW — follow these 7 steps in order and label each one in your reply:
1. READ INSTRUCTIONS — open .github/copilot-instructions.md and README.md and obey them. If this prompt conflicts with them, stop and tell me.
2. INSPECT — list what already exists in server/src and server/tests. Phases 0–2 must exist: app.ts, config/env.ts, config/db.ts, common/errors, common/middleware (validate, sanitize, rateLimiter, errorHandler…), common/utils (asyncHandler, apiResponse, pagination), common/constants/enums.ts, modules/users/user.model.ts, tests/setup/mongo-memory.ts. Tell me what exists and what is missing; if prerequisites are missing, stop. Never overwrite an existing file without telling me.
3. PLAN — before editing, list: files to create, files to modify, packages to install, commands to run. Then continue without waiting for me.
4. IMPLEMENT — only this phase.
5. RUN — execute the verification commands at the end and show real output (suite and test counts).
6. FIX — fix errors caused by your own work (max 3 attempts per error). Never weaken or delete tests to make them pass. Never add packages beyond those listed. If still failing, stop and report the exact error.
7. SUMMARIZE — files created/modified, packages installed, commands run with ACTUAL results, deviations, and what you could not verify. Never claim something works unless you ran it.

GLOBAL RULES
- Stack is locked (React/TS/Vite/Tailwind/shadcn/Router/Axios/Recharts; Node/Express/TS/MongoDB/Mongoose; JWT+bcrypt; Jest+Supertest). Never add PostgreSQL, Prisma, Redux, or packages not listed in this prompt. Use the `bcrypt` package (not bcryptjs).
- TypeScript strict; no `any`; no unused code.
- Layering: routes -> controllers -> services -> models. Controllers are thin (parse validated input, call a service, send the envelope). Services hold the business rules and never touch req/res. Controllers never call Mongoose directly.
- Envelopes: success { success: true, data, meta? }; error { success: false, error: { code, message, details? } }. Throw AppError for expected failures.
- Reference fields end in `Id`; JSON exposes `id`.
- Do not implement features from other phases.

INSTALL
Runtime: bcrypt, jsonwebtoken. Dev: @types/bcrypt, @types/jsonwebtoken. Write against the installed versions' documented APIs.

TASKS
1. common/utils/zodHelpers.ts — export an objectIdSchema (string that passes mongoose.isValidObjectId, with a clear error message) for reuse in later phases.
2. common/utils/token.ts — functions: signAccessToken({ userId, role }), signRefreshToken({ userId }), verifyAccessToken(token), verifyRefreshToken(token).
   - Access token: signed with JWT_ACCESS_SECRET, payload { sub: userId, role, type: "access" }, expiry env.JWT_ACCESS_EXPIRES_IN.
   - Refresh token: signed with JWT_REFRESH_SECRET, payload { sub: userId, type: "refresh" }, expiry env.JWT_REFRESH_EXPIRES_IN.
   - Verify functions must check the `type` claim (a refresh token must be rejected as an access token and vice versa), and translate failures into AppError: expired -> TOKEN_EXPIRED (401); any other invalid/malformed -> UNAUTHENTICATED (401). Return typed payloads (no `any`).
3. common/types/express.d.ts — add `user?: { id: string; role: Role }` to Request (keep the existing fields).
4. common/middleware/authenticate.ts — read `Authorization: Bearer <token>`; missing or malformed header -> 401 UNAUTHENTICATED; verify with verifyAccessToken; set req.user = { id, role }. Do NOT query the database here (stateless by design: role changes take effect when the access token is next refreshed — mention this limitation in your summary).
5. common/middleware/authorize.ts — authorize(...roles: Role[]) returning middleware that responds 403 FORBIDDEN if req.user is absent (programming error -> 401) or its role is not allowed.
6. modules/auth/auth.schema.ts — Zod schemas, all with .strict() so unknown keys (e.g. a client-supplied `role`) cause a 400 VALIDATION_ERROR:
   - register: name (trimmed, 2–50), email (valid, trimmed, lowercased), password (min 8, max 72, must contain at least one letter and one digit)
   - login: email (valid, trimmed, lowercased), password (non-empty)
7. modules/auth/auth.service.ts — functions (no req/res):
   - register({ name, email, password }): if the email exists -> 409 CONFLICT ("Email already registered"). Role rule: if there are zero users in the collection, the new user is "admin"; otherwise "developer". Hash the password with bcrypt using env.BCRYPT_SALT_ROUNDS. Return { user, accessToken, refreshToken } where user is the public JSON (no password).
   - login({ email, password }): load the user with password selected; if the user does not exist, is inactive, or the password does not match, throw the SAME 401 UNAUTHENTICATED error with the message "Invalid email or password" (do not reveal which part failed; still run a bcrypt compare against a dummy hash when the user is not found to reduce timing differences). Return { user, accessToken, refreshToken }.
   - refresh(refreshToken): verify the refresh token, load the user, require isActive; return { accessToken }. Any failure (including expired refresh token) -> 401 UNAUTHENTICATED.
   - getMe(userId): return the user or 404 NOT_FOUND.
8. modules/auth/auth.controller.ts + auth.routes.ts:
   - Refresh cookie name "refreshToken"; options: httpOnly true, secure only when NODE_ENV is "production", sameSite "lax", path "/api/v1/auth", maxAge 7 days.
   - register (201) and login (200) set the cookie and respond with data { user, accessToken } (the refresh token itself is NEVER in the JSON body).
   - refresh reads req.cookies.refreshToken (missing -> 401 UNAUTHENTICATED) and responds data { accessToken }.
   - logout clears the cookie (same path/options) and responds data { message: "Logged out" }; it is idempotent and needs no authentication.
   - me requires authenticate and responds data { user }.
   - Apply createRateLimiter (e.g. 10 requests per 15 minutes) to register and login only. Apply validate() with the Zod schemas.
9. modules/users/users.schema.ts — listUsersQuery: page, limit (via the existing pagination rules), role (optional enum), search (optional trimmed string max 50); updateRoleBody: { role: enum ROLES }.strict(); idParams: { id: objectIdSchema }.
10. modules/users/users.service.ts + controller + routes (all routes require authenticate + authorize("admin")):
   - GET /users: paginated list sorted by createdAt descending; optional role filter; optional case-insensitive search on name or email (escape regex special characters in the search term before building the regex). Respond with data = array of users and meta = pagination meta.
   - PATCH /users/:id/role: validate id and body; 404 if the user does not exist; 403 FORBIDDEN with message "Admins cannot change their own role" if :id equals the requester's id; update and return the user. (Activity logging for this action is added in Phase 4 — leave a short comment noting that.)
11. routes/index.ts — mount "/auth" and "/users" routers.
12. Tests (Supertest against createApp(); call useTestDb() from tests/setup/mongo-memory.ts; BCRYPT_SALT_ROUNDS is 4 in tests):
   - tests/setup/factories.ts: createUser({ role?, email?, password?, name? }) that inserts a user with a hashed password directly via the model/bcrypt (do not call HTTP for setup); tests/setup/testHelpers.ts: helpers to log in through the API and return { accessToken, cookies }, and to build an `Authorization` header.
   - auth.test.ts (at least these cases): first registered user is admin; second is developer; register response contains accessToken and a Set-Cookie header with HttpOnly and Path=/api/v1/auth, contains no password and no refresh token in the body; duplicate email -> 409; invalid email / short password / password without digit -> 400 with details; extra field `role` in the register body -> 400; login success; login wrong password and unknown email return identical 401 bodies; inactive user cannot log in; GET /auth/me with valid token -> user; /auth/me with no token -> 401 UNAUTHENTICATED; /auth/me with an expired access token (sign one with a negative or tiny expiry using the same secret) -> 401 TOKEN_EXPIRED; a refresh token used as a Bearer token -> 401; POST /auth/refresh with a valid cookie -> new accessToken; refresh without cookie -> 401; refresh with garbage cookie -> 401; logout clears the cookie (Set-Cookie with an expired/empty value).
   - users.test.ts (at least): admin can list users with meta; pagination works; role filter works; search works; developer gets 403 on list; no token gets 401; admin can change another user's role; invalid role -> 400; invalid id -> 400; unknown id -> 404; admin changing own role -> 403; developer cannot change roles (403).

VERIFICATION COMMANDS (run and show output)
  cd server && npm run typecheck
  cd server && npm test
  cd server && npm run build
  Manual smoke test with a running MongoDB: npm run dev, then (use curl.exe / Postman on Windows):
     curl -i -c cookies.txt -X POST http://localhost:5000/api/v1/auth/register -H "Content-Type: application/json" -d "{\"name\":\"Admin\",\"email\":\"admin@example.com\",\"password\":\"Passw0rdOK\"}"
     curl -i -b cookies.txt -X POST http://localhost:5000/api/v1/auth/refresh
     curl -i http://localhost:5000/api/v1/auth/me   (expect 401)
  Report what each returned.

DO NOT: implement project, deployment, incident, activity or analytics endpoints; store refresh tokens in the database; return the refresh token in any JSON body; put tokens in localStorage-oriented responses; add frontend code; add packages beyond those listed.
````

**Required functionality:** register/login/refresh/logout/me; first-user-admin rule; mass-assignment protection; generic login errors; token-type separation; RBAC middleware; admin user listing and role change with self-demotion guard.

**Acceptance criteria**
- [ ] `npm test`: all earlier suites plus `auth` and `users` suites pass; roughly 20–25 new tests; 0 failures.
- [ ] `npm run typecheck` and `npm run build` succeed.
- [ ] Register response sets an `HttpOnly` cookie scoped to `/api/v1/auth`; body has `accessToken` and `user`, no `password`, no refresh token.
- [ ] Wrong password and unknown email return byte-identical error bodies.
- [ ] An expired access token returns `TOKEN_EXPIRED`; a refresh token cannot authenticate API calls.
- [ ] A developer receives `403` on `GET /users`; an admin cannot change their own role.
- [ ] Only `bcrypt`, `jsonwebtoken` and their `@types` were added. No secrets hard-coded.

**Commands to run (yourself):** `cd server && npm install && npm run typecheck && npm test && npm run build`, then the manual curl sequence (or the same calls in Postman).

**Expected results:** `Test Suites: 12 passed`, roughly 60–65 tests in total across Phases 1–3; manual register returns `201` with a `Set-Cookie: refreshToken=…; HttpOnly`; `/auth/me` without a token returns `401`.

**Common errors and troubleshooting**
| Symptom | Likely cause / fix |
|---|---|
| `npm install bcrypt` fails with node-gyp / prebuilt errors | Use Node 20 LTS+; on Windows install the build tools only if prebuilt binaries are unavailable. Do **not** silently switch to `bcryptjs` — report it to me first. |
| `secretOrPrivateKey must have a value` | `JWT_*_SECRET` missing in `.env` (dev) or `tests/setup/env.ts` (tests). |
| Login always fails after register | `password` is `select:false`; login must explicitly select it (`+password`). |
| `req.cookies` is `undefined` | `cookie-parser` must be mounted before the routers in `app.ts` (done in Phase 1; check order). |
| Cookie not visible in Supertest | Read `res.headers["set-cookie"]` (an array) and send it back in the `Cookie` header on the next request. |
| Expired-token test is flaky | Sign the test token with an already-past `exp` (or `expiresIn: -10`) rather than sleeping. |
| `403` expected but got `401` | `authenticate` must run before `authorize`; check route middleware order. |
| Regex search throws on input like `a(` | Escape regex special characters before building the regex. |
| First user not admin in tests | Collections must be cleaned between tests (`afterEach` in `useTestDb`). |
| Rate limiter returns 429 in tests | The limiter must be skipped when `NODE_ENV === "test"`. |

**Git commit checkpoint**
```
git add -A
git commit -m "feat(server): authentication, JWT refresh cookie, RBAC middleware, user admin endpoints (phase 3)"
git tag phase-3
```

---

## Part 1 Verification Gate (before requesting Part 2)

Run this once Phase 3 is committed; do not start Phase 4 until every line is true.

| Check | Command / evidence |
|---|---|
| Server compiles | `cd server && npm run typecheck && npm run build` |
| All tests pass | `cd server && npm test` → paste the summary lines |
| Coverage snapshot (optional) | `cd server && npm run test:coverage` |
| Tags exist | `git tag` shows `phase-0` … `phase-3` |
| Working tree clean | `git status` |
| You can explain | request lifecycle (Phase 1), why `password` is `select:false`, why two token types exist, why `/auth/me` doesn't hit the DB |
