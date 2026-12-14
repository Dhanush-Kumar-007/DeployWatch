# DeployWatch API Cheatsheet

Generated from the actual server routes, Zod schemas, services, and presenters under `server/src/`.

## Global Conventions

- **Base URL:** `/api/v1`
- **Auth:** `Authorization: Bearer <accessToken>` (in-memory JWT); refresh token stored in httpOnly cookie `refreshToken` (path `/api/v1/auth`).
- **Success Envelope:** `{ "success": true, "data": <T>, "meta"?: { "page": number, "limit": number, "total": number, "totalPages": number } }`
- **Error Envelope:** `{ "success": false, "error": { "code": string, "message": string, "details"?: Array<{ "path": string, "message": string }> } }`
- **Error Codes:** `VALIDATION_ERROR` (400), `UNAUTHENTICATED` (401), `TOKEN_EXPIRED` (401), `FORBIDDEN` (403), `NOT_FOUND` (404), `CONFLICT` (409), `INVALID_STATE_TRANSITION` (422), `RATE_LIMITED` (429), `INTERNAL_ERROR` (500).
- **Pagination defaults:** `page = 1` (min 1), `limit = 10` (min 1, max 50).
- **Roles:** `admin | developer | viewer`.

---

## Health (`server/src/routes/health.routes.ts`)

| Method | Path | Auth | Success |
|---|---|---|---|
| `GET` | `/api/v1/health` | Public | `200` `{ status: "ok", uptime: number, timestamp: string }` |

---

## Auth (`server/src/modules/auth/auth.routes.ts`)

| Method | Path | Auth | Body / Cookie | Success | Errors |
|---|---|---|---|---|---|
| `POST` | `/api/v1/auth/register` | Public (rate-limited 10/15m) | `{ name: string(2..50), email: email, password: string(8..72, letter+digit) }` | `201` `{ user, accessToken }` + sets `refreshToken` cookie | `400`, `409`, `429` |
| `POST` | `/api/v1/auth/login` | Public (rate-limited 10/15m) | `{ email: email, password: string(min 1) }` | `200` `{ user, accessToken }` + sets `refreshToken` cookie | `400`, `401`, `429` |
| `POST` | `/api/v1/auth/refresh` | Cookie `refreshToken` | — | `200` `{ accessToken }` | `401` |
| `POST` | `/api/v1/auth/logout` | Public | — | `200` `{ message: "Logged out" }` (clears cookie) | — |
| `GET` | `/api/v1/auth/me` | `authenticate` | — | `200` `{ user }` | `401`, `404` |

`User` shape: `{ id, name, email, role, isActive, createdAt, updatedAt }`. First registered user becomes `admin`; subsequent registrations default to `developer`.

---

## Users (`server/src/modules/users/users.routes.ts`)

| Method | Path | Who | Query / Body | Success | Errors |
|---|---|---|---|---|---|
| `GET` | `/api/v1/users` | `admin` | Query: `page?`, `limit?`, `role?`, `search? (max 50)` | `200` `User[]` + `meta` | `400`, `401`, `403` |
| `PATCH` | `/api/v1/users/:id/role` | `admin` | Params: `id` (ObjectId); Body: `{ role: "admin" \| "developer" \| "viewer" }` | `200` `{ user }` | `400`, `401`, `403` (self-change blocked), `404` |

Note: There is no non-admin user-lookup endpoint; only `admin` can call `GET /api/v1/users`.

---

## Projects (`server/src/modules/projects/projects.routes.ts`)

| Method | Path | Who | Query / Body | Success | Errors |
|---|---|---|---|---|---|
| `POST` | `/api/v1/projects` | `admin`, `developer` | `{ name: string(3..80), key: string(/^[A-Z][A-Z0-9]{1,9}$/, uppercased), description?: string(max 500), repositoryUrl?: http(s) URL }` | `201` `{ project }` (detail) | `400`, `401`, `403`, `409` |
| `GET` | `/api/v1/projects` | Any authed | Query: `page?`, `limit?`, `search? (max 50)`, `archived?: "true" \| "false" \| "all"` (default `"false"`) | `200` `ProjectListItem[]` + `meta` | `400`, `401` |
| `GET` | `/api/v1/projects/:id` | Read access | Params: `id` | `200` `{ project }` (detail) | `400`, `401`, `404` |
| `PATCH` | `/api/v1/projects/:id` | Owner or `admin` | Body (`>=1` field): `{ name?, description?, repositoryUrl? }` (`key` immutable) | `200` `{ project }` (detail) | `400`, `401`, `403`, `404`, `409` (archived) |
| `POST` | `/api/v1/projects/:id/archive` | Owner or `admin` | — | `200` `{ project }` (detail) | `400`, `401`, `403`, `404`, `409` |
| `POST` | `/api/v1/projects/:id/unarchive` | Owner or `admin` | — | `200` `{ project }` (detail) | `400`, `401`, `403`, `404`, `409` |
| `DELETE` | `/api/v1/projects/:id` | `admin` | — (hard deletes project + deployments + incidents; keeps activity logs) | `200` `{ message: "Project deleted" }` | `400`, `401`, `403`, `404` |
| `POST` | `/api/v1/projects/:id/members` | Owner or `admin` | `{ userId: ObjectId }` | `201` `{ project }` (detail) | `400`, `401`, `403`, `404`, `409` |
| `DELETE` | `/api/v1/projects/:id/members/:userId` | Owner or `admin` | Params: `id`, `userId` | `200` `{ project }` (detail) | `400`, `401`, `403`, `404` |

- `ProjectListItem`: `{ id, name, key, description?, repositoryUrl?, ownerId, isArchived, owner: { id, name, email }, memberCount, createdAt, updatedAt }`.
- `ProjectDetail`: `ProjectListItem` + `members: Array<{ user: { id, name, email, role }, addedAt }>` + `myAccess: "admin" | "owner" | "member"`.
- Access rules: non-members receive `404` on all project-scoped routes; `viewer` members have `read` access (`403` on `write`); archived projects reject `write`/`owner` operations with `409` (except `archive`/`unarchive`/`delete`).

---

## Deployments (`server/src/modules/deployments/deployments.routes.ts`)

| Method | Path | Who | Query / Body | Success | Errors |
|---|---|---|---|---|---|
| `POST` | `/api/v1/deployments` | Project `write` (`admin` or `developer` owner/member) | `{ projectId: ObjectId, environment: "development"\|"staging"\|"production", version: string(1..50), branch?: string(1..100, default "main"), commitSha?: /^[a-f0-9]{7,40}$/i, notes?: string(max 1000) }` | `201` `{ deployment }` | `400`, `401`, `403`, `404`, `409` |
| `GET` | `/api/v1/deployments` | Any authed (scoped) | Query: `page?`, `limit?`, `projectId?`, `environment?`, `status?`, `sortBy?: "startedAt"\|"createdAt"\|"updatedAt"\|"version"\|"status"\|"environment"` (default `"startedAt"`), `sortOrder?: "asc"\|"desc"` (default `"desc"`) | `200` `Deployment[]` + `meta` | `400`, `401`, `404` |
| `GET` | `/api/v1/deployments/:id` | Project `read` | Params: `id` | `200` `{ deployment }` | `400`, `401`, `404` |
| `PATCH` | `/api/v1/deployments/:id` | Project `write` | Body (`>=1` field): `{ version?, branch?, commitSha?, notes?, status? }` | `200` `{ deployment }` | `400`, `401`, `403`, `404`, `409`, `422` |
| `PATCH` | `/api/v1/deployments/:id/status` | Project `write` | `{ status: DeploymentStatus }` | `200` `{ deployment }` | `400`, `401`, `403`, `404`, `409`, `422` |
| `DELETE` | `/api/v1/deployments/:id` | Project `write` | Params: `id` | `200` `{ message: "Deployment deleted" }` | `400`, `401`, `403`, `404`, `409` |

- `Deployment` shape: `{ id, projectId, environment, version, branch, commitSha?, status, triggeredById, triggeredBy: { id, name, email } | null, notes?, startedAt, finishedAt?, durationSeconds?, createdAt, updatedAt }`.
- **Deployment status transitions:**
  - `pending` → `in_progress`, `success`, `failed`
  - `in_progress` → `success`, `failed`, `rolled_back`
  - `success` → `rolled_back`
  - `failed` → `rolled_back`
  - `rolled_back` → `[]` (terminal)

---

## Incidents (`server/src/modules/incidents/incidents.routes.ts`)

| Method | Path | Who | Query / Body | Success | Errors |
|---|---|---|---|---|---|
| `POST` | `/api/v1/incidents` | Project `write` | `{ projectId: ObjectId, deploymentId?: ObjectId, title: string(5..120), description?: string(max 2000), severity: "low"\|"medium"\|"high"\|"critical", assigneeId?: ObjectId }` | `201` `{ incident }` | `400`, `401`, `403`, `404`, `409` |
| `GET` | `/api/v1/incidents` | Any authed (scoped) | Query: `page?`, `limit?`, `projectId?`, `severity?`, `status?`, `deploymentId?`, `assigneeId?`, `sortBy?: "createdAt"\|"updatedAt"\|"severity"\|"status"\|"resolvedAt"` (default `"createdAt"`), `sortOrder?: "asc"\|"desc"` (default `"desc"`) | `200` `Incident[]` + `meta` | `400`, `401`, `404` |
| `GET` | `/api/v1/incidents/:id` | Project `read` | Params: `id` | `200` `{ incident }` | `400`, `401`, `404` |
| `PATCH` | `/api/v1/incidents/:id` | Project `write` | Body (`>=1` field): `{ title?, description?, severity?, status?, assigneeId?: ObjectId\|null, deploymentId?: ObjectId\|null }` | `200` `{ incident }` | `400`, `401`, `403`, `404`, `409`, `422` |
| `PATCH` | `/api/v1/incidents/:id/status` | Project `write` | `{ status: IncidentStatus, message?: string(1..1000) }` | `200` `{ incident }` | `400`, `401`, `403`, `404`, `409`, `422` |
| `POST` | `/api/v1/incidents/:id/updates` | Project `write` | `{ message: string(1..1000), status?: IncidentStatus }` | `201` `{ incident }` | `400`, `401`, `403`, `404`, `409`, `422` |
| `DELETE` | `/api/v1/incidents/:id` | Project `write` | Params: `id` | `200` `{ message: "Incident deleted" }` | `400`, `401`, `403`, `404`, `409` |

- `Incident` shape: `{ id, projectId, deploymentId?, title, description?, severity, status, reportedById, reportedBy: { id, name, email } | null, assigneeId?, assignee?: { id, name, email } | null, updates: Array<{ message, previousStatus?, status?, authorId, author: { id, name } | null, createdAt }>, resolvedAt?, createdAt, updatedAt }`.
- **Incident status transitions:**
  - `open` → `investigating`, `mitigated`, `resolved`
  - `investigating` → `mitigated`, `resolved`
  - `mitigated` → `resolved`, `investigating`
  - `resolved` → `[]` (terminal)

---

## Activity (`server/src/modules/activity/activity.routes.ts`)

| Method | Path | Who | Query | Success | Errors |
|---|---|---|---|---|---|
| `GET` | `/api/v1/activity` | Any authed (`admin` sees all incl. `user.*`; non-admin sees accessible projects only) | `page?`, `limit?`, `projectId?`, `entityType?: "user"\|"project"\|"deployment"\|"incident"`, `action?: ActivityAction` | `200` `ActivityItem[]` + `meta` | `400`, `401`, `404` |

- `ActivityItem`: `{ id, action, entityType, entityId, projectId?, metadata, actor: { id, name } | null, createdAt }`.

---

## Dashboard (`server/src/modules/dashboard/dashboard.routes.ts`)

| Method | Path | Who | Success | Errors |
|---|---|---|---|---|
| `GET` | `/api/v1/dashboard/summary` | Any authed (scoped; `admin` sees all) | `200` `{ totals: { projects, deployments30d, openIncidents, successRate30d }, deploymentsByStatus, openIncidentsBySeverity, recentDeployments, recentIncidents, recentActivity }` | `401` |

- `recentDeployments` (max 5): `{ id, projectId, projectKey, projectName, environment, version, status, startedAt }`.
- `recentIncidents` (max 5): `{ id, projectId, projectKey, title, severity, status, createdAt }`.
- `recentActivity` (max 8): `ActivityItem[]`.

---

## Analytics (`server/src/modules/analytics/analytics.routes.ts`)

| Method | Path | Who | Query | Success | Errors |
|---|---|---|---|---|---|
| `GET` | `/api/v1/analytics/overview` | Any authed (scoped; `projectId` requires `read`) | `projectId?`, `days?: "7" \| "30" \| "90"` (default `"30"`) | `200` `{ range: { days, from, to }, deploymentFrequency, deploymentSummary, deploymentsByEnvironment, incidents }` | `400`, `401`, `404` |
