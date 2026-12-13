---
name: debug-issue
description: Diagnose a DeployWatch bug from evidence, then make and verify a focused fix.
---

# Debug a DeployWatch issue

Investigate this reported issue:

> ${input:issue:Describe the observed behavior, expected behavior, reproduction steps, and any error output}

## Required workflow

1. **Inspect before editing.** Read `PROJECT_OVERVIEW.md`, relevant `SYSTEM_ARCHITECTURE.md` sections, and the existing files on the suspected execution path. Trace the behavior through the current layers and inspect nearby tests, callers, logs/errors, and package scripts. Do not assume the report's suspected cause is correct.
2. **Reproduce or establish evidence.** Use the smallest relevant existing test or safe local check. Identify the failing condition, actual root cause, and expected behavior. Distinguish an implementation defect from configuration, environment, or stale data.
3. **Make the narrowest root-cause fix.** Preserve existing architecture and response contracts. Do not add unrelated features, broaden scope, suppress errors, weaken validation/security, or refactor unrelated code.
4. **Add a regression test** that fails for the reported behavior and passes with the fix, using current test helpers and the supported test stack. Avoid mocking away the layer where the defect occurs.
5. **Verify and report.** Run the focused regression test and any directly relevant type-check/build. Inspect the diff. Summarize evidence, root cause, changed files, exact commands/results, and any uncertainty or limitation.

If essential reproduction details are missing, inspect the code and available evidence first; ask a focused question only if the ambiguity prevents a reliable diagnosis or fix.
