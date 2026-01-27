# Architecture Decision Records (ADRs)

This directory contains Architecture Decision Records for the Booster 2.0 project.

## What is an ADR?

An Architecture Decision Record captures an important architectural decision made along with its context and consequences.

## ADR Index

| ADR | Title | Status | Date |
|-----|-------|--------|------|
| [001](001-glec-framework.md) | GLEC Framework for Carbon Emissions | Accepted | 2026-01-27 |
| [002](002-jwt-authentication.md) | JWT-based Authentication with Refresh Token Rotation | Accepted | 2026-01-27 |
| [003](003-google-maps-integration.md) | Google Maps Platform for Routing | Accepted | 2026-01-27 |
| [004](004-dependency-injection.md) | Lightweight Dependency Injection | Accepted | 2026-01-27 |
| [005](005-canary-deployments.md) | Canary Deployments with Cloud Run | Accepted | 2026-01-27 |

## Template

New ADRs should follow this template:

```markdown
# ADR-NNN: Title

## Status
Proposed | Accepted | Deprecated | Superseded

## Context
What is the issue that we're seeing that motivates this decision?

## Decision
What is the change that we're proposing and/or doing?

## Consequences
What becomes easier or more difficult because of this change?
```
