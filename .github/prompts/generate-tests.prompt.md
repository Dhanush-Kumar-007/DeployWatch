---
name: generate-tests
description: Create focused DeployWatch tests for specified behavior using the existing test setup.
---

# Generate tests for DeployWatch

Create or update tests for the following behavior:

> ${input:behavior:Describe the behavior and important success, failure, and edge cases to test}

Relevant implementation or files, if known:

> ${input:files:Optional paths, symbols, or module names}

## Required workflow

1. **Inspect before editing.** Read the implementation and its callers, current tests, setup utilities, factories, test configuration, package scripts, and relevant sections of `SYSTEM_ARCHITECTURE.md`. Discover the repository's actual test patterns before writing tests.
2. **Choose the correct level.** For backend HTTP behavior, use Jest, Supertest, and `mongodb-memory-server` through the app factory and existing setup. Use service unit tests for isolated business rules where appropriate. Frontend tests are optional; do not introduce Vitest or other test dependencies unless explicitly requested and already adopted by the project.
3. **Test observable behavior.** Include focused success/failure and relevant edge cases. Where applicable, check validation, auth/RBAC, membership hiding as `404`, domain transitions, response envelopes, pagination, database persistence, and required activity logging. Do not restate implementation details or assert trivial constants.
4. **Keep tests independent and safe.** Reuse factories, isolate data, clean up resources, and avoid external services or reliance on execution order. Do not weaken existing assertions or change production behavior solely to make tests pass.
5. **Run and report.** Execute the smallest relevant existing test command. Report exact test files/commands, results, and any uncovered behavior or test-environment limitation.

Do not modify application functionality unless a clear existing defect blocks a meaningful test; if one does, describe the issue separately and keep the fix minimal.
