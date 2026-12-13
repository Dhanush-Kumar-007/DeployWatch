---
applyTo: "server/src/modules/**/*.ts,server/src/config/db.ts,server/src/scripts/**/*.ts,server/tests/**/*.ts"
---

# DeployWatch database and Mongoose instructions

Before altering database code, inspect the existing schema, service queries, tests/factories, indexes, and `SYSTEM_ARCHITECTURE.md` / `PROJECT_OVERVIEW.md`. Confirm how the current code serializes IDs and handles timestamps before proposing a schema change. Do not create application functionality outside the request.

## MongoDB and Mongoose conventions

- MongoDB is accessed through Mongoose in the Express server. Keep database connection/disconnection in the existing config/startup flow.
- Define schemas and model types within their feature module. Models own schema structure, indexes, and serialization—not business logic, authorization, activity side effects, or HTTP behavior.
- Prefer references between collections. Embed only small, bounded data that is always read with its parent, such as project members and incident updates. Never embed unbounded deployments or incidents in a project.
- Denormalize `projectId` on child documents to support project-scoped queries and authorization. Add indexes for actual filtering, scoping, sorting, and lookup patterns; avoid speculative or redundant indexes.
- Expose `_id` as string `id` through the established `toJSON` transform. Keep internal Mongoose identifiers out of the public API shape.
- Preserve project-only soft archival with `isArchived`. Deployments and incidents remain historical records; do not add soft deletion to them.
- Store timestamps consistently in UTC and serialize as ISO-8601.

## Query and domain integrity

- Services own Mongoose reads/writes and domain invariants. Routes/controllers must not query models.
- Check project membership using the shared projects service before project-scoped data access. Non-members should receive `NOT_FOUND` to avoid leaking project existence.
- Ensure optional incident `deploymentId` references a deployment in the same project.
- Enforce deployment lifecycle transitions and set `finishedAt` automatically on terminal states. Enforce incident lifecycle transitions and set `resolvedAt` when resolved.
- Never infer or create an incident automatically from a failed deployment.
- Use explicit `activityService.log()` calls in the relevant mutation service operations; do not use schema hooks for hidden audit side effects.
- Use MongoDB aggregation pipelines for dashboard and analytics calculations in `analytics.service`. Avoid loading full collections and calculating aggregates in Node.
- Avoid unsafe dynamic query construction. Inputs must pass the established Zod validation and NoSQL sanitization path; never pass unchecked client objects directly as filters or updates.

## Schema and data changes

- Preserve backward compatibility with existing documents where feasible. Inspect seed data and test factories before changing required fields, enums, defaults, or serialization.
- Keep enums/status values aligned with shared server constants and documented API/domain rules.
- Do not add a migration framework or alter existing data destructively unless the user explicitly requests it and the plan is clear.
- The seed command is expected to be idempotent and guarded from running in production; preserve those safeguards if touching seed code.

## Verification

- Database-facing tests use `mongodb-memory-server`; do not substitute mocked Mongoose for integration coverage of queries, indexes, or serialization.
- Run the targeted existing database/module tests and report the exact command and outcome.
