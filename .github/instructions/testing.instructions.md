---
applyTo: "server/tests/**/*.ts,client/**/*.{test,spec}.{ts,tsx},**/jest.config.ts,**/vitest.config.ts"
---

# DeployWatch testing instructions

Before adding or changing tests, inspect the existing test layout, setup utilities, factories, module implementation, and package scripts. Reuse the repository's helpers and conventions; do not introduce a test framework or duplicate setup without a concrete reason.

## Server tests

- The supported backend stack is Jest + ts-jest + Supertest + mongodb-memory-server. Use the existing test database setup, factories, and cleanup.
- Prefer integration tests against the real Mongoose models in the in-memory MongoDB for controller/API behavior, query filters, indexes, and persistence. Do not replace these with mocks that bypass database behavior.
- Keep services unit-testable; use focused unit tests for business rules when useful and integration tests for HTTP contracts and database effects.
- Exercise the app factory (`server/src/app.ts`) without opening a listening port. Never make tests depend on an external MongoDB instance.
- Cover relevant success and failure behavior: Zod rejection, authentication and role checks, project membership, domain state transitions, standard error envelopes, pagination, and required activity records.
- Assert externally observable behavior and durable side effects rather than implementation details or trivial constants.
- Keep test data isolated; clean up database state and close in-memory Mongo/server resources using the established setup.

## Frontend tests

- Frontend testing is optional; the project explicitly does not use Vitest or `@testing-library/react` by default.
- Do not add frontend testing dependencies or configuration unless the user explicitly asks or the repository has since adopted an established frontend test stack. If such a stack exists, follow its current patterns.

## Quality and commands

- Inspect `server/package.json` and `client/package.json` before choosing commands. Do not assume root scripts or workspaces exist.
- Run the narrowest relevant test selector first; run the full backend suite when a cross-cutting change warrants it.
- If a test fails, determine whether the failure is caused by the change before editing unrelated code. Do not weaken assertions or suppress errors merely to get a passing run.
- Report the exact commands run, pass/fail status, and any tests not run. Never claim unexecuted tests passed.
