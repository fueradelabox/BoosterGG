---
description: Standard procedure to verify project health before commits
// turbo-all
---

# Verify Integrity Workflow

## Overview

Run this workflow before requesting a Code Review or merging a PR.

## Steps

1. **Type Checking:**
    Ensure no TypeScript errors exist in the project.

    ```bash
    npx tsc --noEmit
    ```

2. **Linting:**
    Check for code style and potential errors.

    ```bash
    npm run lint
    ```

3. **Unit Tests:**
    Run the full suite of unit tests.

    ```bash
    npm run test
    ```

    *If tests fail, do NOT proceed. Fix errors first.*

4. **Build Check:**
    Verify that the application builds for production without errors.

    ```bash
    npm run build
    ```

## Auto-Correction (Optional)

If linting fails, try running `npm run lint:fix` to automatically correct style issues.
