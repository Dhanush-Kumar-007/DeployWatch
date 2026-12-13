# SYSTEM_ARCHITECTURE.md — DeployWatch

## 1. High-Level Architecture
Modular monolith: one deployable Express API, one React SPA, one MongoDB database. Modules are separated by folder and by explicit dependency rules, not by network boundaries.

```
┌────────────────────────────── Browser ──────────────────────────────┐
│  React SPA (Vite)                                                   │
│  Pages → Components → Hooks → API Services (Axios) → AuthContext    │
└───────────────┬─────────────────────────────────────────────────────┘
                │ HTTPS  JSON   Authorization: Bearer <access>
                │               Cookie: refreshToken (httpOnly)
┌───────────────▼──────────────── Express API ────────────────────────┐
│ Global middleware: helmet · cors · json · cookie-parser · morgan    │
│                    rate-limit (auth) · requestId                    │
│ ┌──────── Module (auth | users | projects | deployments |           │
│ │          incidents | analytics | activity | dashboard) ──────────┐│
│ │ Routes → [authenticate → authorize → validate] → Controller      ││
│ │        → Service → Model (Mongoose)                              ││
│ └──────────────────────────────────────────────────────────────────┘│
│ Error middleware (last)                                             │
└───────────────┬─────────────────────────────────────────────────────┘
                │ Mongoose
┌───────────────▼─────────────┐
│ MongoDB: users · projects · │
│ deployments · incidents ·   │
│ activitylogs                │
└─────────────────────────────┘
```

## 2. Architecture Decision Records (ADRs)

| ID | Decision | Rationale | Trade-off / Alternative rejected |
|---|---|---|---|
| ADR-01 | **Modular monolith**, feature-based modules on the backend | Fits 72h; clean boundaries without microservice overhead | Microservices rejected: infra cost, no benefit at this size |
| ADR-02 | **Feature-first backend folders** (`modules/<feature>/{routes,controller,service,model,schema}`) | Layering preserved (Routes→Controllers→Services→Models) while keeping a feature's files together; easy for Copilot to scope prompts | Layer-first folders rejected: scattering one feature across 4 directories |
| ADR-03 | **Services own business logic and DB access**; controllers are thin (parse → call service → respond) | Testable logic, thin HTTP layer | Repository pattern rejected as over-engineering; Mongoose models are the data layer |
| ADR-04 | **Zod** for request validation, with schemas colocated per module and a generic `validate(schema)` middleware | Runtime validation + inferred TS types from one source | Joi/express-validator rejected: weaker TS inference |
| ADR-05 | **Access token (15 min) + refresh token (7 days, httpOnly, SameSite=Lax cookie)** | Avoids storing long-lived JWT in localStorage (XSS). Access token held in memory in React | Single long-lived JWT in localStorage rejected: weaker security. Rotating/DB-stored refresh tokens deferred to P2 |
| ADR-06 | **RBAC via `authorize(...roles)` middleware** plus **project-membership check in services** | Global role answers "what kind of user"; membership answers "which projects" | Full ABAC/permissions matrix rejected: overkill |
| ADR-07 | **References, not deep embedding**, between collections; small bounded arrays embedded only where always read together (`project.members`, `incident.updates`) | Avoids unbounded documents; supports independent queries | Fully embedding deployments inside projects rejected: unbounded growth |
| ADR-08 | **Denormalise `projectId` on all child docs** and index it | Every list is project-scoped; one indexed filter for authorisation | Joins via `$lookup` only for analytics |
| ADR-09 | **Aggregation pipelines** for dashboard/analytics, executed in `analytics.service` | Computation in DB, not in Node | Pre-computed counters rejected: consistency burden |
| ADR-10 | **Activity logging via explicit `activityService.log()` calls** inside services | Simple, visible, easy to explain | Mongoose middleware/hooks rejected: hidden side effects, no actor context |
| ADR-11 | **Central error model**: `AppError(statusCode, code, message, details?)` + one error middleware | Consistent API errors; no try/catch noise (use `asyncHandler`) | |
| ADR-12 | **Offset pagination** (`page`, `limit`) with `{ data, meta }` envelope | Simple for UI tables | Cursor pagination deferred: not needed at this scale |
| ADR-13 | **Frontend state**: React Context for auth only; server data fetched via custom hooks (`useProjects`, …) over API services. No Redux / React Query | Avoids dependencies; hooks are explainable | React Query is a good P2 swap, but is an extra dependency |
| ADR-14 | **Shared types are duplicated** between client and server (manual `types/` files) | No monorepo tooling | Shared package rejected: build complexity |
| ADR-15 | **Tests run against `mongodb-memory-server`**, not a mocked Mongoose | Verifies real queries and indexes | Pure mocks rejected: false confidence |
| ADR-16 | **ESM-free CommonJS output** for server (`"module": "commonjs"`) | Simplest Jest + ts-jest setup | |
| ADR-17 | **IDs exposed as `id` (string)**, not `_id`, through a `toJSON` transform | Clean API contract | |

## 3. Backend Architecture

### 3.1 Request Lifecycle
```
Request
 → requestId → helmet → cors → json parser → cookie-parser → morgan
 → router (/api/v1/<module>)
 → authenticate        (verify access JWT, load req.user {id, role})
 → authorize(roles)    (global role gate; optional)
 → validate(zodSchema) (body/query/params → typed, sanitised)
 → controller          (thin)
 → service             (business rules, membership check, DB, activity log)
 → response envelope
 → (on throw) errorHandler → { success:false, error:{code,message,details} }
```

### 3.2 Layer Rules (enforced in COPILOT_INSTRUCTIONS.md)
| Layer | May import | Must NOT |
|---|---|---|
| Routes | controllers, middleware, schemas | contain logic |
| Controllers | services, `asyncHandler`, response helpers | touch Mongoose or implement rules |
| Services | models, other services (via exported functions), `AppError` | access `req`/`res` |
| Models | mongoose | import services |
| Cross-module | **only through the other module's service** | import another module's model directly (exception: `populate` refs by model name string) |

### 3.3 Backend Folder Structure
```
server/
├── src/
│   ├── app.ts                    # Express app factory (no listen) — used by tests
│   ├── server.ts                 # connect DB, listen, graceful shutdown
│   ├── config/
│   │   ├── env.ts                # zod-validated env loader
│   │   └── db.ts                 # mongoose connect/disconnect
│   ├── common/
│   │   ├── errors/
│   │   │   ├── AppError.ts
│   │   │   └── errorCodes.ts
│   │   ├── middleware/
│   │   │   ├── authenticate.ts
│   │   │   ├── authorize.ts
│   │   │   ├── validate.ts
│   │   │   ├── errorHandler.ts
│   │   │   ├── notFound.ts
│   │   │   ├── rateLimiter.ts
│   │   │   └── requestId.ts
│   │   ├── utils/
│   │   │   ├── asyncHandler.ts
│   │   │   ├── apiResponse.ts
│   │   │   ├── pagination.ts
│   │   │   └── token.ts          # sign/verify JWT helpers
│   │   ├── constants/
│   │   │   └── enums.ts          # roles, statuses, severities, envs
│   │   └── types/
│   │       └── express.d.ts      # req.user augmentation
│   ├── modules/
│   │   ├── auth/        (auth.routes · auth.controller · auth.service · auth.schema)
│   │   ├── users/       (… + user.model)
│   │   ├── projects/    (… + project.model)
│   │   ├── deployments/ (… + deployment.model)
│   │   ├── incidents/   (… + incident.model)
│   │   ├── activity/    (activity.routes · controller · service · model)
│   │   ├── analytics/   (routes · controller · service · schema)
│   │   └── dashboard/   (routes · controller · service)
│   ├── routes/
│   │   └── index.ts              # mounts all module routers under /api/v1
│   └── scripts/
│       └── seed.ts
├── tests/
│   ├── setup/ (mongo-memory.ts, testHelpers.ts, factories.ts)
│   ├── auth.test.ts
│   ├── projects.test.ts
│   ├── deployments.test.ts
│   ├── incidents.test.ts
│   ├── analytics.test.ts
│   └── activity.test.ts
├── .env.example
├── jest.config.ts
├── tsconfig.json
└── package.json
```

### 3.4 Standard API Envelopes
```
Success:   { "success": true,  "data": <T>, "meta"?: { page, limit, total, totalPages } }
Failure:   { "success": false, "error": { "code": "VALIDATION_ERROR", "message": "...", "details"?: [...] } }
```
Error codes: `VALIDATION_ERROR` (400), `UNAUTHENTICATED` (401), `TOKEN_EXPIRED` (401), `FORBIDDEN` (403), `NOT_FOUND` (404), `CONFLICT` (409), `INVALID_STATE_TRANSITION` (422), `RATE_LIMITED` (429), `INTERNAL_ERROR` (500).

### 3.5 Environment Variables (server)
| Var | Purpose |
|---|---|
| `NODE_ENV` | `development | test | production` |
| `PORT` | default 5000 |
| `MONGODB_URI` | connection string |
| `JWT_ACCESS_SECRET`, `JWT_REFRESH_SECRET` | ≥ 32 chars, different |
| `JWT_ACCESS_EXPIRES_IN` | `15m` |
| `JWT_REFRESH_EXPIRES_IN` | `7d` |
| `CLIENT_ORIGIN` | CORS allow-list (e.g. `http://localhost:5173`) |
| `BCRYPT_SALT_ROUNDS` | `12` (use `4` in test for speed) |

Env is validated at boot with zod; the process exits on invalid config.

## 4. Authentication and Authorization

### 4.1 Authentication Flow
```
Register/Login ──► server verifies, returns { accessToken } in body
                   + sets refreshToken httpOnly cookie (path=/api/v1/auth)
Client keeps accessToken in memory (AuthContext), attaches as Bearer header.
On 401 TOKEN_EXPIRED → Axios interceptor calls POST /auth/refresh once
   → new accessToken → retry original request (queue concurrent requests).
Refresh fails → clear state → redirect /login.
Logout → POST /auth/logout clears the cookie.
Page reload → AuthContext calls /auth/refresh then /auth/me to rehydrate.
```
| Item | Spec |
|---|---|
| Password hashing | bcrypt, 12 rounds; password never returned (`select: false`) |
| Access JWT payload | `{ sub: userId, role }`, 15 min |
| Refresh JWT payload | `{ sub: userId, type: "refresh" }`, 7 days |
| Cookie flags | `httpOnly`, `secure` in production, `sameSite: "lax"`, `path: /api/v1/auth` |
| Brute-force defence | `express-rate-limit` on `/auth/login` and `/auth/register` (e.g. 10 req / 15 min / IP) |
| Known limitation | Refresh tokens are stateless (not revocable server-side) — documented, P2 upgrade |

### 4.2 Authorization Model
Two checks, in order: **global role** (middleware) then **project membership** (service).

| Action | admin | developer | viewer |
|---|---|---|---|
| Register/login/me | ✔ | ✔ | ✔ |
| List/change user roles | ✔ | ✖ | ✖ |
| Create project | ✔ | ✔ | ✖ |
| Read project | ✔ (all) | member/owner | member/owner |
| Update project / manage members | ✔ | owner only | ✖ |
| Archive/delete project | ✔ | owner (archive only) | ✖ |
| Create/update deployment | ✔ | member | ✖ |
| Delete deployment | ✔ | ✖ | ✖ |
| Create/update incident | ✔ | member | ✖ |
| Delete incident | ✔ | ✖ | ✖ |
| Read deployments/incidents/analytics | ✔ | member | member |
| Read activity logs | ✔ (all) | own projects | own projects |

Membership rule implemented once in `projects.service.assertProjectAccess(userId, role, projectId, requiredAccess: "read" | "write" | "owner")` and reused by deployment, incident, analytics and activity services. Non-members receive `404 NOT_FOUND` (not 403) to avoid leaking project existence.

## 5. Frontend Architecture

### 5.1 Layers
```
Pages (route-level, compose components, own data hooks)
  → Components (presentational, shadcn/ui based; no API calls)
    → Hooks (data fetching + mutation state: useProjects, useDeployments…)
      → API Services (Axios functions, one file per module; typed)
        → axiosInstance (baseURL, interceptors, token handling)
```
Rule: components never import `axios`; pages never build URLs.

### 5.2 Routing
| Route | Page | Guard |
|---|---|---|
| `/login`, `/register` | AuthPages | public-only |
| `/` | DashboardPage | auth |
| `/projects` | ProjectsPage | auth |
| `/projects/:projectId` | ProjectDetailPage (tabs: Overview, Deployments, Incidents, Activity) | auth + membership (API enforced) |
| `/deployments` | DeploymentsPage (cross-project list) | auth |
| `/incidents` | IncidentsPage (cross-project list) | auth |
| `/analytics` | AnalyticsPage | auth |
| `/activity` | ActivityPage | auth |
| `/admin/users` | UsersAdminPage | auth + role=admin |
| `*` | NotFoundPage | — |

Guards: `<ProtectedRoute>` and `<RoleRoute roles={[...]}>`. UI hides actions the role cannot perform, but the **API is the source of truth** for authorization.

### 5.3 Frontend Folder Structure
```
client/
├── src/
│   ├── main.tsx
│   ├── App.tsx                    # router + providers
│   ├── api/
│   │   ├── axiosInstance.ts       # interceptors, refresh queue
│   │   ├── auth.api.ts
│   │   ├── projects.api.ts
│   │   ├── deployments.api.ts
│   │   ├── incidents.api.ts
│   │   ├── analytics.api.ts
│   │   ├── activity.api.ts
│   │   └── users.api.ts
│   ├── context/
│   │   └── AuthContext.tsx
│   ├── hooks/
│   │   ├── useAuth.ts
│   │   ├── useProjects.ts
│   │   ├── useDeployments.ts
│   │   ├── useIncidents.ts
│   │   ├── useAnalytics.ts
│   │   ├── useActivity.ts
│   │   └── useDebounce.ts
│   ├── pages/
│   │   ├── auth/ (LoginPage, RegisterPage)
│   │   ├── dashboard/DashboardPage.tsx
│   │   ├── projects/ (ProjectsPage, ProjectDetailPage)
│   │   ├── deployments/DeploymentsPage.tsx
│   │   ├── incidents/IncidentsPage.tsx
│   │   ├── analytics/AnalyticsPage.tsx
│   │   ├── activity/ActivityPage.tsx
│   │   ├── admin/UsersAdminPage.tsx
│   │   └── NotFoundPage.tsx
│   ├── components/
│   │   ├── ui/                    # shadcn/ui generated components
│   │   ├── layout/ (AppShell, Sidebar, Topbar)
│   │   ├── common/ (DataTable, Pagination, StatusBadge, SeverityBadge,
│   │   │            EmptyState, ErrorState, LoadingSkeleton, ConfirmDialog, StatCard)
│   │   ├── projects/ (ProjectCard, ProjectForm, MemberManager)
│   │   ├── deployments/ (DeploymentTable, DeploymentForm, DeploymentFilters)
│   │   ├── incidents/ (IncidentTable, IncidentForm, IncidentTimeline)
│   │   ├── analytics/ (DeploymentTrendChart, SuccessRateChart, SeverityChart)
│   │   └── routing/ (ProtectedRoute, RoleRoute)
│   ├── types/                     # mirrors API contracts
│   │   ├── api.ts (envelopes) · user.ts · project.ts · deployment.ts
│   │   └── incident.ts · analytics.ts · activity.ts
│   ├── lib/
│   │   ├── utils.ts               # shadcn cn()
│   │   ├── constants.ts
│   │   └── formatters.ts          # dates, durations
│   └── styles/index.css
├── components.json                # shadcn config
├── tailwind.config.ts
├── vite.config.ts                 # alias @ → src, dev proxy /api → :5000
├── tsconfig.json
├── .env.example                   # VITE_API_BASE_URL
└── package.json
```

### 5.4 UI Conventions
- Every data view implements **loading, error, empty and success** states.
- Forms: controlled components with client-side validation mirroring server rules; server `details` mapped to field errors.
- Status/severity colours centralised in `StatusBadge`/`SeverityBadge`.
- Destructive actions always use `ConfirmDialog`.
- Dev proxy in Vite avoids CORS problems locally; CORS allow-list still configured for production.

## 6. Cross-Cutting Concerns

| Concern | Approach |
|---|---|
| Validation | Zod on server (body, query, params); lightweight inline validation on client |
| Security headers | `helmet` defaults |
| NoSQL injection | Zod type-coercion rejects object operators; additionally strip `$`/`.` keys in a small sanitiser middleware (no extra dependency) |
| Logging | `morgan` (dev/combined); errors logged once in error handler; no passwords/tokens in logs |
| Config | Env validated on boot; `.env` never committed |
| Time | All timestamps UTC ISO-8601; formatting only in UI |
| Idempotent seed | `npm run seed` wipes and recreates demo data; guarded against `NODE_ENV=production` |
| API versioning | Prefix `/api/v1` |
| Health check | `GET /api/v1/health` (no auth) |

## 7. Module Dependency Map
```
auth ───────► users
projects ───► users (membership)
deployments ► projects (access check) ─► activity (log)
incidents ──► projects (access check), deployments (optional link validation) ─► activity
analytics ──► projects (scope), deployments, incidents (aggregations)
dashboard ──► analytics, activity, projects
activity ───► projects (scope for reads)
```
No circular dependencies. `activity.service` has no outbound module dependencies except for read-scoping via `projects.service`.

## 8. Risks and Mitigations (72-hour context)
| Risk | Mitigation |
|---|---|
| Copilot generates sprawling code | Phase-scoped prompts, `.github/copilot-instructions.md`, review every diff |
| Auth refresh flow eats time | Implement backend refresh in Phase 2; frontend interceptor in Phase 7 with a fallback: if behind schedule, extend access token to 2h and document it |
| Analytics aggregations get complex | Fixed set of 4 aggregations only (see API spec) |
| Frontend scope creep | shadcn components + shared `DataTable`; no custom design system |
| Tests neglected | Each phase has mandatory tests in the acceptance criteria |

## 9. What Comes Next
Section 2 delivers DATABASE_SCHEMA.md and API_SPECIFICATION.md, which refine the module and permission decisions above into exact fields, indexes and endpoints.
