# Resumen — Booster 2.0 State Tracker

**Última actualización**: 2026-03-23

---

## Estado del Sistema

Booster 2.0 es una plataforma de logística inteligente con las siguientes capacidades operativas:

### 🏗 Infraestructura

- **Backend API**: Cloud Run (`southamerica-west1`)
- **Base de Datos**: Cloud SQL (PostgreSQL) + Prisma ORM modular
- **Cache**: Memorystore Redis (`booster-redis`, IP: 10.131.223.227)
- **Seguridad**: Rate Limiting + Token Blacklist (Redis Store)

### 🔌 Motor IoT Dual-Engine

- **TCP Gateway**: Teltonika FMC150 (Codec 8 Extended) en puerto 5000
- **REST API**: Telemetría móvil JWT-protegida (`POST /api/telemetry/ingest`)
- **WebSocket**: Broadcast en tiempo real vía Socket.io + EventBus

### 🍃 Motor ESG — Huella de Carbono Scope 3 (Fase 6.8)

Booster 2.0 posee un **Motor ESG (Scope 3)** capaz de certificar huella de carbono automáticamente al finalizar rutas:

| Modo | Fuente | Precisión |
|------|--------|-----------| 
| **EXACT_CANBUS** | Hardware IoT (Teltonika `fuelLevel`) | Medición físico-determinista |
| **ESTIMATED_ALGORITHMIC** | App Móvil (GPS Haversine) | Estimación GLEC V3 |

**Componentes**:

- `geo.util.ts` — Fórmula de Haversine (distancia por curvatura terrestre)
- `CarbonEngine` — Clase en `carbon.service.ts` que genera `CarbonRecord` inmutables
- `test-esg.ts` — Laboratorio de validación E2E

### 📡 Interfaz Visual Full-Stack (Fase 7.1)

Booster 2.0 posee una **UI conectada en tiempo real** a los motores IoT y ESG:

| Vista | Ruta | Roles | Tecnología |
|-------|------|-------|------------|
| Live Command Center | `/live-radar` | Admin, Carrier | WebSocket (`socket.io-client`) |
| ESG Dashboard | `/esg-dashboard` | Admin, Shipper, Carrier | REST (`GET /api/esg/certificates`) |

**Componentes**:

- `useLiveTelemetry.ts` — Hook WebSocket con cleanup anti-memory-leak
- `LiveCommandCenter.tsx` — Radar de flota con indicadores CAN Bus vs App Móvil
- `EsgDashboard.tsx` — Tabla de certificados Scope 3 con badges de precisión
- `esg.controller.ts` — Controlador REST que expone `CarbonRecord` con relaciones

### 🧪 Calidad

- **Cobertura**: `routing.service.ts` al 96.55% (no reducir)
- **Tests**: Vitest (unit) + Playwright (E2E) + Docker ephemeral env
- **Compilación**: TypeScript strict mode con `noUnusedLocals`

### 👥 RBAC (4 Roles)

- Admin, Shipper, Carrier/Fleet, Driver
- `RoleGuard.tsx` protege rutas corporativas en frontend

