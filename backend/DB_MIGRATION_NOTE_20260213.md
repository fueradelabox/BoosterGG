# Database Migration Protocol (2026-02-13)

## Context
During the deployment of the Sustainability AI features, a drift was detected in the production database schema (specifically, existing tables were not tracked by local migration history).

## Action Taken
To avoid data loss and ensure production stability, the schema changes for the new models (`SustainabilityInitiative` and `ESGReport`) were applied manually via `prisma db execute`.

## Generated Migration
The migration file `prisma/migrations/20260213192000_add_sustainability_models/migration.sql` contains the SQL equivalent of these changes.

## Future Steps
1.  **Do NOT run `prisma migrate deploy` blindly** without first resolving the migration history.
2.  To sync history, consider running `prisma migrate resolve --applied 20260213192000_add_sustainability_models` ONLY IF you are certain the schema matches.
3.  For new changes, proceed with `prisma migrate dev` (locally) -> `prisma migrate deploy` (production) as usual, assuming baseline is established.
