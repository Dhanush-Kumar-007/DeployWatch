---
applyTo: "server/**/*.ts"
---

# DeployWatch backend instructions

Before changing backend code, inspect the target file, its neighboring module files, imports/callers, relevant tests, server scripts, and the applicable sections of `SYSTEM_ARCHITECTURE.md` and `PROJECT_OVERVIEW.md`. Reuse existing middleware, helpers, naming, and response patterns; do not assume files or abstractions exist.

## Stack and module shape

- Use strict TypeScript with Express, Node.js, Mongoose, and CommonJS output. Preserve the existing `server/tsconfig.json` and Jest/ts-jest module setup.
- Implement features in feature-first folders: `server/src/modules/<feature>/{routes,controller,service,model,schema}` as appropriate.
- Keep the app factory in `src/app.ts` free of `listen()`. Process startup, database connection, and graceful shutdown belong in `src/server.ts`.
- Keep shared errors, middleware, utilities, constants, and Express type augmentation in the existing `src/common/` locations.

## Layering rules

- Routes wire the path, authentication/authorization middleware, Zod validation, and controller. No business logic.
- Controllers are thin: use validated input, invoke a service, and return the standard response. Never access Mongoose or enforce domain rules here.
- Services own business rules, membership checks, Mongoose access, and explicit activity logging. They must not import or accept Express `req`/`res`.
- Models contain Mongoose schema definitions, indexes, and serialization transforms only; never import services.
- A module may use another module only through its exported service functions. Never import another module's model directly; Mongoose string references for `populate` are allowed.
- Keep services testable and avoid repository layers or abstractions not specified by the architecture.

## Request handling and API contract

- Mount APIs under `/api/v1`; preserve middleware ordering and the established router structure.
- Validate every body, query, and params object using a feature-colocated Zod schema and shared `validate(schema)` middleware. Infer types from schemas where practical.
- Use the standard success shape `{ success: true, data, meta? }`; list pagination uses offset `page`/`limit`, default 10 and maximum 50.
- Use errors through `AppError(statusCode, code, message, details?)`, wrap async controllers with `asyncHandler`, and let the final centralized error handler produce `{ success: false, error: { code, message, details? } }`.
- Use only documented error codes/statuses. Do not catch and suppress errors or invent endpoint-specific envelopes.

## Authorization and security

- Access JWTs are 15 minutes; refresh JWTs are 7 days and delivered only through the `httpOnly`, `SameSite=Lax` refresh cookie scoped to `/api/v1/auth` (secure in production). Do not expose passwords or tokens in responses/logs, or persist access tokens in browser localStorage.
- Passwords use bcrypt with 12 rounds outside tests and are excluded from normal Mongoose selections/responses.
- Use `authenticate` then optional `authorize(...roles)` followed by validation, as applicable. Services must enforce project membership using `projects.service.assertProjectAccess(userId, role, projectId, requiredAccess)`.
- Non-members receive `404 NOT_FOUND`, not `403`, for project-scoped resources. UI authorization is not a security boundary.
- Preserve input sanitization against NoSQL operators, auth rate limits, Helmet, CORS allow-list, request IDs, and secret-safe logging.
- Validate environment variables with the existing Zod-validated config at boot. Never commit secrets.

## Mongoose and domain rules

- Use references across collections and only bounded embedded data (for example `project.members`, `incident.updates`). Store and index `projectId` on child documents.
- Define indexes for fields used to filter, scope, sort, or look up records; follow nearby schema conventions and avoid speculative indexes.
- Expose `id` as a string and hide `_id` through the established `toJSON` transform.
- Enforce deployment and incident transitions in services. Terminal deployment statuses set `finishedAt`; resolving an incident sets `resolvedAt`. An incident's optional deployment must share its project.
- Do not automatically create incidents for failed production deployments. Do not soft-delete deployments or incidents; project archival uses `isArchived`.
- Record every required project, deployment, incident, and membership mutation by explicit `activityService.log()` calls in the service operation. Avoid hidden Mongoose hooks.
- Use MongoDB aggregation pipelines for dashboard/analytics work in `analytics.service`, not application-side full collection scans.
- Keep timestamps UTC and return API dates as ISO-8601.

## Tests and verification

- Use Jest, ts-jest, Supertest, and `mongodb-memory-server`. Prefer integration tests against the in-memory database for actual Mongoose queries and indexes.
- Keep controllers covered through HTTP requests against the app factory and test services for business rules where the current test structure permits.
- Follow existing setup, factories, cleanup, and test scripts. Inspect `server/package.json` before selecting a command.
- After changes, run the smallest relevant test/type-check command and report its result accurately.
