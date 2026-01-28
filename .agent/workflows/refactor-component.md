---
description: Guide to modernize and refactor legacy or complex components safely
---

# Refactor Component Workflow

## 1. Preparation

1. **Analyze Dependencies:** Identify acts importing the component.

    ```bash
    # Search for usages
    grep -r "ComponentName" ./src
    ```

2. **Snapshot Tests:** Ensure current behavior is covered by tests. If not, write a basic "Snapshot" test before touching code.

## 2. Refactoring Steps

1. **Extract Logic:** Move business logic and state to a custom hook (e.g., `useComponentName.ts`).
    * *Goal:* Structure the component as `View(Model())`.
2. **Better Types:** Replace `any` with specific interfaces defined in `types.ts`.
3. **Performance:**
    * Wrap callbacks in `useCallback`.
    * Wrap expensive calculations in `useMemo`.

## 3. Verification

1. Run tests for the component: `npm full-check` (or specific test command).
2. Verify no visual regressions in the UI.

## 4. Finalize

1. Delete commented-out legacy code.
2. Update `active_context.md` if the refactor reduced technical debt.
