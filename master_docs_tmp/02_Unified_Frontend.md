<div style="page-break-after: always;"></div>

# Capítulo 2: Portal Unificado Frontend y Arquitectura Reactiva

![Frontend SPA](../Master_Diagrams/Booster_Frontend_SPA.png)

*(Código fuente de diagrama: [Ver archivo Mermaid](../Master_Diagrams/Booster_Frontend_SPA.mermaid))*

---

## 2.1 Stack Tecnológico Verificado

El frontend de Booster 2.0 se construye sobre un stack moderno verificado empíricamente en `frontend/package.json`:

| Dependencia | Versión | Función |
|------------|---------|---------|
| `react` | 18.3.1 | Biblioteca UI con Concurrent Features |
| `react-dom` | 18.3.1 | Renderer DOM |
| `react-router-dom` | 7.6.2 | Enrutamiento declarativo con Data API v2 |
| `@tanstack/react-query` | 5.62.0 | Server state management + cache asíncrono |
| `@tanstack/react-query-devtools` | 5.62.0 | Inspector de queries en desarrollo |
| `@vis.gl/react-google-maps` | 0.11.2 | Renderizado WebGL de mapas Google nativo |
| `socket.io-client` | 4.8.3 | WebSocket bidireccional para telemetría push |
| `zod` | 3.25.76 | Validación de esquemas en runtime |
| `react-hook-form` | 7.51.0 | Gestión de formularios sin re-renders |
| `@hookform/resolvers` | 5.2.2 | Puente Zod ↔ React Hook Form |
| `recharts` | 2.15.3 | Gráficos SVG para dashboards analíticos |
| `react-hot-toast` | 2.6.0 | Notificaciones toast |
| `react-icons` | 5.5.0 | Iconografía (FontAwesome, Material, Hero) |
| `firebase` | 12.10.0 | Autenticación OAuth federada |
| `@google/genai` | 1.5.1 | SDK Gemini AI para asistente NLP en cliente |
| `vite` | 6.2.0 | Build tool con HMR nativo ESM |
| `typescript` | 5.8.2 | Type system estricto |
| `@vitejs/plugin-react` | 5.0.0 | Plugin Babel/SWC para JSX transform |
| `vitest` | 4.0.18 | Test runner compatible con Vite |
| `@playwright/test` | 1.57.0 | E2E testing framework |
| `@axe-core/react` | 4.8.0 | Auditoría de accesibilidad WCAG en dev |

**Total: 16 dependencias de producción, 9 de desarrollo.** Ninguna dependencia legacy de Webpack, Babel standalone, o state managers monolíticos como Redux.

---

## 2.2 Vite 6: La Eliminación de Webpack

### 2.2.1 Configuración del Build Tool

El archivo `vite.config.ts` (24 líneas) demuestra la filosofía de configuración mínima de Vite:

```typescript
export default defineConfig(({ mode }) => {
    const env = loadEnv(mode, '.', '');
    return {
      server: { port: 3000, host: '0.0.0.0' },
      plugins: [react()],
      define: {
        'process.env.API_KEY': JSON.stringify(env.GEMINI_API_KEY),
        'process.env.GEMINI_API_KEY': JSON.stringify(env.GEMINI_API_KEY)
      },
      resolve: {
        alias: { '@': path.resolve(__dirname, '.') }
      }
    };
});
```

**Decisiones técnicas observadas:**

1. **`loadEnv(mode, '.', '')`**: Carga variables de entorno desde el directorio raíz (no `./src`), permitiendo que `GEMINI_API_KEY` esté disponible sin prefijo `VITE_`. Esto es un patrón inusual; normalmente Vite solo expone variables con prefijo `VITE_`. Aquí se usa `define` para inyectar la key de Gemini como constante de compilación accesible vía `process.env.API_KEY`, habilitando el SDK `@google/genai` en el cliente sin exponer la variable en la cadena de env del navegador.

2. **`host: '0.0.0.0'`**: Bind a todas las interfaces de red, requerido para que el servidor de desarrollo sea accesible desde contenedores Docker (e.g., cuando el frontend corre en el compose E2E y Playwright conecta desde otro contenedor).

3. **Path alias `@`**: Mapea a la raíz del proyecto frontend, permitiendo imports como `@/components/RoleGuard` en lugar de rutas relativas `../../components/RoleGuard`. Esto elimina la fragilidad de imports con `../` profundos en un proyecto con 50+ páginas.

### 2.2.2 Por Qué No Webpack

Vite 6 opera sobre **ESBuild** (escrito en Go) para el pre-bundling de dependencias y **Rollup** para el build de producción. La diferencia con Webpack es estructural:

| Aspecto | Webpack 5 | Vite 6 (Booster 2.0) |
|---------|-----------|----------------------|
| Dev Server Start | 10–30s (bundle completo) | <500ms (ESM nativo) |
| HMR Latency | 1–5s (reconstruye módulos) | <50ms (invalida solo el módulo editado) |
| Build Time | 30–60s (50+ páginas) | 5–15s (Rollup paralelo + tree shaking) |
| Config Lines | ~150+ (loaders, plugins) | 24 líneas totales |
| Code Splitting | Manual (`React.lazy` + router) | Automático en lazy imports |

La eliminación de Webpack fue una decisión de productividad directa: con 50+ páginas lazy-loaded, el HMR de Webpack degradaba a >3 segundos por cada cambio de componente, haciendo insostenible el desarrollo iterativo de UI para 7 roles diferentes.

---

## 2.3 Arquitectura Multi-Rol: RoleGuards y Prevención de UI Bleeding

### 2.3.1 El Problema del UI Bleeding

En una plataforma multi-tenant como Booster 2.0, donde **transportistas (Carrier), embarcadores (Shipper), conductores (Driver), certificadores ESG, operadores internos y administradores** acceden al mismo SPA, el riesgo de **UI Bleeding** es crítico: un usuario de rol `Driver` que ve opciones de menú de `Admin`, o un `Shipper` que accede a dashboards de flota de un `Carrier`. Este no es solo un problema estético; es un riesgo de seguridad que puede exponer datos comerciales sensibles entre competidores que comparten la plataforma.

### 2.3.2 Solución: Doble Barrera de Acceso

Booster 2.0 implementa una **doble barrera de protección** en el routing:

**Barrera 1 — `ProtectedRoute`** (22 líneas): Verifica que exista un usuario autenticado en el `AuthContext`. Si no hay sesión activa (o el token JWT expiró), redirige a `/login`. Este componente opera como el primer gateway:

```typescript
const ProtectedRoute: React.FC = () => {
  const { currentUser, isLoading } = useAuth();
  if (isLoading) return <LoadingSpinner />;
  return currentUser ? <Outlet /> : <Navigate to="/login" replace />;
};
```

**Barrera 2 — `RoleGuard`** (34 líneas): Verifica que el rol del usuario autenticado esté incluido en el array `allowedRoles` de la ruta. Si el rol no coincide, redirige a `/dashboard` (la vista segura universal):

```typescript
const RoleGuard: React.FC<RoleGuardProps> = ({ allowedRoles }) => {
  const { currentUser, isLoading } = useAuth();
  if (isLoading) return <LoadingSpinner />;
  if (!currentUser) return <Navigate to="/login" replace />;
  if (!allowedRoles.includes(currentUser.role)) {
    return <Navigate to="/dashboard" replace />;
  }
  return <Outlet />;
};
```

La propiedad `allowedRoles` está tipada como `UserProfile['role'][]`, lo que significa que TypeScript valida en compile-time que solo roles definidos en el tipo `UserProfile` sean asignables. Un typo como `'Admn'` en lugar de `'Admin'` es detectado por `tsc --noEmit` en el Quality Gate del CI.

### 2.3.3 Tabla de Segregación RBAC Verificada

El análisis exhaustivo del `App.tsx` (199 líneas) revela la siguiente matriz de acceso verificada empíricamente:

| Grupo de Rutas | Roles Permitidos | Rutas |
|----------------|-----------------|-------|
| Universal | Todos los autenticados | `/dashboard`, `/alerts`, `/settings`, `/observatorio` |
| Core Logístico | Admin, Shipper, Carrier | `/matching`, `/carbon`, `/routes`, `/analytics-assistant`, `/contracts`, `/documents-ai`, `/carbon-vault`, `/analytics`, `/green-finance`, `/gamification` |
| Flujo Embarcador | Admin, Shipper | `/create-request`, `/my-requests`, `/shipments`, `/simulator` |
| Flujo Transportista | Admin, Carrier | `/opportunities`, `/carrier-dashboard`, `/carrier-company`, `/carrier-independent`, `/fleet`, `/loads` |
| Flujo Conductor | Admin, Driver | `/driver-dashboard`, `/owner-driver-dashboard` |
| Admin Exclusivo | Admin | `/predictions`, `/integrations`, `/datalake`, `/api-marketplace` |
| Radar en Vivo | Admin, Carrier | `/live-radar` |
| ESG Dashboard | Admin, Shipper, Carrier | `/esg-dashboard` |
| ESG Certificador | Admin, ESGCertifier | `/esg-certifier` |
| Portal Driver | Driver | `/portal/driver` |
| Portal Shipper | Shipper | `/portal/shipper` |
| Portal Fleet | Carrier | `/portal/fleet` |
| Portal Admin | Admin, Stakeholder, ESGCertifier, BoosterOperator | `/portal/admin`, `/operator` |

**Observaciones críticas:**

1. **Admin hereda acceso total:** El rol `Admin` aparece en **todos** los grupos de RoleGuard. Esto es by-design: el Admin de Booster es un super-usuario operacional que necesita visibilidad completa para soporte técnico y resolución de disputas entre Shippers y Carriers.

2. **Portales SaaS exclusivos:** Los portales `/portal/*` son single-role (excepto `/portal/admin`). Un Driver que intenta acceder a `/portal/shipper` es redirigido a `/dashboard`, sin recibir información de que el portal existe.

3. **7 roles operativos distintos** están representados en el routing: `Admin`, `Shipper`, `Carrier`, `Driver`, `ESGCertifier`, `BoosterOperator`, `Stakeholder`. El sistema de 11 roles definido en `mcp_config.json` incluye 4 roles adicionales que aún no tienen rutas específicas en el frontend.

### 2.3.4 Provider Tree: Orden de Inicialización

El `App.tsx` define un **provider tree de 7 niveles** con un orden de inicialización deliberado:

```
ErrorBoundary             // Captura errores fatales de rendering
  └─ QueryProvider        // TanStack Query client (staleTime: 5min)
      └─ APIProvider      // Google Maps WebGL (vis.gl, apiKey)
          └─ I18nProvider  // Internacionalización (es/en)
              └─ AuthProvider  // JWT session + AuthContext
                  └─ ToastProvider  // Notificaciones efímeras
                      └─ Suspense  // Fallback para lazy chunks
                          └─ Routes  // React Router v7
```

**¿Por qué `QueryProvider` está antes que `AuthProvider`?** Porque el `AuthProvider` necesita hacer un `fetch` al endpoint `/api/auth/me` para restaurar la sesión desde `localStorage`. Si TanStack Query no estuviera inicializado antes, este fetch no podría beneficiarse del cache layer. Además, si el `AuthProvider` falla (token expirado), el `ErrorBoundary` superior lo captura sin crashear el QueryClient, permitiendo una degradación graceful hacia la página de login.

**¿Por qué `APIProvider` (Google Maps) está antes de `AuthProvider`?** Porque la inicialización del SDK de Google Maps es asíncrona y costosa (~200ms para cargar el runtime WebGL). Colocarlo antes permite que el SDK se precargue mientras el `AuthProvider` verifica la sesión JWT, reduciendo el tiempo total de primera pintura significativa (FCP) de las páginas con mapa.

---

## 2.4 TanStack Query v5: Server State como Fuente de Verdad

### 2.4.1 Eliminación del Estado Global

Booster 2.0 no usa Redux, MobX ni ningún state manager global para datos del servidor. En su lugar, TanStack Query v5 opera como **cache de servidor asíncrono**: cada query tiene una key única, un tiempo de frescura (`staleTime`), y un tiempo de garbage collection (`gcTime`).

La configuración global en `QueryProvider.tsx`:

```typescript
const queryClient = new QueryClient({
    defaultOptions: {
        queries: {
            staleTime: 5 * 60 * 1000,      // 5 minutos — dato considerado fresco
            gcTime: 10 * 60 * 1000,         // 10 minutos — cache antes de purga
            retry: 1,                        // 1 reintento en caso de error
            refetchOnWindowFocus: false,     // NO refetch al cambiar de tab
            refetchOnReconnect: true,        // SÍ refetch al reconectar red
        },
        mutations: {
            retry: 0,                        // CERO reintentos en mutaciones
        },
    },
});
```

**Justificación del `staleTime: 5 min`:** En logística, los datos de cotización, estado de shipments y matching scores cambian con baja frecuencia en períodos cortos. Un staleTime de 5 minutos significa que si un usuario navega de `/dashboard` a `/matching` y regresa a `/dashboard` en menos de 5 minutos, la segunda visita usa datos cacheados sin hacer un nuevo request HTTP. Esto reduce la carga al backend en un factor estimado de 3–5x para usuarios que navegan frecuentemente entre secciones.

**`refetchOnWindowFocus: false`:** Esta decisión es deliberada. En el default de TanStack Query esto es `true`, causando un refetch cada vez que el usuario cambia de tab del navegador y regresa. Para operadores logísticos que trabajan con múltiples tabs (e.g., una con el mapa, otra con cotizaciones, otra con el email), esto generaría un bombardeo de requests innecesarios. La actualización de datos se delega a los mecanismos de push (WebSocket) para datos de telemetría, y a refetch manual para datos de negocio.

**`retry: 0` para mutaciones:** Las mutaciones (POST/PUT/DELETE) no se reintentan automáticamente porque un reintento de una mutación podría causar duplicación de datos (e.g., crear dos shipments idénticos). El manejo de errores de mutación se delega al componente que invoca la mutación, que muestra un toast de error y permite al usuario reintentar manualmente.

### 2.4.2 Patrón de Queries por Dominio

El proyecto organiza las queries en módulos por feature. El ejemplo verificado en `observatoryApi.ts` muestra el patrón:

```typescript
export const useGetPredictionsQuery = () => {
    return useQuery({
        queryKey: ['observatoryPredictions'],
        queryFn: async (): Promise<CongestionPrediction[]> => {
            const response = await fetch('/api/observatory/predictions');
            if (!response.ok) throw new Error('Network response was not ok');
            const json = await response.json();
            return json.data;
        }
    });
};
```

Cada hook encapsula: la queryKey (usada para invalidación selectiva), la función de fetch, el tipo de retorno, y el manejo de errores. Los componentes consumidores solo necesitan desestructurar `{ data, isLoading, error }` sin conocer detalles de networking.

---

## 2.5 Inteligencia Geoespacial: WebGL Maps + Telemetría Push

### 2.5.1 Google Maps vía vis.gl — Renderizado GPU-Acelerado

El componente `GoogleMapComponent.tsx` (61 líneas, memorizado con `React.memo`) utiliza `@vis.gl/react-google-maps` en lugar del legacy `@react-google-maps/api`. Esta decisión es técnicamente significativa:

```typescript
import { Map, AdvancedMarker } from '@vis.gl/react-google-maps';

const GoogleMapComponent: React.FC<GoogleMapComponentProps> = ({
  mapId = 'smartcargo-map',
  center, zoom, markerPosition, markerTitle,
  style = { height: '100%', minHeight: '300px', width: '100%',
            borderRadius: '0.75rem', overflow: 'hidden' }
}) => {
  return (
    <Map
      mapId={mapId}
      center={center}
      zoom={zoom}
      gestureHandling={'greedy'}
      disableDefaultUI={false}
      reuseMaps={true}  // ← Reutiliza instancias WebGL entre navigaciones
    >
      {markerPosition && (
        <AdvancedMarker position={markerPosition} title={markerTitle}>
          <span style={{ fontSize: '24px' }}>📍</span>
        </AdvancedMarker>
      )}
    </Map>
  );
};

export default React.memo(GoogleMapComponent);
```

**Propiedades clave:**

1. **`reuseMaps={true}`**: Cuando el usuario navega entre páginas que contienen mapas (e.g., `/live-radar` → `/fleet` → `/routes`), la instancia WebGL del mapa se recicla en lugar de destruirse y recrearse. Esto evita el overhead de reinicializar el contexto WebGL (~150ms) y mantiene el tile cache del mapa, resultando en transiciones instantáneas entre vistas cartográficas.

2. **`gestureHandling='greedy'`**: El mapa captura todos los gestos de toque/scroll sin requerir Ctrl+scroll en desktop o two-finger en mobile. Esto es apropiado para una aplicación de tracking logístico donde el mapa es el elemento primario de interacción, no un widget secundario embebido en un artículo de texto.

3. **`AdvancedMarker` con custom content**: En lugar de los markers clásicos de Google Maps (íconos fijos de PNG), se usa `AdvancedMarker` que acepta JSX arbitrario como hijo. Esto permite renderizar HTML personalizado (emoji, SVG animados, componentes React) directamente sobre el canvas WebGL.

4. **`React.memo` wrapper**: El componente se memoriza para evitar re-renders cuando las props no cambian. En un escenario con telemetría push actualizando `markerPosition` cada 10 segundos, `React.memo` asegura que solo se re-renderiza el marker, no el contenedor del mapa completo.

### 2.5.2 Pipeline de Telemetría Push: Socket.io → State → WebGL

El flujo de datos para el tracking en vivo de vehículos es un pipeline de 4 etapas verificado en el código:

```
[IoT Device] →TCP→ [Node.js TCP Server] →EventBus→ [Socket.io v4]
    →WebSocket→ [useTelemetrySocket hook] →React State→ [LiveTrackingMap]
        →vis.gl AdvancedMarker→ [WebGL Canvas @ 60 FPS]
```

**Etapa 1 — `useTelemetrySocket.ts`** (48 líneas): Hook dedicado que establece una conexión Socket.io al backend y escucha el evento `device:location_update`:

```typescript
export interface TelemetryUpdate {
    deviceId: string;
    latitude: number;
    longitude: number;
    speed: number;
    timestamp: string;
    ignition: number;
}

export const useTelemetrySocket = () => {
    const [lastUpdate, setLastUpdate] = useState<TelemetryUpdate | null>(null);
    const [isConnected, setIsConnected] = useState(false);

    useEffect(() => {
        const socket: Socket = io(SOCKET_URL, {
            transports: ['websocket'],  // ← Fuerza WebSocket nativo, no long-polling
            autoConnect: true,
        });

        socket.on('device:location_update', (data: TelemetryUpdate) => {
            setLastUpdate(data);
        });

        return () => { socket.disconnect(); };
    }, []);

    return { lastUpdate, isConnected };
};
```

**Decisión de `transports: ['websocket']`**: Desactiva el fallback de long-polling de Socket.io. En long-polling, cada "push" requiere un ciclo HTTP completo (request → response → close → new request), introduciendo latencia de 100–500ms por actualización. Con WebSocket nativo, la conexión persiste y cada update es un frame binario de ~50 bytes con latencia <10ms. Para tracking logístico con actualizaciones cada 10 segundos, esta diferencia es imperceptible; pero cuando múltiples vehículos envían telemetría simultáneamente, la reducción de overhead HTTP es significativa a escala.

**Etapa 2 — `LiveTrackingMap.tsx`** (56 líneas): Componente que consume el hook y renderiza el mapa con indicador de estado LIVE/OFFLINE:

```typescript
const LiveTrackingMap: React.FC<LiveTrackingMapProps> = ({
    initialCenter = { lat: -33.4489, lng: -70.6693 }, // Santiago, Chile
    zoom = 12,
    filterDeviceId
}) => {
    const { lastUpdate, isConnected } = useTelemetrySocket();

    useEffect(() => {
        if (lastUpdate) {
            if (filterDeviceId && lastUpdate.deviceId !== filterDeviceId) return;
            const newPos = { lat: lastUpdate.latitude, lng: lastUpdate.longitude };
            setMarker(newPos);
            setCenter(newPos); // Auto-center
        }
    }, [lastUpdate, filterDeviceId]);

    return (
        <div className="relative h-full w-full">
            <div className="absolute top-2 right-2 z-10 ...">
                <span className={`w-2 h-2 rounded-full ${
                    isConnected ? 'bg-green-500 animate-pulse' : 'bg-red-500'
                }`} />
                {isConnected ? 'LIVE' : 'OFFLINE'}
                {lastUpdate && <span>{lastUpdate.speed} km/h</span>}
            </div>
            <GoogleMapComponent center={center} zoom={zoom} markerPosition={marker} />
        </div>
    );
};
```

**Auto-centering y filtrado**: El prop `filterDeviceId` permite que una instancia del mapa muestre solo las actualizaciones de un vehículo específico (útil en la vista de detalle de flota), mientras que sin filtro, todas las actualizaciones son renderizadas (útil en el Live Command Center `/live-radar`). El auto-centering (`setCenter(newPos)`) mueve suavemente la viewport del mapa hacia la última posición reportada, manteniendo el vehículo siempre visible.

### 2.5.3 Hook Genérico de WebSocket: useWebSocket

Además del hook específico de telemetría, el proyecto incluye `useWebSocket.ts` (200 líneas), un hook genérico de propósito general con las siguientes capacidades:

| Característica | Implementación |
|---------------|---------------|
| Reconexión automática | Hasta 5 intentos con intervalo de 3 segundos |
| Pub/Sub en cliente | `subscribe(event, callback)` → retorna `unsubscribe()` |
| Room-based messaging | `sendMessage('join:shipment', shipmentId)` |
| Type-safe events | `WebSocketMessage { event: string, data: any }` |
| Ciclo de vida React | Cleanup automático en `useEffect` return |

Este hook alimenta dos hooks de conveniencia de alto nivel:

- **`useShipmentTracking(shipmentId)`**: Se suscribe a `location:updated` y `shipment:updated` para un envío específico, devolviendo `{ isConnected, location, status }`.
- **`useNotifications(userId)`**: Se suscribe al evento `notification` y mantiene un buffer circular de las últimas 50 notificaciones con `setNotifications(prev => [data, ...prev].slice(0, 50))`.

---

## 2.6 Validación de Formularios: Zod + React Hook Form

### 2.6.1 Arquitectura de Validación

Booster 2.0 implementa un patrón de **schema-first validation** donde Zod define el contrato de datos y React Hook Form se encarga del state management del formulario:

```typescript
// Verificado en LoginPage.tsx
import { zodResolver } from '@hookform/resolvers/zod';

const loginSchema = z.object({
    username: z.string().min(1, 'El usuario es requerido'),
    password: z.string().min(1, 'La contraseña es requerida'),
});

const { register, handleSubmit, formState: { errors } } = useForm({
    resolver: zodResolver(loginSchema),
});
```

**¿Por qué Zod y no Yup?** Zod es TypeScript-first: el tipo del formulario se infiere automáticamente del esquema con `z.infer<typeof loginSchema>`, eliminando la duplicación de tipos entre el esquema de validación y la interfaz TypeScript. Yup requiere definir los tipos por separado, creando una fuente de drift potencial.

**¿Por qué React Hook Form y no Formik?** React Hook Form opera con **refs** (uncontrolled components) en lugar de state (controlled components). Esto significa que cada keystroke del usuario no provoca un re-render del formulario completo. En formularios complejos como la creación de un shipment request (con campos de origen, destino, peso, dimensiones, tipo de carga, fechas, y contactos), la diferencia entre 0 re-renders por keystroke (React Hook Form) y N re-renders por keystroke (Formik) es perceptible para el usuario en dispositivos móviles de gama media que usan los conductores en terreno.

---

## 2.7 Autenticación: JWT con Session Restoration

### 2.7.1 AuthContext — El Corazón de la Sesión

El `AuthContext.tsx` (143 líneas) implementa el ciclo completo de autenticación:

**Session Restoration on Mount:**

```typescript
useEffect(() => {
    const restoreSession = async () => {
      const savedToken = localStorage.getItem('token');
      if (savedToken) {
        const response = await fetch(`${API_URL}/api/auth/me`, {
          headers: { 'Authorization': `Bearer ${savedToken}` },
        });
        if (response.ok) {
          const result = await response.json();
          setToken(savedToken);
          setCurrentUser(result.data);
        } else {
          localStorage.removeItem('token');
        }
      }
      setIsLoading(false);
    };
    restoreSession();
}, []);
```

Al montar la aplicación, el `AuthProvider` verifica si existe un token JWT en `localStorage`. Si existe, envía un request a `/api/auth/me` para validar que el token no haya expirado ni haya sido blacklisted en Redis. Si la validación falla (HTTP 401), el token se purga y el usuario ve la pantalla de login. Si la validación es exitosa, la sesión se restaura sin requerir re-autenticación.

**Login Flow:**

```typescript
const login = async (username: string, password: string): Promise<void> => {
    const response = await fetch(`${API_URL}/api/auth/login`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ username, password }),
    });
    // Soporta dos formatos de respuesta:
    // { token, user } (directo)
    // { success: true, data: { token, user } } (envelope)
    if (data.token) {
      setToken(data.token); setCurrentUser(data.user);
      localStorage.setItem('token', data.token);
    } else if (data.data?.token) {
      setToken(data.data.token); setCurrentUser(data.data.user);
      localStorage.setItem('token', data.data.token);
    }
};
```

El soporte de dos formatos de respuesta (`{ token }` directo y `{ data: { token } }` envelope) muestra la evolución del API: al migrar al formato envelope estandarizado, se mantuvo compatibilidad con el formato anterior para evitar un breaking change en el frontend durante la transición.

### 2.7.2 Initial Load Protection

El `AuthProvider` implementa un patrón de **initial load protection** que previene el flash de contenido no autenticado:

```typescript
const [isInitialLoad, setIsInitialLoad] = useState(true);

return (
    <AuthContext.Provider value={value}>
      {isInitialLoad ? (
        <div className="flex h-screen items-center justify-center bg-[#121416]">
          <LoadingSpinner />
        </div>
      ) : children}
    </AuthContext.Provider>
);
```

Mientras `isInitialLoad` sea `true`, el árbol de rutas completo es reemplazado por un spinner sobre fondo oscuro (`#121416`). Esto previene el antipatrón donde el usuario ve brevemente la página de dashboard antes de ser redirigido a login, o peor, donde el `RoleGuard` redirige a `/dashboard` porque `currentUser` es `null` durante el fetch de restauración de sesión.

---

## 2.8 Code Splitting: 50+ Lazy Chunks

### 2.8.1 Estrategia de Carga Diferida

Cada una de las 50+ páginas del SPA se importa con `React.lazy()`:

```typescript
const HomePage = lazy(() => import('./pages/HomePage'));
const DashboardPage = lazy(() => import('./pages/DashboardPage'));
const SmartMatchingPage = lazy(() => import('./pages/SmartMatchingPage'));
const CarbonDashboardPage = lazy(() => import('./pages/CarbonDashboardPage'));
const LiveCommandCenter = lazy(() => import('./pages/LiveCommandCenter'));
// ... 45+ más
```

Esto produce **50+ chunks JavaScript separados** en el build de producción. Un usuario con rol `Driver` que solo accede a `/portal/driver`, `/driver-dashboard` y `/live-radar` descargará aproximadamente 3 chunks de página (~50–150KB cada uno) en lugar del bundle monolítico completo (~2–5MB estimado). La reducción de payload inicial es del orden de 85–95%.

### 2.8.2 Suspense Boundary

El `<Suspense fallback={<LoadingSpinner />}>` envuelve todo el tree de `<Routes>`, proporcionando un spinner de carga mientras cualquier chunk lazy se descarga. Esto es más simple que tener boundaries individuales por ruta, y es una decisión válida porque:

1. Los chunks individuales son pequeños (<200KB compressed) gracias al tree shaking agresivo de Vite.
2. Después de la primera carga, los chunks quedan en el cache del navegador.
3. Un spinner global es cognitivamente más simple para el usuario que micro-spinners por componente.

---

## 2.9 Testing: Vitest + Playwright + Axe

El frontend tiene tres capas de testing:

| Capa | Herramienta | Scope |
|------|------------|-------|
| Unit/Component | Vitest 4.0.18 + Testing Library | Lógica de componentes, hooks, utils |
| E2E | Playwright 1.57.0 | Flujos completos: login → navegación → acciones |
| Accesibilidad | @axe-core/react 4.8.0 | WCAG compliance en tiempo de desarrollo |

Los scripts de `package.json` verifican esta estrategia:

```json
"test": "vitest",
"test:e2e": "playwright test",
"test:e2e:headed": "playwright test --headed",
"test:coverage": "vitest --coverage"
```

La integración de `@axe-core/react` en `devDependencies` demuestra un compromiso con la accesibilidad que va más allá del cumplimiento normativo: axe-core audita automáticamente el DOM en desarrollo y reporta violaciones WCAG como warnings en la consola, permitiendo a los desarrolladores corregir problemas de accesibilidad antes de que lleguen a producción.

---

## 2.10 Redirects Legacy y Migración de Rutas

El `App.tsx` incluye 4 redirects de rutas legacy:

```typescript
<Route path="load-orchestration" element={<Navigate to="/loads" replace />} />
<Route path="visibility-security" element={<Navigate to="/shipments" replace />} />
<Route path="sustainability" element={<Navigate to="/analytics" replace />} />
<Route path="collaboration" element={<Navigate to="/settings" replace />} />
```

Estos redirects documentan la evolución del modelo de información: las rutas originales usaban nombres funcionales internos (`load-orchestration`, `visibility-security`), que fueron reemplazados por nombres orientados al dominio de negocio (`/loads`, `/shipments`). Los redirects aseguran que bookmarks existentes en navegadores de usuarios operacionales sigan funcionando sin requiring retraining.

---

*Fin del Capítulo 2. El Capítulo 3 abordará el Backend Bicéfalo y la arquitectura de doble runtime Node.js + Python.*
