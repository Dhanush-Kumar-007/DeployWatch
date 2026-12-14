# DeployWatch — Final Two Copilot Agent Prompts

**Why two, not one:** the backend work (analytics, seed, production serving) is small and well-defined, so it runs reliably in one request. The frontend is large. Splitting lets Prompt A produce `docs/API_CHEATSHEET.md` generated from your *actual* code, so Prompt B reads one compact file instead of re-reading the whole server. That is the biggest credit saver.

**Both prompts are resumable.** Each maintains `docs/PROGRESS.md` with a checklist. If Copilot stops (credits, length, timeout), open a new Agent chat, paste the same prompt again, and it continues from the first unchecked item. You never lose finished work, and nothing is redone.

**Order:** Prompt A → verify → commit → Prompt B → verify → commit → manual deploy (steps at the bottom).

**What I did not assume:** I never saw your Phase 5/6 prompts or the code Copilot generated for them. So neither prompt hard-codes deployment/incident endpoints, field lists, or transition rules. Prompt A makes Copilot document them from the code; Prompt B builds against that document.

---

# PROMPT A — Backend completion and production readiness

**Covers:** Dashboard API, Analytics API, seed script, single-service production serving (Express serves the built React app), production hardening, Render blueprint, `docs/API_CHEATSHEET.md`, tests.

**New endpoint contracts (fixed here so the frontend can rely on them)**

`GET /api/v1/dashboard/summary` (any authenticated user; scoped to accessible projects, admin sees all)
```
data: {
  totals: { projects, deployments30d, openIncidents, successRate30d },   // projects = non-archived; successRate30d = number 0-100 (1 decimal) or null
  deploymentsByStatus: { pending, in_progress, success, failed, rolled_back },   // last 30 days
  openIncidentsBySeverity: { low, medium, high, critical },                      // status != resolved, not time-filtered
  recentDeployments: [ { id, projectId, projectKey, projectName, environment, version, status, startedAt } ]   // 5
  recentIncidents:   [ { id, projectId, projectKey, title, severity, status, createdAt } ]                    // 5
  recentActivity:    [ same item shape as GET /activity ]                                                      // 8
}
```

`GET /api/v1/analytics/overview?projectId=<optional>&days=7|30|90` (default 30; projectId requires read access, else 404)
```
data: {
  range: { days, from, to },
  deploymentFrequency: [ { date: "YYYY-MM-DD", total, success, failed, rolledBack } ],   // one entry per UTC day, zero-filled, length = days
  deploymentSummary: { total, success, failed, rolledBack, inProgressOrPending, successRate },   // successRate = success / (success+failed+rolled_back) * 100, 1 decimal, null if no finished deployments
  deploymentsByEnvironment: [ { environment, total, success, failed } ],   // always all three environments
  incidents: { opened, resolved, openNow, bySeverity: {low,medium,high,critical}, byStatus: {open,investigating,mitigated,resolved},
               mttrMinutes, openedByDay: [ { date, count } ] }   // mttrMinutes = mean(resolvedAt - createdAt) of incidents resolved in range, or null; openNow is not time-filtered
}
```
Deployments are bucketed by `startedAt`, incidents by `createdAt`.

## Copy everything inside the fence into a new Copilot Agent chat

````
ROLE
You are finishing the BACKEND and PRODUCTION READINESS of DeployWatch, a MERN + TypeScript deployment and incident management platform. Phases 0–6 are complete, tested and committed (server: 16 suites, 64 tests passing). Existing modules: auth, users, projects, deployments, incidents, activity. DO NOT rebuild, rename or refactor them. Locked, do not rename: deployment status enum pending|in_progress|success|failed|rolled_back; incident status enum open|investigating|mitigated|resolved; fields commitSha, triggeredById, reportedById, assigneeId, updates (and previousStatus inside incident updates). Reference fields end in `Id`; JSON exposes `id`.

CREDIT RULES (I am almost out of Copilot credits)
- Read each file at most once. Batch file creation: write many files per step. Run typecheck/tests/build once after writing, then fix only real failures.
- No refactors, no renames, no extra features, no long explanations. Keep your final summary short.
- Maintain docs/PROGRESS.md: create it if missing, with a checklist "PROMPT A": A1 inspect, A2 dashboard+analytics, A3 seed, A4 production readiness, A5 tests, A6 API cheatsheet, A7 verify+commit. Tick items as you finish them. If the file already shows ticked A-items, SKIP them and continue with the first unticked one.

WORKFLOW — label each step in your reply, keep each to a few lines:
1. READ INSTRUCTIONS — .github/copilot-instructions.md; obey it.
2. INSPECT — read: server/src/app.ts, routes/index.ts, config/env.ts, common/middleware/*, modules/projects/projects.service.ts (assertProjectAccess, getAccessibleProjectIds), modules/activity/activity.service.ts, modules/deployments/* and modules/incidents/* (models, schemas, services, routes, presenters, status-transition rules), tests/setup/*, server/package.json, root files. Do not report back at length.
3. PLAN — 5-line plan, then continue without waiting.
4. IMPLEMENT — tasks below.
5. RUN — server: npm run typecheck, npm run build, npm test.
6. FIX — real failures only (max 3 attempts each). Never weaken/delete tests. No new runtime packages. Do NOT run npm audit fix or upgrade dependencies.
7. SUMMARIZE — files changed, ACTUAL command results, honest limitations.

GLOBAL RULES
Stack locked (Node/Express/TS/MongoDB/Mongoose/JWT/bcrypt/Jest/Supertest). TypeScript strict, no `any`. Layering routes -> controllers -> services -> models; controllers thin; services never touch req/res. Envelopes { success, data, meta? } / { success:false, error:{ code, message, details? } }. Use req.validatedQuery (Express 5). Reuse existing helpers (AppError helpers, asyncHandler, sendSuccess, validate, objectIdSchema, assertProjectAccess, getAccessibleProjectIds, logActivity/listActivity).

A2 — DASHBOARD AND ANALYTICS (new modules; read-only; no new models)
analytics/analytics.service.ts, analytics.schema.ts, analytics.controller.ts, analytics.routes.ts; dashboard/dashboard.service.ts, dashboard.controller.ts, dashboard.routes.ts; mount /analytics and /dashboard in routes/index.ts with authenticate.
Implement EXACTLY the response contracts below using MongoDB aggregation pipelines (analytics may query the Deployment and Incident models directly; add a one-line comment documenting that exception to the "talk through services" rule). Dashboard calls analytics.service, activity.service.listActivity and projects.service rather than duplicating logic.
Scope rules: if projectId is given -> assertProjectAccess(read) (404 if no access); otherwise scope to getAccessibleProjectIds (admin = all; non-admin with no projects -> all zeros/empty arrays, never an error). Archived projects' history counts toward analytics; dashboard totals.projects counts only non-archived.
analytics query schema: projectId optional objectIdSchema; days enum "7"|"30"|"90" default 30 (arrives as string).
IMPORTANT pitfalls: aggregation $match does NOT cast strings to ObjectId — convert ids with new Types.ObjectId yourself; bucket days in UTC and zero-fill every day in range; compute dates in the service, not the controller; round successRate to 1 decimal; return null (not 0) for successRate/mttrMinutes when there is no data; dashboard recent lists need projectKey/projectName via ONE batched project lookup (no N+1).

CONTRACTS
GET /api/v1/dashboard/summary -> data: {
  totals: { projects, deployments30d, openIncidents, successRate30d },
  deploymentsByStatus: { pending, in_progress, success, failed, rolled_back },   // last 30 days
  openIncidentsBySeverity: { low, medium, high, critical },                      // status != resolved
  recentDeployments: [{ id, projectId, projectKey, projectName, environment, version, status, startedAt }]  // 5, newest first
  recentIncidents: [{ id, projectId, projectKey, title, severity, status, createdAt }]                      // 5, newest first
  recentActivity: [ same item shape as GET /activity ]                                                       // 8
}
GET /api/v1/analytics/overview?projectId=&days= -> data: {
  range: { days, from, to },
  deploymentFrequency: [{ date: "YYYY-MM-DD", total, success, failed, rolledBack }],   // zero-filled, length = days
  deploymentSummary: { total, success, failed, rolledBack, inProgressOrPending, successRate },  // successRate = success/(success+failed+rolled_back)*100 or null
  deploymentsByEnvironment: [{ environment, total, success, failed }],                 // all 3 environments always present
  incidents: { opened, resolved, openNow, bySeverity: {low,medium,high,critical}, byStatus: {open,investigating,mitigated,resolved},
               mttrMinutes, openedByDay: [{ date, count }] }                           // mttr = mean(resolvedAt - createdAt) in minutes for incidents resolved in range, or null; openNow not time-filtered
}
Deployments bucket by startedAt; incidents by createdAt.

A3 — SEED SCRIPT
server/src/scripts/seed.ts plus npm script "seed": "tsx src/scripts/seed.ts". Safety: refuse to run when NODE_ENV is "production"; refuse unless the CLI flag --confirm is passed (usage: npm run seed -- --confirm); print the target database name (never the credentials) before doing anything. It deletes ALL documents in the five collections, then recreates: three users (admin@deploywatch.dev "Demo Admin" role admin; dev@deploywatch.dev "Demo Developer" role developer; viewer@deploywatch.dev "Demo Viewer" role viewer; all with password Demo@12345, hashed with bcrypt using env.BCRYPT_SALT_ROUNDS); three projects (Payments API key PAY, Web Storefront key WEB, Mobile App key MOB) owned by the demo developer, with the viewer as member of two and one project owned by the admin; about 45 deployments spread over the last 30 days across environments with roughly 70% success, some failed/rolled_back, one or two in_progress, with consistent startedAt/finishedAt/durationSeconds and realistic versions/branches/commitSha values; about 8 incidents of mixed severity (some linked to failed production deployments via deploymentId, some resolved with resolvedAt and a timeline in `updates` using the existing update shape including previousStatus, some still open/investigating); matching ActivityLog rows for creations and status changes. Use a seeded deterministic pseudo-random generator so runs are reproducible. Insert through the models directly (it is a script) but respect model validation and the existing field names. Log a summary of counts and the demo credentials at the end.

A4 — PRODUCTION READINESS
a) app.ts: when NODE_ENV is "production" and the folder client/dist exists (resolve it relative to the compiled file: path.resolve(__dirname, "../../client/dist"); verify this works both from src/ and from dist/), serve it with express.static and add an SPA fallback that returns index.html for GET requests whose path does not start with /api. Order: /api/v1 router -> static -> SPA fallback -> existing notFound -> errorHandler. Express 5: do NOT use wildcard route strings like "*" — use app.use middleware and check req.method and req.path.
b) app.ts: set app.set("trust proxy", 1) when NODE_ENV is "production" (required so the rate limiter sees real client IPs behind Render's proxy).
c) config/env.ts: in production, fail startup if either JWT secret still starts with "replace-with" (placeholder) .
d) Confirm helmet's default CSP does not break the built Vite app (same-origin scripts/styles, no inline scripts). If it does, loosen only what is necessary and comment why.
e) server/package.json: add "engines": { "node": ">=20" } and keep "start": "node dist/server.js".
f) Create render.yaml at the repo root: ONE web service, runtime node, free plan, name deploywatch, healthCheckPath /api/v1/health, buildCommand: npm --prefix client ci --include=dev && npm --prefix client run build && npm --prefix server ci --include=dev && npm --prefix server run build, startCommand: npm --prefix server start, envVars: NODE_ENV=production, NODE_VERSION=20, MONGODB_URI (sync: false), JWT_ACCESS_SECRET and JWT_REFRESH_SECRET (generateValue: true), JWT_ACCESS_EXPIRES_IN=15m, JWT_REFRESH_EXPIRES_IN=7d, BCRYPT_SALT_ROUNDS=12, CLIENT_ORIGIN (sync: false). Follow Render's current Blueprint spec; the "--include=dev" flags are essential because NODE_ENV=production would otherwise skip devDependencies and break the TypeScript/Vite builds. If you are not certain of any render.yaml key, say so in the summary instead of guessing.
g) Update server/.env.example and client/.env.example if anything changed; ensure .gitignore contains .env, node_modules, dist, coverage and .continue/.

A5 — TESTS (use existing helpers/factories; useTestDb; add factories only if needed)
tests/dashboard.test.ts: 401 without token; admin sees data from all projects; developer sees only own/member projects' data; viewer member can read; user with no projects gets zeros and empty arrays; recent lists are newest-first and capped (5/5/8); totals.projects excludes archived.
tests/analytics.test.ts: 401; default days is 30 and deploymentFrequency has exactly 30 zero-filled entries (and 7/90 work); invalid days -> 400; invalid projectId -> 400; projectId without access -> 404; successRate math (e.g. 3 success + 1 failed -> 75; with a rolled_back counted as finished); successRate null when no finished deployments; deployments older than the range are excluded; mttrMinutes computed from resolved incidents in range and null when none; byEnvironment always has 3 entries; non-admin never sees another user's project data; projectId filter narrows results.
A seed smoke test is NOT required (the script is guarded and manual).

A6 — docs/API_CHEATSHEET.md
Generate it FROM THE ACTUAL CODE (routes, Zod schemas, presenters, services), not from memory. Compact tables, one section per module (auth, users, projects, deployments, incidents, activity, dashboard, analytics, health). For each endpoint: method + path, who may call it, query/body fields with types, constraints and defaults, success status and the response item shape, and error codes. Also include: the deployment and incident status transition maps exactly as implemented (which statuses may follow which), sorting/filter params that exist, role rules, the pagination meta shape, and the `myAccess` field on project detail. This file is the contract the frontend will be built against, so accuracy matters more than length. If something in the code is inconsistent with the contracts above, document what the code really does and flag it.

A7 — VERIFY AND COMMIT
Run: cd server && npm run typecheck && npm run build && npm test. Then git add -A and commit with message "feat(server): dashboard, analytics, seed script, production serving, render blueprint, api cheatsheet (phase A)". Tag it phase-a. Update docs/PROGRESS.md.

DO NOT: touch client/ (except nothing), rename anything, add runtime dependencies, run npm audit fix, weaken tests, or create files outside the lists above.
````

**Acceptance criteria (check yourself)**
- [ ] `cd server && npm run typecheck && npm run build && npm test` all pass; roughly 18 suites and 80+ tests.
- [ ] `docs/API_CHEATSHEET.md` exists and mentions every route file under `server/src/modules`.
- [ ] `render.yaml` exists with the `--include=dev` build commands.
- [ ] `npm run seed` without `--confirm` refuses; with `--confirm` (against Atlas or local Mongo, `NODE_ENV=development`) creates demo data.
- [ ] With MongoDB running: `GET /api/v1/dashboard/summary` and `GET /api/v1/analytics/overview` return data after login (use the seeded demo admin).
- [ ] Git tag `phase-a` exists; working tree clean.

**Likely problems**
| Symptom | Cause |
|---|---|
| Analytics return all zeros although data exists | `$match` on `projectId` with string ids; must be `ObjectId` instances |
| Frequency array shorter/longer than `days` | Date range built with local time instead of UTC, or range includes today twice |
| `successRate` is `0` instead of `null` | Division guard missing when no finished deployments |
| SPA fallback intercepts `/api/...` 404s | Fallback must skip paths starting with `/api` |
| Express 5 crashes on startup with `Missing parameter name` | A `"*"` or `"/*"` route string was used; use `app.use` |
| Seed deletes data you wanted | By design; it only runs with `--confirm` and shows the DB name first |

---

# PROMPT B — Complete React frontend, integration, documentation

**Run only after Prompt A is committed and verified.** Prompt B assumes `docs/API_CHEATSHEET.md` exists; it stops if not.

**Scope decisions (functionality over polish):** no frontend unit tests (deliberate, saves credits; backend has 80+ tests); no new libraries beyond shadcn components and what they pull in (radix, lucide-react, sonner, class-variance-authority, clsx, tailwind-merge); data fetching through a small custom hook (no React Query/Redux/form libraries); access token kept in memory only.

## Copy everything inside the fence into a new Copilot Agent chat

````
ROLE
You are building the COMPLETE REACT FRONTEND of DeployWatch and finishing documentation. The backend is complete, tested and committed (auth, users, projects incl. members/archive, deployments, incidents, activity, dashboard, analytics). client/ is still the Phase 0 scaffold (Vite + React + TS + Tailwind + shadcn/ui with button/card/input/label, react-router-dom, axios and recharts installed; a placeholder DashboardPage; "@" alias; dev proxy /api -> http://localhost:5000; VITE_API_BASE_URL=/api/v1). DO NOT modify server/ code except to FIX a genuine contract bug you discover (report it). Preserve all working functionality.

CREDIT RULES (I am almost out of Copilot credits)
- Read docs/API_CHEATSHEET.md and docs/PROGRESS.md FIRST and treat the cheatsheet as the API contract. Do not re-read server source unless the cheatsheet is missing a detail you need; never re-read a file you already read.
- Write many files per step. Run `npm run build` (and `npm run lint` if defined) once per milestone, not after every file. Fix only real failures. No refactors, no extra features, no long explanations, short summaries.
- Maintain docs/PROGRESS.md: add a checklist "PROMPT B": M1 foundation+auth, M2 projects, M3 deployments, M4 incidents, M5 dashboard+analytics+activity+admin, M6 docs+final verification. Tick each when its build passes and it is committed. If ticked items already exist, SKIP them and resume at the first unticked milestone. If you sense you are running out of budget, STOP at a clean milestone boundary after updating PROGRESS.md with exactly what remains.
- Commit at the end of every milestone: git add -A && git commit -m "feat(client): <milestone>".

WORKFLOW — label each step briefly:
1. READ INSTRUCTIONS — .github/copilot-instructions.md and docs/API_CHEATSHEET.md, docs/PROGRESS.md. If the cheatsheet is missing, STOP and tell me to run Prompt A first.
2. INSPECT — list client/src and package.json only (and any existing files you will touch).
3. PLAN — milestone list in 6 lines, then continue without waiting.
4. IMPLEMENT — milestone by milestone.
5. RUN — client: npm run build (typecheck + bundle) and npm run lint after each milestone.
6. FIX — real failures only (max 3 attempts each). Never silence errors with `any` or ts-ignore.
7. SUMMARIZE — files, ACTUAL command results, honest limitations.

GLOBAL RULES
- Stack locked: React, TypeScript (strict, no `any`), Vite, Tailwind, shadcn/ui, React Router, Axios, Recharts. Install ONLY via the shadcn CLI these components when needed: badge, table, dialog, select, dropdown-menu, skeleton, tabs, textarea, sonner, alert, separator. Do not add React Query, Redux, Zustand, form libraries, date libraries (use Intl/Date), or anything else.
- Layers: pages -> components -> hooks -> api services -> axiosInstance. Components never import axios; pages never build URLs. Types in src/types mirror the cheatsheet exactly (field names, enums, `id` not `_id`; deployment/incident enums and fields as documented — do not rename).
- Security: access token only in memory (never localStorage/sessionStorage); refresh token is an httpOnly cookie handled by the browser (axios withCredentials true); never use dangerouslySetInnerHTML; do not log tokens.
- Every data view handles FOUR states: loading (skeleton), error (message + Retry), empty (helpful message, with a create action when the user may create), success. Layout is responsive: sidebar collapses behind a toggle button on small screens, tables sit inside overflow-x-auto containers, forms and dialogs usable at 360px width.
- Role-aware UI: hide/disable actions the user cannot perform (viewer = read-only; developer = create/update within own/member projects; admin = all; project owner/admin manage members, archive, edit; admin-only: delete and user management). The server remains the source of truth: always show server error messages and map `details` (path/message) to form field errors.
- Use sonner toasts for success/failure of mutations and ConfirmDialog (built on the shadcn dialog) for destructive actions.

M1 — FOUNDATION + AUTH
- shadcn components listed above.
- src/api/axiosInstance.ts: baseURL from import.meta.env.VITE_API_BASE_URL (fallback "/api/v1"), withCredentials true; in-memory access token with setter/getter; request interceptor attaches Bearer token; response interceptor: on a 401 whose error.code is TOKEN_EXPIRED (or a 401 on a protected request) perform ONE shared POST /auth/refresh (queue concurrent requests behind the same promise), retry the original request with the new token; if refresh fails, clear auth state and navigate to /login (via a registered callback, not window.location loops). Never try to refresh for the /auth/login, /auth/register or /auth/refresh calls themselves.
- src/api/*.api.ts: one typed file per module (auth, users, projects, deployments, incidents, activity, analytics, dashboard) returning unwrapped `data` (and `meta` where paginated) per the cheatsheet.
- src/types/*: api envelope types, user, project, deployment, incident, activity, analytics, dashboard.
- src/hooks/useFetch.ts: small generic hook { data, meta, loading, error, reload } taking a fetch function and a dependency list, with cancellation of stale responses; entity hooks (useProjects, useProject, useDeployments, useIncidents, useActivity, useAnalytics, useDashboard) built on it. Also useDebounce.
- src/context/AuthContext.tsx: state { user, status: loading|authenticated|unauthenticated }; on mount call /auth/refresh then /auth/me to rehydrate; login, register, logout (calls /auth/logout), role helpers (isAdmin, canWrite = admin|developer).
- Routing in App.tsx per the table: /login, /register (public-only; redirect when authenticated), / dashboard, /projects, /projects/:projectId, /deployments, /incidents, /analytics, /activity, /admin/users (admin only), * NotFoundPage. Components: ProtectedRoute, RoleRoute, AppShell (sidebar + topbar with user name, role badge, logout), common components: DataTable-style wrapper (or simple table helpers), Pagination (uses meta), StatusBadge (deployment+incident statuses with colour mapping), SeverityBadge, EmptyState, ErrorState, LoadingSkeleton, ConfirmDialog, StatCard, a simple ErrorBoundary around routes.
- Pages: LoginPage, RegisterPage with validation mirroring the server rules (see cheatsheet), field errors from server details, redirect to / on success. Remove the Phase 0 placeholder content.
- src/lib/formatters.ts (dates, relative time, durations) and src/lib/transitions.ts (copy the deployment and incident status transition maps from the cheatsheet so the UI only offers allowed next statuses).

M2 — PROJECTS
- ProjectsPage: debounced search, archived filter (false/true/all), pagination, card or table list showing key, name, owner, memberCount, archived badge; "New project" dialog (admin/developer only) with fields per the cheatsheet and server field errors; link to detail.
- ProjectDetailPage with tabs: Overview (details, myAccess, edit dialog for owner/admin, archive/unarchive and admin-only delete with ConfirmDialog; Members section: list members, owner/admin can add by picking a user (use GET /users only if the current user is admin; otherwise let the owner add by pasting a user id or email if the cheatsheet supports it — follow the cheatsheet, and if there is no usable user-lookup for non-admins, show the add-member control to admins and owners using the admin endpoint only when permitted and otherwise document the limitation) and remove members); Deployments tab; Incidents tab; Activity tab (filtered by projectId). Tabs for Deployments/Incidents/Activity reuse the components built in M3–M5, so in M2 render EmptyState placeholders for them and wire them up in their own milestones.

M3 — DEPLOYMENTS
- DeploymentTable (columns: project key when cross-project, environment, version, branch, status badge, triggered by, started, duration), DeploymentFilters (project, environment, status, sort field/direction exactly as the API supports), Pagination, DeploymentForm dialog for creating (fields and rules per cheatsheet; project select limited to projects the user can write to and not archived), status change control that only offers allowed next statuses (from transitions.ts) via PATCH, edit notes/fields if the API allows, admin-only delete with ConfirmDialog.
- DeploymentsPage (cross-project) and reuse inside ProjectDetail's Deployments tab (project pre-selected, filter hidden).

M4 — INCIDENTS
- IncidentTable (title, project key, severity badge, status badge, assignee, reported by, created), IncidentFilters, IncidentForm dialog (title, description, severity, optional linked deployment of the same project, optional assignee per cheatsheet), incident detail drawer/dialog or page section showing description plus IncidentTimeline (updates with message, previousStatus -> status, author, time), "add update / change status" form that only offers allowed next statuses, admin-only delete with ConfirmDialog.
- IncidentsPage (cross-project) and reuse inside ProjectDetail's Incidents tab.

M5 — DASHBOARD, ANALYTICS, ACTIVITY, ADMIN
- DashboardPage using GET /dashboard/summary: StatCards (projects, deployments in last 30 days, open incidents, success rate with "—" for null), small status breakdown, openIncidentsBySeverity, recent deployments, recent incidents, recent activity (each row links to its project).
- AnalyticsPage using GET /analytics/overview with a days selector (7/30/90) and a project selector ("All projects" + accessible projects): Recharts BarChart (stacked success/failed/rolledBack by day — ResponsiveContainer, readable on mobile), deployments-by-environment chart, incidents-by-severity chart, StatCards for success rate, MTTR (format minutes as hours/minutes, "—" for null), open incidents. All four states handled; charts must not crash on empty or null data.
- ActivityPage (GET /activity) with filters for project, entityType and action and pagination; render each entry as a human-readable sentence using action + actor + metadata (fall back gracefully for unknown actions).
- UsersAdminPage (admin only): paginated user list with role filter/search and a role change control (cannot change own role — disable it), toasts on success/failure.

M6 — DOCUMENTATION + FINAL VERIFICATION
- Rewrite README.md (concise, accurate, no marketing): what DeployWatch is; features; tech stack; architecture summary (modular monolith, layers, auth flow with in-memory access token + httpOnly refresh cookie, roles/permissions table); repo structure; prerequisites; local setup in a few commands (server/.env from .env.example, MongoDB Atlas URI, npm install, npm run seed -- --confirm, npm run dev in server and client); environment variable table (server + client); scripts table; demo accounts from the seed (admin@deploywatch.dev, dev@deploywatch.dev, viewer@deploywatch.dev, password Demo@12345 — demo data only); API overview linking to docs/API_CHEATSHEET.md; testing (how to run, what is covered, that the frontend has no automated tests); deployment guide for MongoDB Atlas + a single Render web service using render.yaml (Atlas database user, network access incl. the 0.0.0.0/0 trade-off and strong password, set MONGODB_URI and CLIENT_ORIGIN in Render, free-tier cold start of about a minute after 15 idle minutes, seeding Atlas from a local machine); security notes; KNOWN LIMITATIONS (stateless refresh tokens not revocable, access-token role changes apply after refresh up to 15 minutes, no frontend automated tests, free-tier cold starts, any unresolved npm audit findings in the MongoDB driver/Mongoose that require a major upgrade, anything else you find).
- Final verification (run and report ACTUAL output): cd server && npm run typecheck && npm run build && npm test; cd ../client && npm run build && npm run lint. If server/.env with a reachable MongoDB exists, ALSO do a production smoke test: build client, run the server with NODE_ENV=production, and confirm GET /api/v1/health and GET / (index.html) both respond; if no database is available, say clearly that this was NOT verified.
- Update docs/PROGRESS.md (tick M6). Commit "docs: readme and final verification", tag phase-b.
- In your final summary list, honestly: what is complete, what you could NOT verify (browser behaviour, deployed behaviour), and any contract mismatches you found between the cheatsheet and the code.

DO NOT: rebuild or rename backend modules, change enums or field names, add unlisted dependencies, store tokens in web storage, skip loading/error/empty states, write frontend unit tests, run npm audit fix, or claim anything works without running the command.
````

**Acceptance criteria (check yourself)**
- [ ] `cd client && npm run build && npm run lint` pass; `cd server && npm test` still passes.
- [ ] No `localStorage`/`sessionStorage` in `client/src` (`grep -r "localStorage" client/src` returns nothing).
- [ ] `docs/PROGRESS.md` shows M1–M6 ticked (or states exactly what remains).
- [ ] Git tag `phase-b` exists; README contains setup, env table, demo accounts, deployment guide, known limitations.

**Likely problems**
| Symptom | Cause |
|---|---|
| Login works, then every page logs you out | Refresh interceptor loops or cookie not sent: `withCredentials: true` missing, or you opened the app via a different origin than the Vite proxy |
| Blank page after refresh on `/projects/...` in production | SPA fallback missing (Prompt A task A4a) |
| `Cannot read properties of null` in analytics page | `successRate`/`mttrMinutes` are `null` by contract; render "—" |
| Charts overflow on mobile | Chart not wrapped in `ResponsiveContainer`/fixed height container |
| Status dropdown offers invalid transitions | `transitions.ts` copied wrongly from the cheatsheet; the server will answer 422 |
| Non-admin cannot add members | Expected if no user-lookup endpoint exists for non-admins; the prompt tells Copilot to document it |

---

# After both prompts: manual QA (about 15 minutes, in a browser)

1. `cd server && npm run seed -- --confirm` (needs `server/.env` pointing at Atlas or local Mongo), then run `npm run dev` in `server/` and `client/`.
2. Log in as `admin@deploywatch.dev` / `Demo@12345`: dashboard shows numbers; analytics charts render for 7/30/90 days.
3. Log in as `viewer@deploywatch.dev`: no create/edit buttons anywhere; cannot open a project they are not a member of.
4. As `dev@deploywatch.dev`: create a project, add a deployment, move it `pending → in_progress → success`, raise an incident, add a timeline update, resolve it; check Activity shows each step.
5. Resize the browser to phone width on dashboard, projects, deployments and analytics.
6. Stop the server while on a page → error state with Retry appears; restart → Retry works.
7. Wait 15+ minutes (or shorten `JWT_ACCESS_EXPIRES_IN` to `1m` temporarily) and click around → silent refresh keeps you logged in; log out → protected pages redirect to login.

# Deploy (manual, about 20 minutes)

1. Push the repo to GitHub (confirm `.env` is not committed).
2. Atlas: database user, Network Access `0.0.0.0/0` (needed because the free Render service has no fixed IP; use a strong password), connection string ending in `/deploywatch`.
3. Render: New → Blueprint → select the repo (it reads `render.yaml`); set `MONGODB_URI` and `CLIENT_ORIGIN` (the `https://<service>.onrender.com` URL; set it after the first deploy shows you the URL, then redeploy). If the Blueprint route gives trouble, create a Web Service manually with the same build/start commands and env vars from `render.yaml`.
4. Seed Atlas from your machine: put the Atlas URI in `server/.env`, run `npm run seed -- --confirm`.
5. Open the live URL, wait out the cold start of about a minute, log in with a demo account, and repeat QA steps 2–4.
6. Put the live URL, repo link and demo credentials in the README.
