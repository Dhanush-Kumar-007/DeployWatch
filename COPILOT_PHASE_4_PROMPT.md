# PHASE 4 — Project Management CRUD (+ Activity Logging Service)

**Objective:** Project CRUD, archive/unarchive, membership management, the reusable project-access check used by every later module, and the activity-log service and read endpoint. Admin role changes (Phase 3) start writing activity logs here.

**Credit-saving rules built into the prompt:** write all files in one pass, run typecheck and tests once, fix only real failures, no refactors, no extra features.

**Dependencies:** none new.

**Design decisions locked in this phase**

| Decision | Detail |
|---|---|
| Access levels | `read` = owner or member (any role). `write` = owner/member **and** global role admin/developer (viewer → 403). `owner` = project owner (or admin) only. Non-members and non-admins get **404**, never 403, to hide existence. |
| Archived projects | Read-only. `write`/`owner` checks on an archived project → 409 CONFLICT, except archive-state changes and delete (which pass `allowArchived`). |
| Owner | Implicit member; not stored in `members`. |
| Delete | Admin only, hard delete with cascade of that project's deployments and incidents. **Documented exception** to "modules talk only through services": `projects.service` imports the Deployment, Incident models for this one cascade function. Activity logs are kept. |
| Activity logging | `logActivity()` is awaited but **best-effort**: a logging failure is logged to the console and never fails the business operation. |
| Response shape | List item: project fields + `owner {id,name,email}` + `memberCount`. Detail: that + `members [{ user {id,name,email,role}, addedAt }]` + `myAccess` (`admin` \| `owner` \| `member`). Built by one presenter function in the service. |

**API endpoints**

| Method | Path | Who | Body / query | Success | Errors |
|---|---|---|---|---|---|
| POST | `/api/v1/projects` | admin, developer | `{ name, key, description?, repositoryUrl? }` | 201 `{ project }` (detail shape) | 400, 403 (viewer), 409 key taken |
| GET | `/api/v1/projects` | any authed | `page, limit, search?, archived=false\|true\|all` (default false) | 200 `[items]` + meta | 400 |
| GET | `/api/v1/projects/:id` | read access | — | 200 `{ project }` (detail) | 400 id, 404 |
| PATCH | `/api/v1/projects/:id` | owner/admin | `{ name?, description?, repositoryUrl? }` (≥1 field, `key` immutable) | 200 `{ project }` | 400, 403, 404, 409 archived |
| POST | `/api/v1/projects/:id/archive` | owner/admin | — | 200 `{ project }` | 403, 404, 409 already archived |
| POST | `/api/v1/projects/:id/unarchive` | owner/admin | — | 200 `{ project }` | 403, 404, 409 not archived |
| DELETE | `/api/v1/projects/:id` | admin | — | 200 `{ message }` | 403, 404 |
| POST | `/api/v1/projects/:id/members` | owner/admin | `{ userId }` | 201 `{ project }` | 400, 403, 404 (project or user), 409 owner/duplicate |
| DELETE | `/api/v1/projects/:id/members/:userId` | owner/admin | — | 200 `{ project }` | 403, 404 (project or not a member) |
| GET | `/api/v1/activity` | any authed | `page, limit, projectId?, entityType?, action?` | 200 `[items]` + meta (items include `actor {id,name}`) | 400, 404 (no access to projectId) |

**Database changes:** none (models exist). No new indexes needed.

**Exact expected files** (under `server/`)
```
src/modules/projects/projects.schema.ts
src/modules/projects/projects.service.ts
src/modules/projects/projects.controller.ts
src/modules/projects/projects.routes.ts
src/modules/activity/activity.service.ts
src/modules/activity/activity.schema.ts
src/modules/activity/activity.controller.ts
src/modules/activity/activity.routes.ts
tests/projects.test.ts
tests/activity.test.ts
```
Modified: `src/routes/index.ts` (mount `/projects`, `/activity`), `src/modules/users/users.service.ts` (log role changes), `tests/setup/factories.ts` (add `createProject`), `tests/setup/testHelpers.ts` (only if needed), `tests/users.test.ts` (one added test).

---

## COPY EVERYTHING BELOW INTO A FRESH COPILOT CHAT

````
ROLE
You are implementing PHASE 4 (Project management CRUD + activity logging) of DeployWatch, a MERN + TypeScript deployment and incident management platform. Implement ONLY this phase. Phases 0–3 are already complete, tested and tagged. Do not build deployment or incident features. I am low on credits: write all files in one pass, run typecheck and the tests once, fix only real failures, and do not refactor, rename, or "improve" anything outside this prompt.

WORKFLOW — follow these 7 steps in order and label each in your reply:
1. READ INSTRUCTIONS — open .github/copilot-instructions.md and obey it. If this prompt conflicts with it, stop and tell me.
2. INSPECT — list server/src (especially modules/users, modules/projects/project.model.ts, modules/activity/activity.model.ts, modules/deployments/deployment.model.ts, modules/incidents/incident.model.ts, common/*, routes/index.ts) and server/tests (setup/factories.ts, setup/testHelpers.ts, setup/mongo-memory.ts). Tell me what exists and what is missing. Read users.service.ts, the three auth/authorize middleware files and one existing test file so your code matches existing conventions exactly (import style, error helpers, how controllers read req.validatedQuery, how tests log in). Never overwrite an existing file without telling me.
3. PLAN — list files to create, files to modify, commands to run. Then continue without waiting for me.
4. IMPLEMENT — only this phase.
5. RUN — run the verification commands at the end and show real output (suite and test counts).
6. FIX — fix errors caused by your own work (max 3 attempts per error). Never weaken or delete tests to make them pass. Never add packages. If still failing, stop and report the exact error.
7. SUMMARIZE — files created/modified, commands run with ACTUAL results, deviations, anything unverified. Never claim something works unless you ran it.

GLOBAL RULES
- Stack is locked (React/TS/Vite/Tailwind/shadcn/Router/Axios/Recharts; Node/Express/TS/MongoDB/Mongoose; JWT+bcrypt; Jest+Supertest). No new packages. Do NOT run `npm audit fix` or upgrade any dependency.
- TypeScript strict; no `any`; no unused code.
- Layering: routes -> controllers -> services -> models. Controllers are thin and never call Mongoose. Services never touch req/res. Throw AppError (existing helpers) for expected failures.
- Envelopes: success { success: true, data, meta? }; error { success: false, error: { code, message, details? } }. JSON exposes `id`. Reference fields end in `Id`.
- Use req.validatedQuery for validated query params (Express 5: never assign req.query). Escape regex special characters in any search term. Compare ObjectIds as strings (String(a) === String(b)) or with .equals().

TASKS

1. activity/activity.service.ts
   - logActivity({ actorId, projectId?, entityType, entityId, action, metadata? }): creates an ActivityLog. Best-effort: wrap in try/catch, console.error on failure, never throw.
   - listActivity({ user: { id, role }, page, limit, projectId?, entityType?, action? }): newest first (createdAt desc). Admin sees everything. Non-admin sees only logs whose projectId is in getAccessibleProjectIds (from projects.service, below); logs without a projectId (e.g. user.role_changed) are admin-only. If projectId is supplied, first call assertProjectAccess(read) so a non-member gets 404. Populate the actor name and return each item as { id, action, entityType, entityId, projectId, metadata, actor: { id, name } | null, createdAt }. Return items plus total for pagination meta.
2. activity/activity.schema.ts — query schema: page, limit (existing pagination rules), projectId (optional objectIdSchema), entityType (optional enum), action (optional enum).
3. activity/activity.controller.ts + activity.routes.ts — GET / with authenticate + validate(query); responds with data = items and meta via buildMeta.

4. projects/projects.schema.ts (all body schemas .strict()):
   - createProjectBody: name (trim, 3–80), key (trim, uppercase it, then must match /^[A-Z][A-Z0-9]{1,9}$/), description (optional, max 500), repositoryUrl (optional, valid URL starting with http:// or https://).
   - updateProjectBody: name?, description?, repositoryUrl? (same rules); at least one field required; `key`, `ownerId`, `isArchived`, `members` are rejected by strictness.
   - listProjectsQuery: page, limit, search (optional trimmed max 50), archived enum "true"|"false"|"all" default "false".
   - params: idParams { id: objectIdSchema }; memberParams { id: objectIdSchema, userId: objectIdSchema }; addMemberBody { userId: objectIdSchema } strict.
5. projects/projects.service.ts — export these functions:
   - assertProjectAccess(user: { id, role }, projectId, level: "read" | "write" | "owner", options?: { allowArchived?: boolean }): loads the project (404 NOT_FOUND if the id is unknown). Admin passes every level. Non-admin: if not owner and not a member -> 404 NOT_FOUND (same message as unknown id). "read": owner or member. "write": owner or member AND global role in [admin, developer], else 403 FORBIDDEN. "owner": owner only, else 403 FORBIDDEN. For "write" and "owner", if project.isArchived and !options.allowArchived -> 409 CONFLICT "Project is archived". Return the project document (and the caller's access label "admin" | "owner" | "member").
   - getAccessibleProjectIds(user): admin -> a marker meaning "all" (use a discriminated return such as { all: true } | { all: false, ids: ObjectId[] }); others -> ids of projects where they are owner or member.
   - createProject(user, input): owner = requester. Duplicate key -> 409 CONFLICT "Project key already in use" (catch duplicate-key error or pre-check). Log project.created (entityType project, entityId project id, projectId project id, metadata { key }). Return detail presenter output.
   - listProjects(user, query): scope by getAccessibleProjectIds; archived filter (false -> isArchived false; true -> true; all -> no filter); search matches name OR key case-insensitively (escaped regex); sort createdAt desc; skip/limit; populate owner (id,name,email); memberCount = members.length. Return { items, total }.
   - getProject(user, id): assertProjectAccess read; return detail presenter output (populate owner and members.userId with id,name,email,role; include myAccess).
   - updateProject(user, id, input): assertProjectAccess owner; apply fields; log project.updated with metadata { fields: [names changed] }; return detail.
   - archiveProject / unarchiveProject(user, id): assertProjectAccess owner with allowArchived true; archive when already archived -> 409 CONFLICT "Project is already archived"; unarchive when not archived -> 409 CONFLICT "Project is not archived". Archive logs project.archived; unarchive logs project.updated with metadata { isArchived: false }. Return detail.
   - deleteProject(user, id): admin only is enforced at the route with authorize("admin"); load project (404 if missing); delete Deployment and Incident documents where projectId = id (this is the ONE documented cross-module exception: import those two models here and add a short comment explaining it), then delete the project; keep activity logs; log project.deleted (entityType project, entityId id, projectId id, metadata { key, name }). Return void.
   - addMember(user, id, userId): assertProjectAccess owner; the target user must exist and be active (404 NOT_FOUND "User not found" otherwise — use users.service, adding a small lookup function there only if none exists); if userId equals ownerId -> 409 CONFLICT "User is the project owner"; if already a member -> 409 CONFLICT "User is already a member"; push { userId, addedAt }; log project.member_added with metadata { userId }; return detail.
   - removeMember(user, id, userId): assertProjectAccess owner; if userId is not in members -> 404 NOT_FOUND "Member not found"; remove; log project.member_removed with metadata { userId }; return detail.
   Keep one presenter for list items and one for detail; no password or other private fields may appear in any response.
6. projects/projects.controller.ts + projects.routes.ts — mount per the endpoint table. POST "/" uses authorize("admin","developer"); DELETE "/:id" uses authorize("admin"); every route uses authenticate and validate. Status codes: create 201, add member 201, everything else 200. DELETE responds data { message: "Project deleted" }.
7. routes/index.ts — mount "/projects" and "/activity".
8. users/users.service.ts — in the role-change function, after the update succeeds call logActivity({ actorId: requester id, entityType "user", entityId target id, action "user.role_changed", metadata { from, to } }) with no projectId. Remove the "added in Phase 4" comment.

9. Tests (Supertest + useTestDb; BCRYPT_SALT_ROUNDS is 4). Add createProject({ ownerId, members?, isArchived?, key?, name? }) to tests/setup/factories.ts (inserts directly via the model; generate unique keys automatically). Use existing helpers to log in as admin, developers and a viewer.
   tests/projects.test.ts — at least these cases:
   Create: developer creates -> 201, owner is requester, key uppercased, myAccess "owner"; viewer -> 403; no token -> 401; duplicate key -> 409; invalid key and short name -> 400; extra field `ownerId` -> 400; a project.created log row exists.
   List: admin sees all projects; developer sees only owned + member projects; viewer who is a member sees that project; non-member project is excluded; search by name and by key; default excludes archived, archived=true shows only archived, archived=all shows both; pagination meta correct.
   Detail: owner 200 with populated owner/members and myAccess; member 200 with myAccess "member"; admin 200 with myAccess "admin"; non-member 404; unknown id 404; malformed id 400.
   Update: owner updates name/description; member (non-owner) 403; non-member 404; admin updates any project; sending `key` -> 400; empty body -> 400; archived project -> 409; project.updated log row exists.
   Archive/unarchive: owner archives (isArchived true, project.archived log); archive twice -> 409; unarchive works; unarchive a non-archived project -> 409; member -> 403.
   Delete: admin deletes and the project's deployments and incidents are removed while another project's data remains (insert deployments/incidents directly with the models); activity logs for the project remain, including project.deleted; developer -> 403; unknown id -> 404.
   Members: owner adds a member (201) and the member can then GET the project; adding a nonexistent user -> 404; adding the owner -> 409; adding twice -> 409; a plain member cannot add (403); owner removes a member (200) and that user then gets 404 on GET; removing a non-member -> 404; member_added and member_removed log rows exist; a viewer added as member can read but gets 403 on PATCH.
   Access helper: getAccessibleProjectIds called directly returns { all: true } for admin and exactly the owned+member ids for a developer.
   tests/activity.test.ts — at least: admin sees all logs; developer sees only logs for accessible projects and none of another project's; user.role_changed logs are visible to admin only; filter by projectId (accessible) works; projectId without access -> 404; filter by action works; pagination meta; each item has actor { id, name }; no token -> 401; invalid projectId -> 400.
   tests/users.test.ts — add one test: changing a role creates a user.role_changed log with metadata from/to.

VERIFICATION COMMANDS (run once, show output)
  cd server && npm run typecheck
  cd server && npm test
  cd server && npm run build

KNOWN PITFALLS TO AVOID (these cause wasted fix cycles)
- Mongoose populate typing: define explicit response types in the presenter instead of relying on populated document generics.
- Never trust ObjectId === ObjectId; compare as strings or with .equals().
- A route like "/:id/members/:userId" must validate BOTH params with memberParams.
- Do not return Mongoose documents directly; always go through the presenters so `id`, not `_id`, is exposed.
- Duplicate project key: handle both the pre-check and a duplicate-key error (code 11000) so concurrent requests still return 409.
- The `archived` query value arrives as a string; compare strings, do not coerce with Boolean().
- Tests must clean data between cases (useTestDb does this); do not share users across tests.

DO NOT: create deployment, incident, dashboard or analytics code; add dependencies; run npm audit fix; change existing endpoint behaviour from Phases 1–3 except the role-change logging; touch client/.
````

---

## After Copilot finishes

**Commands to run yourself**
```
cd server && npm run typecheck && npm test && npm run build
git diff --stat
```

**Expected results:** 14 suites; roughly 80–90 tests (your 45 plus about 35–45 new); 0 failures; typecheck and build clean.

**Acceptance criteria**
- [ ] All endpoints in the table exist and return the documented status codes.
- [ ] A non-member receives **404** (not 403) on every project-scoped route; a viewer member receives 403 on write routes.
- [ ] Archived projects reject updates/member changes with 409; unarchive and delete still work.
- [ ] Deleting a project removes its deployments and incidents but keeps its activity logs.
- [ ] Every mutating action writes an ActivityLog row (created, updated, archived, deleted, member added/removed, role changed).
- [ ] `GET /activity` is scoped: admin sees all; others see only accessible projects' logs; user-level logs are admin-only.
- [ ] No response contains `_id`, `__v`, `password`.
- [ ] No new packages; `package.json` unchanged.

**Troubleshooting**
| Symptom | Likely cause / fix |
|---|---|
| Developer sees other people's projects | List query not scoped through `getAccessibleProjectIds`, or ObjectIds compared by reference. |
| 403 where 404 expected | Membership check must run before the role/level check for non-admins. |
| Archive test returns 200 on second call | Missing "already archived" guard. |
| Activity list returns raw `_id` or full actor document | Activity presenter missing; map to `{ id, name }`. |
| `Cannot read properties of null (reading 'name')` on actor | Actor user deleted/missing; presenter must tolerate `null`. |
| Cascade test flaky | Delete children **before** the project and `await` both `deleteMany` calls. |
| `409` not returned for duplicate key under parallel requests | Also catch error code 11000 from `create`. |
| Zod strict errors on valid update | Update schema must list only `name`, `description`, `repositoryUrl`. |

**Git commit checkpoint**
```
git add -A
git commit -m "feat(server): project CRUD, membership, archive, activity logging and access helper (phase 4)"
git tag phase-4
```
