---
name: code-review
description: Review DeployWatch changes for correctness, architecture, security, and missing tests.
---

# Review DeployWatch changes

Review the following change set or target:

> ${input:change:Provide the diff, changed paths, commit/PR reference, or review objective}

## Review workflow

1. **Inspect before reviewing.** Read the changed files and sufficient surrounding code to understand callers, contracts, tests, and error handling. Read applicable sections of `PROJECT_OVERVIEW.md` and `SYSTEM_ARCHITECTURE.md`. Inspect relevant tests and config; do not infer behavior from filenames alone.
2. Review for concrete, actionable defects, prioritizing:
   - Violations of TypeScript strictness or module boundaries (routes/controller/service/model; frontend page/component/hook/API service).
   - Incorrect or missing Zod validation, API envelope/pagination/error behavior, or centralized error propagation.
   - Authentication, JWT/cookie handling, authorization, project membership, secret exposure, or NoSQL injection risks.
   - Mongoose query/schema/index/serialization issues and violations of documented domain transitions, activity logging, or data retention.
   - Frontend API calls outside services, duplicate refresh handling, inaccessible or missing loading/error/empty states, and client/server contract drift.
   - Missing or misleading tests for changed behavior.
3. Report only findings supported by the inspected code. For each finding, give severity, file and line, the failure scenario, and a concise fix direction. Avoid style-only preferences, speculative risks, and issues unrelated to the change.
4. If there are no actionable findings, say so and note any validation or areas you could not verify. Do not modify files as part of a review unless explicitly asked to fix findings.

Keep the review focused on the supplied change. Do not turn it into a broad audit or rewrite.
