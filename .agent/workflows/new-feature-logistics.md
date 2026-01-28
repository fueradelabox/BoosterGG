---
description: End-to-end guide for implementing new Logistics Domain features
---

# New Logistics Feature Workflow

## 1. Definition & Context

1. **Update Glossary:** If the feature introduces a new term (e.g., "Cross-docking"), add it to `.agent/knowledge/business-glossary.md`.
2. **Update Schema:** Does this require new data?
    * Modify `schema.prisma`.
    * Run `npx prisma migrate dev`.

## 2. Backend Implementation

1. **Controller:** Create/Update controller in `backend/src/controllers`.
2. **Service:** Implement logic in `backend/src/services`.
    * *Rule:* Business logic goes here, NOT in the controller.
3. **Routes:** Register endpoint in data router.

## 3. Distributed Considerations

1. **Audit:** If the feature modifies critical state (Status, Money), verify a `BlockchainEvent` is emitted.
2. **AI:** Does Gemini need to know about this? Update prompts if necessary.

## 4. Frontend Implementation

1. **Types:** Update `types.ts` to match new backend DTOs.
2. **Service:** Add API call method to `services/apiService.ts`.
3. **UI:** Implement component using the Design System guidelines.

## 5. Deployment

1. **Environment:** Check if new ENV variables are needed in `deploy-cloudrun.sh` or Secret Manager.
