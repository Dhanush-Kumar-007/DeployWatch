---
name: implement-feature
description: Implement a scoped DeployWatch feature that follows the existing architecture and tests.
---

# Implement a DeployWatch feature

Implement the following requested feature or change:

> ${input:feature:Describe the requested feature, including acceptance criteria and constraints}

## Required workflow

1. **Inspect before editing.** Read `PROJECT_OVERVIEW.md`, the relevant `SYSTEM_ARCHITECTURE.md` sections, and all existing files involved in the feature: related backend module files, frontend pages/components/hooks/API services/types, tests, and package scripts. Search for existing helpers and comparable behavior. Do not edit until you understand the current patterns and call paths.
2. **Confirm scope.** Identify the smallest set of files needed. Do not generate unrelated functionality, refactor unrelated code, add dependencies, or change documented domain behavior. If acceptance criteria conflict with architecture, explain the conflict and ask before making a consequential choice.
3. **Implement through existing boundaries.**
   - Backend: feature-first module; routes → auth/role/validation middleware → thin controller → service → Mongoose model. Use Zod for body/query/params, shared `AppError`/`asyncHandler`/error handler, and standard API envelopes.
   - Service owns business logic, project membership, database access, and explicit activity logging. Cross-module access goes through that module's service, not its model.
   - Frontend: pages compose hooks and reusable components; hooks call typed module API services; services use the shared Axios instance. Components do not call APIs and pages do not construct URLs.
   - Preserve strict TypeScript, existing conventions, and client/server manually mirrored API types.
4. **Preserve security and domain rules.** Follow the established JWT/cookie flow, RBAC plus project membership checks, input sanitization, pagination, and DeployWatch invariants. Never expose secrets, store tokens in localStorage, or trust UI guards as authorization.
5. **Add focused tests** for behavior introduced or fixed, using existing Jest/Supertest/mongodb-memory-server patterns. Do not add frontend test tooling unless explicitly requested.
6. **Verify.** Run the smallest relevant existing test/type-check/build command. Inspect the final diff for unrelated changes and report files changed, key behavior, tests run, and any remaining limitations.

Do not implement assumptions beyond the acceptance criteria. If a necessary detail is ambiguous and materially affects behavior or data, ask a concise clarifying question before proceeding.
