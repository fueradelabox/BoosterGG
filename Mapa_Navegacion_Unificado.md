# 🗺 Mapa de Navegación Unificado — Booster 2.0

> **Auditoría Estática del Portal Unificado `app.boosterchile.com`**
> Fecha: 2026-03-19 | Modo: READ-ONLY | Skill: `unified_router_auditor`

---

## 1. Arquitectura de Autenticación

### Stack de Auth
| Componente | Tecnología | Archivo |
|---|---|---|
| Provider de Auth | Firebase Authentication | `contexts/AuthContext.tsx` |
| Flujo de Login | `signInWithEmailAndPassword` | `pages/LoginPage.tsx` |
| Token | Firebase ID Token (JWT) | `AuthContext → getIdToken()` |
| Profile Backend | `GET /api/auth/me` | `fetchWithAuth` tras login |
| Guard de Ruta | `ProtectedRoute.tsx` (Outlet pattern) | `components/ProtectedRoute.tsx` |

### Flujo de Autenticación

```mermaid
sequenceDiagram
    participant U as Usuario
    participant LP as LoginPage
    participant FB as Firebase Auth
    participant BE as Backend /api/auth/me
    participant AC as AuthContext
    participant PR as ProtectedRoute

    U->>LP: Email + Password
    LP->>FB: signInWithEmailAndPassword()
    FB-->>AC: onAuthStateChanged(firebaseUser)
    AC->>FB: getIdToken()
    FB-->>AC: JWT Token
    AC->>BE: GET /api/auth/me (con JWT)
    BE-->>AC: { data: UserProfile { role, ... } }
    LP->>LP: role → roleRoutes[role]
    LP->>PR: navigate(/portal/{rol})
    PR->>PR: currentUser ? <Outlet/> : <Navigate to="/login"/>
```

---

## 2. Mapa de Redirección Post-Login por Rol

> Definido en `LoginPage.tsx` líneas 44–52

| Rol del JWT | Portal Destino | Componente |
|---|---|---|
| **Driver** | `/portal/driver` | `DriverPortal.tsx` |
| **Shipper** | `/portal/shipper` | `ShipperPortal.tsx` |
| **Carrier** | `/portal/fleet` | `FleetCommandPortal.tsx` |
| **Admin** | `/portal/admin` | `AdminPortal.tsx` |
| **Stakeholder** | `/portal/admin` | `AdminPortal.tsx` (compartido) |
| **ESGCertifier** | `/portal/admin` | `AdminPortal.tsx` (compartido) |
| **BoosterOperator** | `/portal/admin` | `AdminPortal.tsx` (compartido) |
| *(Default/fallback)* | `/dashboard` | `DashboardPage.tsx` |

---

## 3. Diagrama de Flujo Post-Login (Mermaid)

```mermaid
graph TD
    A["🔐 /login<br>LoginPage"] -->|Firebase Auth OK| B{"¿Rol del JWT?"}

    B -->|Driver| D["🚛 /portal/driver<br>DriverPortal"]
    B -->|Shipper| S["📦 /portal/shipper<br>ShipperPortal"]
    B -->|Carrier| F["🏢 /portal/fleet<br>FleetCommandPortal"]
    B -->|Admin| AD["⚙️ /portal/admin<br>AdminPortal"]
    B -->|Stakeholder| AD
    B -->|ESGCertifier| AD
    B -->|BoosterOperator| AD
    B -->|"Otro / null"| DASH["📊 /dashboard<br>DashboardPage"]

    D --> D1["🚀 Acciones Rápidas<br>Iniciar/Pausar/Finalizar viaje"]
    D --> D2["🎙 Asistente de Voz<br>Gemini STT"]
    D --> D3["📍 Ruta + Hitos<br>Milestones timeline"]
    D --> D4["🚨 SOS Emergencia"]

    S --> S1["📄 Upload PDF<br>Gemini Flash extracción"]
    S --> S2["🌿 Huella de Carbono<br>BarChart"]
    S --> S3["📊 Mix de Carga<br>PieChart"]
    S --> S4["💳 Pagos + ESG Cert"]

    F --> F1["🗺 Flota en Tiempo Real<br>Mapa + marcadores"]
    F --> F2["🚨 Alertas<br>Severity filter"]
    F --> F3["🔧 Mantenimiento<br>Tareas por vehículo"]
    F --> F4["📋 Documentación<br>Checklist legal"]

    AD --> AD1["📊 Analíticas ESG<br>Emisiones CO₂ charts"]
    AD --> AD2["👥 Gestión Usuarios<br>CRUD tabla"]
    AD --> AD3["🗺 Mapa de Calor<br>Tráfico por cuadrante"]
    AD --> AD4["⬇ Exportar CSV"]

    subgraph "Rutas Compartidas (Layout sidebar)"
        SHARED["/dashboard, /loads, /shipments,<br>/alerts, /matching, /carbon,<br>/routes, /predictions, /analytics-assistant,<br>/contracts, /documents-ai,<br>/carbon-vault, /integrations,<br>/simulator, /fleet, /observatorio,<br>/green-finance, /datalake,<br>/api-marketplace, /gamification,<br>/settings"]
    end

    D -.->|"sidebar nav"| SHARED
    S -.->|"sidebar nav"| SHARED
    F -.->|"sidebar nav"| SHARED
    AD -.->|"sidebar nav"| SHARED
```

---

## 4. Árbol Completo de Rutas

### Rutas Públicas (sin auth)

| Ruta | Componente | Descripción |
|---|---|---|
| `/login` | `LoginPage` | Formulario de autenticación Firebase |
| `/register` | `RegisterPage` | Registro de nuevos usuarios |
| `/` | `HomePage` | Landing page dentro del Layout |
| `*` | `Navigate → /` | Catch-all redirect |

### Rutas Protegidas (requieren `currentUser`)

#### Portales SaaS por Rol
| Ruta | Componente | Rol Primario | Funcionalidades |
|---|---|---|---|
| `/portal/driver` | `DriverPortal` | Driver | Trip actions, voice assistant, milestones |
| `/portal/shipper` | `ShipperPortal` | Shipper | PDF upload, carbon charts, payments, ESG cert |
| `/portal/fleet` | `FleetCommandPortal` | Carrier | Fleet map, alerts, maintenance, documents |
| `/portal/admin` | `AdminPortal` | Admin+ | ESG analytics, user management, heatmap, CSV |

#### Dashboard General
| Ruta | Componente | Roles con Quick Actions |
|---|---|---|
| `/dashboard` | `DashboardPage` | Admin (Usuarios, Rutas), Shipper (Mis Cargas), Carrier (Ofertas, Reputación) |

#### Core Operacional
| Ruta | Componente | Descripción |
|---|---|---|
| `/loads` | `LoadOrchestrationPage` | Gestión de cargas |
| `/shipments` | `VisibilitySecurityPage` | Seguimiento de envíos |
| `/alerts` | `AlertsPage` | Alertas del sistema |
| `/matching` | `SmartMatchingPage` | Motor de matching inteligente |
| `/carbon` | `CarbonDashboardPage` | Dashboard de huella de carbono |
| `/routes` | `RouteOptimizerPage` | Optimizador de rutas IA |
| `/predictions` | `PredictiveAnalyticsPage` | Analítica predictiva |

#### AI & Documents
| Ruta | Componente | Descripción |
|---|---|---|
| `/analytics-assistant` | `AnalyticsAssistantPage` | AAaaS - Asistente analítico |
| `/contracts` | `ContractCopilotPage` | Copiloto de contratos IA |
| `/documents-ai` | `DocuBoosterPage` | Procesamiento de documentos |
| `/carbon-vault` | `CarbonVaultPage` | Bóveda de créditos de carbono |

#### Marketplace & Gamification
| Ruta | Componente | Descripción |
|---|---|---|
| `/api-marketplace` | `ApiMarketplacePage` | Marketplace de APIs |
| `/gamification` | `FleetGamificationPage` | Gamificación de flota |

#### Workflows por Rol
| Ruta | Componente | Rol Target |
|---|---|---|
| `/create-request` | `CreateShipmentRequestPage` | Shipper |
| `/my-requests` | `MyRequestsPage` | Shipper |
| `/opportunities` | `AvailableRequestsPage` | Carrier |
| `/carrier-dashboard` | `CarrierDashboard` | Carrier |
| `/carrier-company` | `CarrierCompanyDashboard` | Carrier (Company) |
| `/carrier-independent` | `CarrierIndependentDashboard` | Carrier (Independent) |
| `/driver-dashboard` | `DriverDashboard` | Driver |
| `/owner-driver-dashboard` | `OwnerDriverDashboard` | Owner-Driver |

#### Administrativos & Certificación
| Ruta | Componente | Descripción |
|---|---|---|
| `/esg-certifier` | `ESGCertifierDashboard` | Dashboard ESG Certifier |
| `/operator` | `BoosterOperatorDashboard` | Dashboard Operador Booster |
| `/observatorio` | `TransportObservatoryPage` | Observatorio de Transporte |
| `/analytics` | `SustainabilityPage` | Sostenibilidad |
| `/settings` | `CollaborationPage` | Configuración / Colaboración |
| `/fleet` | `FleetPage` | Gestión de flota |
| `/integrations` | `IntegrationsPage` | Integraciones externas |
| `/simulator` | `SimulatorPage` | Simulador Digital Twin |
| `/green-finance` | `GreenFinancePage` | Financiamiento Verde |
| `/datalake` | `DataLakeDashboard` | Dashboard Data Lake |

#### Redirects Legacy
| Ruta Antigua | Ruta Nueva |
|---|---|
| `/load-orchestration` | → `/loads` |
| `/visibility-security` | → `/shipments` |
| `/sustainability` | → `/analytics` |
| `/collaboration` | → `/settings` |

---

## 5. Análisis del Guard RBAC

### Implementación Actual

```
ProtectedRoute.tsx (línea 18):
  return currentUser ? <Outlet /> : <Navigate to="/login" replace />;
```

> [!WARNING]
> **El `ProtectedRoute` NO implementa filtrado por rol.** Es un guard puramente de autenticación (¿hay usuario logueado?). **Cualquier usuario autenticado puede acceder a CUALQUIER ruta protegida**, independientemente de su rol.

### Hallazgos de Seguridad

| # | Hallazgo | Severidad | Detalle |
|---|---|---|---|
| 1 | **Sin Route Guard por Rol** | 🔴 Alta | `ProtectedRoute` solo verifica `currentUser != null`. Un `Driver` puede navegar manualmente a `/portal/admin` o `/operator`. |
| 2 | **Redirección client-side** | 🟡 Media | El filtrado por rol ocurre SOLO en `LoginPage.tsx` al momento de navegar. Si el usuario escribe la URL manualmente, accede a cualquier portal. |
| 3 | **Quick Actions filtradas en Dashboard** | 🟢 Baja | `DashboardPage` filtra acciones por `action.roles.includes(currentUser.role)`, pero esto es cosmético — las rutas en sí no están protegidas. |
| 4 | **APIs backend como última defensa** | 🟡 Media | Los portales llaman a APIs como `/api/users` (Admin) o `/api/fleet/vehicles?carrierId=X`. La autorización real depende del backend. |
| 5 | **Roles en Prisma vs Frontend** | 🟡 Media | Prisma define 6 roles (`Admin`, `Shipper`, `Carrier`, `Driver`, `ESGCertifier`, `BoosterOperator`) pero `LoginPage` también maneja `Stakeholder` que NO existe en el enum. |

### Recomendación

Implementar un `RoleGuard` wrapper:
```tsx
// Propuesta: components/RoleGuard.tsx
const RoleGuard: React.FC<{ allowedRoles: string[] }> = ({ allowedRoles }) => {
  const { currentUser } = useAuth();
  if (!currentUser) return <Navigate to="/login" />;
  if (!allowedRoles.includes(currentUser.role)) return <Navigate to="/dashboard" />;
  return <Outlet />;
};
```

---

## 6. Resumen de Funcionalidades por Portal

### 🚛 Driver Portal (`/portal/driver`)
- **UX**: Alta visibilidad, botones masivos, diseño para uso con una sola mano
- **Funciones**: Iniciar/Pausar/Finalizar viaje, SOS emergencia
- **Voice AI**: Grabación de audio → `POST /api/voice/transcribe` (Gemini)
- **Data**: `GET /api/fleet/trips?driverName={name}` — milestones timeline
- **Color primario**: `#00FF88` (verde neón)

### 📦 Shipper Portal (`/portal/shipper`)
- **UX**: Corporate dashboard con gráficos y métricas financieras
- **Funciones**: Subir PDFs de carga, visualizar huella de carbono, pagos, certificado ESG
- **AI**: Gemini Flash para extracción de datos de documentos (`POST /api/documents/process`)
- **Data**: `GET /api/dashboard/shipper?shipperId={id}` — stat cards, carbon data, cargo mix, payments
- **Color primario**: `#3f7fbf` (azul corporativo)

### 🏢 Fleet Command Portal (`/portal/fleet`)
- **UX**: Centro de comando con mapa, alertas y mantenimiento
- **Funciones**: Mapa flota tiempo real, alertas por severidad, mantenimiento predictivo, checklist documentación
- **Data**: `GET /api/fleet/{vehicles,alerts,maintenance}?carrierId={id}`
- **Refresh**: Auto-refresh cada 30 segundos
- **Color primario**: `#58a6ff` (azul claro)

### ⚙️ Admin Portal (`/portal/admin`)
- **UX**: Panel analítico con KPIs, charts y gestión de usuarios
- **Funciones**: Evolución emisiones CO₂, mapa de calor tráfico, tabla de usuarios, exportar CSV
- **Tabs**: 📊 Analíticas ESG | 👥 Gestión de Usuarios
- **Data**: `GET /api/analytics/{emissions,heatmap}`, `GET /api/users`
- **Color primario**: `#79c0ff` → `#a5d6ff` (gradiente azul)

---

## 7. Provider Stack (Orden de wrapping)

```
ErrorBoundary
  └─ QueryProvider (React Query)
      └─ APIProvider (Google Maps)
          └─ I18nProvider (i18n)
              └─ AuthProvider (Firebase)
                  └─ ToastProvider
                      └─ <Routes>
```

> Todos los portales y rutas protegidas están envueltos en este stack.

---

*Generado automáticamente por skill `unified_router_auditor` — Antigravity Agent*
*2026-03-19 23:43 CLT*
