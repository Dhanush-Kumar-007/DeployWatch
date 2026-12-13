# DeployWatch Copilot Instructions

## Project summary
DeployWatch tracks deployments, incidents, and project health. It is a MERN + TypeScript application.

## Locked stack
- Client: React, TypeScript, Vite, Tailwind CSS, shadcn/ui, React Router, Axios, Recharts.
- Server: Node.js, Express, TypeScript, MongoDB, Mongoose.
- Auth and tests: JWT, bcrypt, Jest, Supertest.
- Never add PostgreSQL, Prisma, Redux, or unlisted packages without asking.

## Repository layout
- `client/`: React SPA.
- `server/`: Express API and tests in `server/tests/`.
- `docs/`: project documentation.
- Backend: `server/src/{config,common/{errors,middleware,utils,constants,types},modules/<feature>/{<feature>.routes.ts,<feature>.controller.ts,<feature>.service.ts,<feature>.schema.ts,<feature>.model.ts},routes,scripts}`.

## Backend layer rules
- Keep the flow routes → controllers → services → models.
- Controllers are thin: no business logic and no Mongoose access.
- Services own business rules and database access; they never use Express `req` or `res`.
- Modules communicate only through exported service functions.
- Validate requests with Zod schemas through the shared `validate` middleware.
- Wrap asynchronous handlers with `asyncHandler`.
- Throw `AppError`; one centralized error middleware formats errors.

## API conventions
- Prefix endpoints with `/api/v1`.
- Success: `{ success: true, data, meta? }`.
- Error: `{ success: false, error: { code, message, details? } }`.
- Serialize document identifiers as `id`, never `_id`; reference fields end in `Id`.
- Paginate with `page` and `limit` (default 10, maximum 50); return `meta: { page, limit, total, totalPages }`.
- Error codes: `VALIDATION_ERROR` (400), `UNAUTHENTICATED` (401), `TOKEN_EXPIRED` (401), `FORBIDDEN` (403), `NOT_FOUND` (404), `CONFLICT` (409), `INVALID_STATE_TRANSITION` (422), `RATE_LIMITED` (429), `INTERNAL_ERROR` (500).

## Frontend layers
- Keep the flow pages → components → hooks → API services → `axiosInstance`.
- Components never import Axios.
- Every data view handles loading, error, empty, and success states.

## Code quality
- Use strict TypeScript; do not use `any`.
- Keep files small and focused. Do not put secrets in code.
- Add comments only when logic is non-obvious.

## Working agreement
- Implement one phase at a time; inspect existing instructions and files before editing.
- Follow the workflow: read instructions, inspect, plan, implement, run, fix, summarize.
- Never claim completion without running the relevant commands.
- Never weaken tests to make them pass or add unlisted dependencies.
- Tell the user when a request conflicts with these instructions.
