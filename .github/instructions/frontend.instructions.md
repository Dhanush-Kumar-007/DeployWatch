---
applyTo: "client/src/**/*.{ts,tsx}"
---

# DeployWatch frontend instructions

Before editing, inspect the relevant page/component/hook/API service, its callers, nearby types/styles, and existing tests or package scripts. Read the related frontend sections in `SYSTEM_ARCHITECTURE.md` and preserve existing UI patterns rather than duplicating them.

## Stack and layering

- Use TypeScript, React, Vite, Tailwind CSS, shadcn/ui, React Router, Axios, and Recharts where applicable. Keep types explicit and avoid `any`.
- Preserve this dependency direction: pages → reusable components and custom hooks → typed module API services → shared Axios instance.
- Pages compose route-level views and hooks; reusable presentational components do not call APIs.
- Components must not import Axios, and pages must not construct API URLs. Put each module's typed HTTP functions in its existing `client/src/api/<module>.api.ts` file and use `axiosInstance`.
- Use custom hooks for server data and mutation/loading state. React Context is for authentication only; do not add Redux or React Query.
- Manually mirror API contracts in `client/src/types/`; do not create a shared package or monorepo tooling.
- Reuse existing UI primitives, layout, common components, formatters, constants, and `cn()` utility. Do not build a parallel design system or replace shadcn components without need.

## API integration

- Keep all API calls in module API services. Use typed request/response data and the shared success/error envelope.
- Use the configured Axios base URL and interceptors; do not hardcode server URLs or bypass shared token-refresh handling.
- Send the access token as a Bearer token through the established in-memory AuthContext/interceptor flow. The refresh token is an `httpOnly` cookie and must never be read by JavaScript.
- On refresh expiration, follow the shared interceptor behavior: refresh once, retry the original request, then clear auth state and redirect to login on failure. Do not implement competing refresh logic in pages or components.
- Use endpoint pagination (`page`, `limit`) and consume the `{ data, meta }` response; do not fetch all records to paginate client-side.
- The API is the source of truth for authentication, role, and project membership. Route guards and hidden actions are UX only, never security enforcement.

## UI behavior and accessibility

- Every data view must have explicit loading, error, empty, and success states using existing common components where available.
- Forms use controlled inputs and client-side validation consistent with server rules; show server validation `details` as field errors when supported by the existing form pattern.
- Use shared status/severity presentation and date/duration formatters. Keep date display localized/presentational while API timestamps remain UTC ISO-8601.
- Destructive actions must use the existing `ConfirmDialog`.
- Use `<ProtectedRoute>` and `<RoleRoute>` patterns for route-level UX protection. Do not assume frontend guards grant access.
- Use semantic HTML, labels, keyboard-operable controls, and accessible names. Preserve responsive behavior and existing Tailwind conventions.
- Keep frontend scope aligned to the REST/refetch model. Do not add WebSockets, notification flows, uploads, or unapproved dependencies/features.

## Verification

- Inspect `client/package.json` for available scripts and existing test tooling before running checks.
- Frontend tests are optional in this project; do not introduce Vitest or another test framework unless explicitly requested.
- Run the smallest relevant available check, such as the project's TypeScript/build/lint command, and state clearly if no focused test is available.
