# Changelog

All notable changes to this project will be documented in this file.

The format is based on [Keep a Changelog](https://keepachangelog.com/en/1.0.0/),
and this project adheres to [Semantic Versioning](https://semver.org/spec/v2.0.0.html).

## [2.0.1] - 2026-01-27

### Added

- **Unit Tests**: Comprehensive test suite for backend services
  - `auth.service.ts`: 10 tests (register, login, token validation)
  - `matching.service.ts`: 13 tests (empty legs, scoring, lifecycle)
  - `carbon.service.ts`: 15 tests (GLEC emissions, certificates)
- **E2E Tests**: Playwright tests for critical flows
  - `matching.spec.ts`: 10 tests (API, lifecycle, carbon impact)
  - `carbon.spec.ts`: 13 tests (GLEC validation, ESG certificates)
- **Documentation**: Sprint quality plan (`docs/SPRINT_PLAN_QUALITY.md`)

### Security

- **Refresh Token Rotation**: Implemented in `auth.controller.ts`
  - New refresh token generated on each `/api/auth/refresh` request
  - Prevents token replay attacks (single-use pattern)
- **Dependency Updates**:
  - `vitest` upgraded to v4.x (resolves esbuild/vite vulnerabilities)
  - `bcrypt` upgraded to latest (resolves tar vulnerabilities)
  - `@vitest/ui` upgraded to latest
- **Vulnerability Status**: 0 critical, 0 high, 0 moderate

### Changed

- Backend build time optimized to ~57ms
- Frontend build time optimized to ~789ms

## [2.0.0] - 2026-01-21

### Added

- **Smart Matching Engine**: AI-powered cargo-vehicle matching
  - Prioritizes empty leg vehicles for maximum environmental impact
  - Real-time distance calculations via Google Maps API
  - Match scoring algorithm (capacity, route detour, time windows)
  
- **Carbon Footprint Engine**: GLEC Framework v3.0 implementation
  - Well-to-Wheel (WTW) emission factors
  - Support for diesel, gasoline, LPG, CNG, and electric vehicles
  - Chile grid factor for electric vehicles (0.38 kg CO2e/kWh)
  
- **ESG Certificates**: Auditable sustainability documentation
  - Certificate generation with unique numbers
  - Draft/Verified/Expired status workflow
  - Company-level carbon statistics
  
- **AI Route Optimizer**: Google Maps + Gemini AI integration
  - Real-time traffic consideration
  - Carbon-optimized route selection
  - Fuel consumption estimation by vehicle type

- **Authentication System**: JWT-based security
  - Access tokens (15 min) + Refresh tokens (30 days)
  - Role-based access control (Shipper, Carrier, Admin)
  - User status management (Active, Inactive, Pending)

### Technical

- React 18 + TypeScript frontend with Vite
- Node.js + Express backend with Prisma ORM
- PostgreSQL database
- Swagger API documentation

---

**Project**: Booster 2.0 - CORFO Código 25IR-305522
