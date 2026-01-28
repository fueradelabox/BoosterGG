# Technology Stack Decisions

## Core Philosophy

"Modern, Type-Safe, and Cloud-Native." We prioritize developer experience, ecosystem maturity, and seamless integration with Google Cloud.

## Frontend Decisions

### Framework: **React (Vite)**

* **Why:** Industry standard, massive ecosystem, excellent performance with Vite.
* **Alternatives rejected:** Next.js (too complex for current phase), Angular (learning curve).

### Language: **TypeScript**

* **Why:** Mandatory for type safety and reducing runtime errors. Shared types with backend.

### State Management: **Zustand + Context API**

* **Why:** Context for global "low-frequency" state (Auth, Theme). Zustand for complex "high-frequency" state (if needed). Redux was rejected as overkill.

## Backend Decisions

### Runtime: **Node.js**

* **Why:** Allows sharing logic/types with Frontend. Non-blocking I/O is ideal for API orchestration.

### ORM: **Prisma**

* **Why:** Best-in-class type safety. Auto-generated client. Great migration tool.
* **Alternatives rejected:** TypeORM (verbosity), Sequelize (legacy).

## Cloud & Infrastructure

### Provider: **Google Cloud Platform (GCP)**

* **Why:** Best integration for AI (Gemini) and Maps. Cloud Run provides serverless scalability without managing K8s directly.

### Database: **PostgreSQL**

* **Why:** Robust, relational, supports JSONB for flexible data. Standard for enterprise apps.
