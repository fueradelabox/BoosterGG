# 🔬 Plan de Saneamiento UX/UI — Booster 2.0
## Fase 5.0: Auditoría Forense y Remediación Role-Based UI

**Fecha**: 2026-03-20  
**Auditor**: Antigravity Agent (skill `ui_ux_auditor`)  
**Modo**: READ-ONLY — Ningún código fue modificado  
**Estado**: 🔴 DESARROLLO DE FEATURES PAUSADO hasta completar remediación

---

## Resumen Ejecutivo

La plataforma Booster 2.0 presenta **dos deudas técnicas críticas** que bloquean su uso comercial multi-rol:

| Problema | Severidad | Hallazgo |
|----------|-----------|----------|
| **UI Bleeding** | 🔴 CRÍTICA | 20+ rutas de `App.tsx` accesibles por cualquier usuario autenticado sin verificación de rol |
| **Mock Debt** | 🟡 ALTA | 7+ páginas con datos simulados hardcodeados que se inyectan al LocalStorage cuando la API retorna vacío |
| **Driver Role Orphaned** | 🔴 CRÍTICA | El rol `Driver` no existe en `NAV_ITEMS`, no tiene sidebar entries, y no aparece en Quick Actions del Dashboard |
| **Portal Links Absent** | 🟡 ALTA | Los 4 portales SaaS (`/portal/*`) no tienen entrada en el menú lateral — el usuario no tiene forma de llegar a ellos via navegación |

> [!CAUTION]
> **Cualquier usuario autenticado** (Shipper, Carrier, Driver) puede navegar manualmente a `/predictions`, `/integrations`, `/datalake`, `/operator`, etc. simplemente escribiendo la URL. El `RoleGuard` SOLO protege las 4 rutas de portales (`/portal/*`).

---

## 1. Arquitectura de Seguridad Actual

### 1.1 Capas de protección existentes

```
Capa 1: ProtectedRoute     → Solo verifica: ¿está autenticado? (SÍ/NO)
Capa 2: RoleGuard           → Verifica rol. SOLO cubre 4 rutas:
                               /portal/driver    → [Driver]
                               /portal/shipper   → [Shipper]
                               /portal/fleet     → [Carrier]
                               /portal/admin     → [Admin, Stakeholder, ESGCertifier, BoosterOperator]
Capa 3: NAV_ITEMS filtering → Filtra menú lateral por allowedRoles (semi-correcto)
```

### 1.2 Mapa de rutas desprotegidas

Las siguientes rutas **solo tienen** `ProtectedRoute` (autenticación) pero **carecen de `RoleGuard`** (autorización por rol):

| Ruta | Página | Roles que acceden hoy | Roles que DEBERÍAN acceder |
|------|--------|----------------------|---------------------------|
| `/dashboard` | DashboardPage | **Todos** | Admin, Shipper, Carrier |
| `/loads` | LoadOrchestrationPage | **Todos** | Admin, Carrier |
| `/shipments` | VisibilitySecurityPage | **Todos** | Admin, Shipper |
| `/alerts` | AlertsPage | **Todos** | Admin, Shipper, Carrier |
| `/analytics` | SustainabilityPage | **Todos** | Admin, Shipper, Carrier |
| `/matching` | SmartMatchingPage | **Todos** | Admin, Shipper, Carrier |
| `/carbon` | CarbonDashboardPage | **Todos** | Admin, Shipper, Carrier |
| `/routes` | RouteOptimizerPage | **Todos** | Admin, Shipper, Carrier |
| `/predictions` | PredictiveAnalyticsPage | **Todos** | **Admin ONLY** |
| `/analytics-assistant` | AnalyticsAssistantPage | **Todos** | Admin, Shipper, Carrier |
| `/contracts` | ContractCopilotPage | **Todos** | Admin, Shipper, Carrier |
| `/documents-ai` | DocuBoosterPage | **Todos** | Admin, Shipper, Carrier |
| `/carbon-vault` | CarbonVaultPage | **Todos** | Admin, Shipper, Carrier |
| `/integrations` | IntegrationsPage | **Todos** | **Admin ONLY** |
| `/simulator` | SimulatorPage | **Todos** | Admin, Shipper |
| `/fleet` | FleetPage | **Todos** | Admin, Carrier |
| `/create-request` | CreateShipmentRequestPage | **Todos** | Admin, Shipper |
| `/my-requests` | MyRequestsPage | **Todos** | Admin, Shipper |
| `/opportunities` | AvailableRequestsPage | **Todos** | Admin, Carrier |
| `/carrier-dashboard` | CarrierDashboard | **Todos** | Admin, Carrier |
| `/carrier-company` | CarrierCompanyDashboard | **Todos** | Admin, Carrier |
| `/carrier-independent` | CarrierIndependentDashboard | **Todos** | Admin, Carrier |
| `/driver-dashboard` | DriverDashboard | **Todos** | Admin, Driver |
| `/owner-driver-dashboard` | OwnerDriverDashboard | **Todos** | Admin, Driver |
| `/esg-certifier` | ESGCertifierDashboard | **Todos** | Admin, ESGCertifier |
| `/observatorio` | TransportObservatoryPage | **Todos** | Público/Todos |
| `/green-finance` | GreenFinancePage | **Todos** | Admin, Shipper, Carrier |
| `/datalake` | DataLakeDashboard | **Todos** | **Admin ONLY** |
| `/api-marketplace` | ApiMarketplacePage | **Todos** | **Admin ONLY** |
| `/gamification` | FleetGamificationPage | **Todos** | Admin, Carrier, Driver |
| `/settings` | CollaborationPage | **Todos** | Todos (contenido diferenciado) |

---

## 2. Inventario de Mock Debt

Las siguientes páginas contienen datos ficticios que se inyectan cuando la API no retorna resultados:

| Archivo | Tipo de Mock | Impacto |
|---------|-------------|---------|
| `LoadOrchestrationPage.tsx` | `initialMockCargoOffers`, `initialMockVehicles` — inyecta datos falsos en LocalStorage | 🔴 El usuario ve cargas y vehículos que no existen |
| `VisibilitySecurityPage.tsx` | `initialMockShipments` — inyecta envíos ficticios | 🔴 Seguimiento de envíos fantasma |
| `AlertsPage.tsx` | `initialMockAlerts` — inyecta alertas falsas | 🟡 Confusión operativa |
| `SustainabilityPage.tsx` | `mockEsgReportsData`, `mockCertificationsData`, `simulatedData` | 🟡 Métricas ESG no reales |
| `GreenFinancePage.tsx` | `MOCK_SCORE`, `MOCK_ELIGIBILITY`, `MOCK_TRANSACTIONS` | 🟡 Datos financieros falsos |
| `FleetGamificationPage.tsx` | `// Mock data` — datos hardcoded completos | 🟡 Gamificación ficticia |
| `ApiMarketplacePage.tsx` | `// Mock Data` — APIs ficticias | 🟡 Marketplace inexistente |
| `AvailableRequestsPage.tsx` | `distanceKm = 120 // Mock estimate` | 🟠 Estimación de distancia falsa |
| `FleetCommandPortal.tsx` | `// simulated checklist` (documentos de viaje) | 🟠 Checklist estática sin persistencia |
| `CarrierDashboard.tsx` | `// Por ahora usamos mock` | 🟠 Dashboard carrier con datos ficticios |

### Botones sin acción real

| Archivo | Botón | Problema |
|---------|-------|----------|
| `ShipperPortal.tsx:288` | "Crear Solicitud con estos Datos →" | **Sin `onClick` handler** — botón muerto |
| `ShipperPortal.tsx:404` | "⬇ Descargar Certificado PDF" | **Sin `onClick` handler** — botón muerto |
| `CollaborationPage.tsx:279` | "Próximamente" | Feature placeholder visible al usuario |
| `DriverPortal.tsx:154-168` | Start/Pause/End Trip | Solo cambian estado local React, **no persisten en API** |
| `DashboardPage.tsx:168-180` | "Actividad en Tiempo Real" | Sección placeholder permanente ("Coming Soon") |

---

## 3. Plan de Remediación por Rol

---

### 🟢 ROL: DRIVER

#### Estado Actual
- ❌ **No tiene entrada en `NAV_ITEMS`** (no aparece en sidebar)
- ❌ **No tiene Quick Actions** en `DashboardPage.tsx` (el `getRoleDescription()` cae al default)
- ✅ Tiene portal dedicado (`/portal/driver`) protegido por `RoleGuard`
- ⚠️ Portal usa API real para cargar viajes (`/api/fleet/trips`) pero los botones de acción (Iniciar/Pausar/Finalizar) solo mutan estado local

#### Sidebar — Items que DEBE ver
| Item | Ruta | Estado |
|------|------|--------|
| Inicio | `/` | ✅ Visible (está como Guest/All) |
| Panel | `/dashboard` | ❌ No visible (Driver no está en `allowedRoles`) |
| Mi Portal | `/portal/driver` | ❌ **NO EXISTE en NAV_ITEMS** |
| Alertas | `/alerts` | ❌ No visible (Driver no está en `allowedRoles`) |

#### Sidebar — Items que NO debe ver (y que hoy no ve gracias al filtro parcial)
- ✅ Correctamente ocultos: Nuevo Envío, Mis Requerimientos, Seguimiento, Oportunidades, Mi Flota, Mis Servicios, Predicciones, Integraciones, Usuarios, etc.

#### Acciones de Remediación
1. **AGREGAR** `Driver` a `allowedRoles` de: Panel (`/dashboard`), Alertas (`/alerts`)
2. **CREAR** nuevo NAV_ITEM: `{ name: 'Mi Portal', path: '/portal/driver', icon: 'TruckIconPhosphor', allowedRoles: ['Driver'] }`
3. **AGREGAR** Driver al switch de `getRoleDescription()` en `DashboardPage.tsx`
4. **AGREGAR** Quick Actions para Driver: "Ir a Mi Portal", "Ver Mis Alertas"
5. **CONECTAR** botones Start/Pause/End en `DriverPortal.tsx` a API real (`POST /api/fleet/trips/:id/status`)
6. **AGREGAR** `RoleGuard` a rutas `/driver-dashboard` y `/owner-driver-dashboard`

---

### 🔵 ROL: SHIPPER

#### Estado Actual
- ✅ Tiene NAV_ITEMS configurados (8 entradas visibles)
- ✅ Tiene Quick Actions en Dashboard (Crear Oferta, Ver Envíos, Alertas, etc.)
- ✅ Tiene portal dedicado (`/portal/shipper`) protegido por `RoleGuard`
- ⚠️ Portal tiene botones muertos y datos de API mixtos

#### Sidebar — Items que DEBE ver
| Item | Ruta | Estado |
|------|------|--------|
| Inicio | `/` | ✅ OK |
| Panel | `/dashboard` | ✅ OK |
| Nuevo Envío | `/create-request` | ✅ OK |
| Mis Requerimientos | `/my-requests` | ✅ OK |
| Seguimiento | `/shipments` | ✅ OK |
| Smart Matching | `/matching` | ✅ OK |
| Huella Carbono | `/carbon` | ✅ OK |
| Rutas IA | `/routes` | ✅ OK |
| Asistente IA | `/analytics-assistant` | ✅ OK |
| Contratos | `/contracts` | ✅ OK |
| Documentos IA | `/documents-ai` | ✅ OK |
| CarbonVault | `/carbon-vault` | ✅ OK |
| Simulador | `/simulator` | ✅ OK |
| Alertas | `/alerts` | ✅ OK |
| Análisis | `/analytics` | ✅ OK |
| Configuración | `/settings` | ✅ OK |
| **Mi Portal** | `/portal/shipper` | ❌ **NO EXISTE en NAV_ITEMS** |

#### Sidebar — Items que NO debe ver
- ✅ Correctamente ocultos: Oportunidades, Mi Flota, Mis Servicios, Predicciones, Integraciones, Usuarios

#### Items que puede acceder por URL directa (VULNERABILIDAD)
- 🔴 `/predictions` — Solo Admin debería ver predicciones ML
- 🔴 `/integrations` — Solo Admin debería gestionar integraciones
- 🔴 `/datalake` — Solo Admin debería acceder al Data Lake
- 🔴 `/carrier-dashboard`, `/carrier-company`, `/carrier-independent` — Páginas de Carrier
- 🔴 `/driver-dashboard`, `/owner-driver-dashboard` — Páginas de Driver
- 🔴 `/operator` — Dashboard de operador Booster

#### Acciones de Remediación
1. **CREAR** NAV_ITEM para portal Shipper: `{ name: 'Mi Portal', path: '/portal/shipper', allowedRoles: ['Shipper'] }`
2. **CONECTAR** botón "Crear Solicitud con estos Datos →" en `ShipperPortal.tsx` a ruta `/create-request` (pre-filling form con datos extraídos)
3. **CONECTAR** botón "⬇ Descargar Certificado PDF" a endpoint de descarga real o generación de PDF
4. **ENVOLVER** rutas sensibles en `RoleGuard` en `App.tsx` (ver Sección 4)

---

### 🟠 ROL: CARRIER (Fleet)

#### Estado Actual
- ✅ Tiene NAV_ITEMS configurados (8+ entradas visibles)
- ✅ Tiene Quick Actions en Dashboard (Buscar Cargas, Alertas, Análisis)
- ✅ Tiene portal dedicado (`/portal/fleet`) protegido por `RoleGuard`
- ⚠️ El portal carga datos reales de API pero tiene mapa simulado y checklist estática

#### Sidebar — Items que DEBE ver
| Item | Ruta | Estado |
|------|------|--------|
| Inicio | `/` | ✅ OK |
| Panel | `/dashboard` | ✅ OK |
| Oportunidades | `/opportunities` | ✅ OK |
| Mi Flota | `/fleet` | ✅ OK |
| Mis Servicios | `/loads` | ✅ OK |
| Smart Matching | `/matching` | ✅ OK |
| Huella Carbono | `/carbon` | ✅ OK |
| Rutas IA | `/routes` | ✅ OK |
| Asistente IA | `/analytics-assistant` | ✅ OK |
| Contratos | `/contracts` | ✅ OK |
| Documentos IA | `/documents-ai` | ✅ OK |
| CarbonVault | `/carbon-vault` | ✅ OK |
| Alertas | `/alerts` | ✅ OK |
| Análisis | `/analytics` | ✅ OK |
| Configuración | `/settings` | ✅ OK |
| **Mi Centro de Comando** | `/portal/fleet` | ❌ **NO EXISTE en NAV_ITEMS** |

#### Sidebar — Items que NO debe ver
- ✅ Correctamente ocultos: Nuevo Envío, Mis Requerimientos, Seguimiento (Shipper), Predicciones, Integraciones, Usuarios, Simulador

#### Items que puede acceder por URL directa (VULNERABILIDAD)
- 🔴 `/predictions` — Solo Admin
- 🔴 `/integrations` — Solo Admin
- 🔴 `/datalake` — Solo Admin
- 🔴 `/create-request`, `/my-requests` — Solo Shipper
- 🔴 `/driver-dashboard` — Solo Driver

#### Acciones de Remediación
1. **CREAR** NAV_ITEM para portal Fleet: `{ name: 'Centro de Comando', path: '/portal/fleet', allowedRoles: ['Carrier'] }`
2. **REEMPLAZAR** mapa simulado (emoji 🗺️) en `FleetCommandPortal.tsx` con `GoogleMapComponent` real
3. **PERSISTIR** checklist de documentos de viaje (actualmente hardcoded, no se guarda en API)
4. **ENVOLVER** rutas Shipper-only y Admin-only en `RoleGuard`

---

### 🔴 ROL: ADMIN

#### Estado Actual
- ✅ Tiene NAV_ITEMS completos (todos los items visibles)
- ✅ Tiene Quick Actions en Dashboard (Gestionar Usuarios)
- ✅ Tiene portal dedicado (`/portal/admin`) protegido por `RoleGuard`
- ✅ Portal carga datos reales de API (emisiones, heatmap, usuarios)
- ⚠️ Admin ve TODAS las páginas — esto es correcto por diseño, pero las rutas Admin-ONLY no están protegidas para prevenir acceso de otros roles

#### Sidebar — Items que DEBE ver
Todos los 20 items — ✅ **Correcto**

#### Portal Admin — Estado de funcionalidad
| Sección | Estado | Notas |
|---------|--------|-------|
| KPI Cards (Emisiones, Viajes, Tendencia, CO₂ Ahorrado) | ✅ Funcional | Datos de API `/api/analytics/emissions` |
| Gráfico Evolución Emisiones CO₂ | ✅ Funcional | Recharts + API real |
| Gráfico Promedio CO₂ por Viaje | ✅ Funcional | Recharts + API real |
| Mapa de Calor del Tráfico | ✅ Funcional | API `/api/analytics/heatmap` |
| Momentos Críticos | ✅ Funcional | Datos de API |
| Exportar CSV | ✅ Funcional | Genera descarga real |
| Tab Gestión de Usuarios | ✅ Funcional | API `/api/users` |
| Botón "Salir" | ✅ Funcional | Llama `logout()` |

#### Acciones de Remediación
1. **PROTEGER** rutas Admin-ONLY con `RoleGuard`: `/predictions`, `/integrations`, `/datalake`, `/api-marketplace`, `/operator`
2. **CREAR** NAV_ITEM para portal Admin: `{ name: 'Portal Admin', path: '/portal/admin', allowedRoles: ['Admin'] }`

---

## 4. Plan de Implementación Técnica

### 4.1 Prioridad 1 — RoleGuard en App.tsx (URGENTE)

Envolver las rutas desprotegidas en grupos de `RoleGuard`:

```tsx
{/* ===== Shipper-Only Routes ===== */}
<Route element={<RoleGuard allowedRoles={['Admin', 'Shipper']} />}>
  <Route path="/create-request" element={<CreateShipmentRequestPage />} />
  <Route path="/my-requests" element={<MyRequestsPage />} />
  <Route path="/shipments" element={<VisibilitySecurityPage />} />
</Route>

{/* ===== Carrier-Only Routes ===== */}
<Route element={<RoleGuard allowedRoles={['Admin', 'Carrier']} />}>
  <Route path="/opportunities" element={<AvailableRequestsPage />} />
  <Route path="/carrier-dashboard" element={<CarrierDashboard />} />
  <Route path="/carrier-company" element={<CarrierCompanyDashboard />} />
  <Route path="/carrier-independent" element={<CarrierIndependentDashboard />} />
  <Route path="/fleet" element={<FleetPage />} />
</Route>

{/* ===== Driver-Only Routes ===== */}
<Route element={<RoleGuard allowedRoles={['Admin', 'Driver']} />}>
  <Route path="/driver-dashboard" element={<DriverDashboard />} />
  <Route path="/owner-driver-dashboard" element={<OwnerDriverDashboard />} />
</Route>

{/* ===== Admin-Only Routes ===== */}
<Route element={<RoleGuard allowedRoles={['Admin']} />}>
  <Route path="/predictions" element={<PredictiveAnalyticsPage />} />
  <Route path="/integrations" element={<IntegrationsPage />} />
  <Route path="/datalake" element={<DataLakeDashboard />} />
  <Route path="/api-marketplace" element={<ApiMarketplacePage />} />
</Route>
```

### 4.2 Prioridad 2 — NAV_ITEMS (Portal Links + Driver)

Agregar a `constants.ts`:

```ts
// Portales SaaS (acceso directo desde sidebar)
{ name: 'Mi Portal', path: '/portal/driver', icon: 'TruckIconPhosphor', description: 'Portal del conductor.', allowedRoles: ['Driver'] },
{ name: 'Mi Portal', path: '/portal/shipper', icon: 'PackageIconPhosphor', description: 'Portal del generador de carga.', allowedRoles: ['Shipper'] },
{ name: 'Centro de Comando', path: '/portal/fleet', icon: 'TruckIconPhosphor', description: 'Centro de comando de flota.', allowedRoles: ['Carrier'] },
{ name: 'Portal Admin', path: '/portal/admin', icon: 'GearIcon', description: 'Panel analítico de administración.', allowedRoles: ['Admin'] },

// Driver necesita acceso a Dashboard y Alertas
// MODIFICAR allowedRoles de 'Panel' y 'Alertas' para incluir 'Driver'
```

### 4.3 Prioridad 3 — Eliminar Mock Debt

| Archivo | Acción | Esfuerzo |
|---------|--------|----------|
| `LoadOrchestrationPage.tsx` | Eliminar `initialMockCargoOffers` y `initialMockVehicles`. Mostrar `EmptyState` cuando API retorna vacío | Medio |
| `VisibilitySecurityPage.tsx` | Eliminar `initialMockShipments`. Usar `EmptyState` | Medio |
| `AlertsPage.tsx` | Eliminar `initialMockAlerts`. Usar `EmptyState` | Bajo |
| `SustainabilityPage.tsx` | Eliminar `mockEsgReportsData`, `mockCertificationsData`. Usar `EmptyState` | Medio |
| `GreenFinancePage.tsx` | Migrar `MOCK_SCORE`, `MOCK_ELIGIBILITY` a API real o marcar como "Sin datos disponibles" | Alto |
| `FleetGamificationPage.tsx` | Conectar a API real o marcar como "En Desarrollo" | Alto |
| `ApiMarketplacePage.tsx` | Conectar a API real o marcar como "En Desarrollo" | Alto |

### 4.4 Prioridad 4 — Conectar Botones Muertos

| Componente | Botón | Acción |
|-----------|-------|--------|
| `ShipperPortal.tsx` | "Crear Solicitud con estos Datos →" | Agregar `onClick={() => navigate('/create-request', { state: extraction })}` |
| `ShipperPortal.tsx` | "⬇ Descargar Certificado PDF" | Implementar descarga real o link al certificado |
| `DriverPortal.tsx` | Iniciar/Pausar/Finalizar Viaje | Conectar a `PATCH /api/fleet/trips/:id` en backend |
| `DashboardPage.tsx` | Sección "Actividad en Tiempo Real" | Conectar a WebSocket de actividad o eliminar placeholder |

---

## 5. Diagrama de Visibilidad por Rol (Estado Objetivo)

```
┌─────────────────────────────────────────────────────────────────┐
│                    NAVEGACIÓN SIDEBAR                           │
├─────────────┬───────┬─────────┬─────────┬───────────────────────┤
│ NAV ITEM    │ Admin │ Shipper │ Carrier │ Driver                │
├─────────────┼───────┼─────────┼─────────┼───────────────────────┤
│ Inicio      │  ✅   │   ✅    │   ✅    │  ✅                   │
│ Panel       │  ✅   │   ✅    │   ✅    │  ✅ (AGREGAR)         │
│ Nuevo Envío │  ✅   │   ✅    │   ❌    │  ❌                   │
│ Mis Req.    │  ✅   │   ✅    │   ❌    │  ❌                   │
│ Seguimiento │  ✅   │   ✅    │   ❌    │  ❌                   │
│ Oportunid.  │  ✅   │   ❌    │   ✅    │  ❌                   │
│ Mi Flota    │  ✅   │   ❌    │   ✅    │  ❌                   │
│ Mis Serv.   │  ❌   │   ❌    │   ✅    │  ❌                   │
│ Matching    │  ✅   │   ✅    │   ✅    │  ❌                   │
│ Carbono     │  ✅   │   ✅    │   ✅    │  ❌                   │
│ Rutas IA    │  ✅   │   ✅    │   ✅    │  ❌                   │
│ Predicciones│  ✅   │   ❌    │   ❌    │  ❌                   │
│ Asistente   │  ✅   │   ✅    │   ✅    │  ❌                   │
│ Contratos   │  ✅   │   ✅    │   ✅    │  ❌                   │
│ Docs IA     │  ✅   │   ✅    │   ✅    │  ❌                   │
│ CarbonVault │  ✅   │   ✅    │   ✅    │  ❌                   │
│ Integrac.   │  ✅   │   ❌    │   ❌    │  ❌                   │
│ Simulador   │  ✅   │   ✅    │   ❌    │  ❌                   │
│ Alertas     │  ✅   │   ✅    │   ✅    │  ✅ (AGREGAR)         │
│ Análisis    │  ✅   │   ✅    │   ✅    │  ❌                   │
│ Usuarios    │  ✅   │   ❌    │   ❌    │  ❌                   │
│ Config.     │  ❌   │   ✅    │   ✅    │  ❌                   │
│ Portal Adm  │  ✅   │   ❌    │   ❌    │  ❌  (CREAR ITEM)     │
│ Portal Ship │  ❌   │   ✅    │   ❌    │  ❌  (CREAR ITEM)     │
│ Centro Cmd  │  ❌   │   ❌    │   ✅    │  ❌  (CREAR ITEM)     │
│ Mi Portal   │  ❌   │   ❌    │   ❌    │  ✅  (CREAR ITEM)     │
└─────────────┴───────┴─────────┴─────────┴───────────────────────┘
```

---

## 6. Verificación Post-Remediación

Una vez implementadas las correcciones, se debe verificar:

1. **Test de navegación manual**: Cada rol debe loguearse y verificar que solo ve sus items en el sidebar
2. **Test de URL directa**: Intentar acceder a rutas restringidas escribiendo la URL — debe redirigir a `/dashboard`
3. **Test de botones**: Cada botón visible debe tener un handler funcional conectado a API real
4. **Test de datos**: Ninguna página debe mostrar datos mock — si la API retorna vacío, debe mostrar `EmptyState`
5. **Playwright E2E**: Agregar tests que verifiquen redirección RoleGuard para los 4 roles

---

*Documento generado por Antigravity Agent — Fase 5.0 Auditoría Forense UX/UI*  
*Código fuente analizado: `frontend/` (App.tsx, Sidebar.tsx, constants.ts, pages/*, components/*)*
