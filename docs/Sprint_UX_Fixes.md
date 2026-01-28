# Sprint Plan: Resolución de UX y Lógica

**Objetivo:** Resolver brechas de experiencia de usuario y lógica reportadas en el flujo de envío, seguimiento y dashboard de oportunidades.

## [BOO-9] Fix Data Loading in Requests & Opportunities

### Diagnosis

- The `useOrders` hook uses relative URLs (e.g., `/api/fms/orders`).
- `vite.config.ts` has no proxy configured.
- Result: Requests go to Frontend Port (3000) instead of Backend Port (3001/CloudRun), returning HTML (404/200) which fails JSON parsing.

### Solution

1. **Update `useOrders.ts`**:
   - Import `API_BASE_URL` from `constants.ts` (or `import.meta.env`).
   - Prepend `API_BASE_URL` to all `fetch` calls.
   - **Unwrap Response**: Backend returns `{ success: true, data: ... }`. Update `queryFn` to return `json.data`.
1. **Update `useOrders.ts`**:
    - Import `API_BASE_URL` from `constants.ts` (or `import.meta.env`).
    - Prepend `API_BASE_URL` to all `fetch` calls.
    - **Unwrap Response**: Backend returns `{ success: true, data: ... }`. Update `queryFn` to return `json.data`.

### Verification

- Check "Mis Requerimientos" page. Should load empty state or list (no error).
- Check "Oportunidades" page. Should load empty state or list.

## [BOO-7] Maps Autocomplete & Route Visualization

### Goals

- Replace text inputs with **Google Places Autocomplete**.
- Visualize route on map using **Directions API**.
- Calculate and display **Distance** and **Estimated Duration**.

### Implementation Steps

1. **Install/Verify Dependencies**: Ensure `@vis.gl/react-google-maps` is available.
2. **Create `PlaceAutocomplete` Component**:
    - Build a reusable component using `useMapsLibrary('places')`.
    - Props: `onPlaceSelect` (returns `{ lat, lng, address }`).
3. **Update `CreateShipmentRequestPage.tsx`**:
    - Replace Origin/Destination inputs with `PlaceAutocomplete`.
    - Add state for `originLocation` and `destinationLocation`.
    - Implement `useEffect` to trigger **DirectionsService** when both points are set.
    - render `DirectionsRenderer` inside the Map.
    - Display calculated distance/time key metrics.

### Technical Details

- **Libraries**: `@vis.gl/react-google-maps`.
- **API**: `Embed API` (via component) and `Places/Directions` via JS SDK.
- **State**: Calculate route *client-side* for immediate feedback.

## 1. Nuevo Requerimiento (Flow Stage 1 & 4)

**Archivo:** `frontend/pages/CreateShipmentRequestPage.tsx`

### Requerimientos

1. **Autocomplete de Direcciones:**
    - Reemplazar inputs de texto simple por `react-google-autocomplete` o integración manual con Places API.
    - Extraer `lat`, `lng` y `formatted_address` para el backend.

2. **Visualización de Ruta:**
    - Reemplazar el placeholder "Mapa..." con un componente de Mapa real.
    - Utilizar `DirectionsService` y `DirectionsRenderer` de `@vis.gl/react-google-maps` para trazar la ruta entre Origen y Destino.
    - Calcular y mostrar distancia y tiempo estimado automáticamente.

## [BOO-8] Request Publication Success Flow

### Goals

- Improve user feedback after successful request creation.
- Avoid abrupt redirection.
- Provide options to "View Requests" or "Create Another".

### Implementation Steps

1. **Modify `CreateShipmentRequestPage.tsx`**:
    - Add `createdOrderId` state `(string | null)`.
    - Update `handleSubmit`:
        - On success, set `createdOrderId` from response.
        - Advance to **Step 5** (New "Success" Step).
    - Implement `renderStep5()`:
        - Large Success Icon (Green).
        - Confirmation Message with Order ID.
        - Buttons:
            - **Primary**: "Ir a Mis Requerimientos" (navigates to `/my-requests`).
            - **Secondary**: "Crear Otro Requerimiento" (resets form).
    - Update Step Indicator (Progress Bar) to handle 5 steps (or hide on success).

### Technical Details

- **State**: New `step` 5.
- **UI**: Uses existing `CheckCircleIcon` and button styles.

## [BOO-10] Refactor Tracking: Fleet Context & Logic

### Goals

- Rename "Alertas Predictivas" to "Monitor de Riesgo IA".
- Enhance Shipment List to focus on Fleet/Vehicle context (Driver, Route).
- Improve UI for "Contexto de Flota".

### Implementation Steps

1. **Update Mock Data (`VisibilitySecurityPage.tsx`)**:
    - Add `driverName`, `origin`, `destination` to `initialMockShipments`.
2. **Refactor UI**:
    - Rename section header to "**Monitor de Riesgo IA**".
    - Update Shipment List Item:
        - Show **Vehicle ID** as primary identifier? Or keep Shipment ID but emphasize Vehicle.
        - Show **Driver Name**.
        - Show **Route** (Origin -> Destination).
    - Update "Detalles" view to include these new fields.

### Technical Details

- **File**: `frontend/pages/VisibilitySecurityPage.tsx`.
- **New Types**: Extend `Shipment` type locally if needed (or assume it's flexible).

**Archivo:** `frontend/pages/MyRequestsPage.tsx`

### Diagnóstico

- Pantalla de error visible. Indica fallo en endpoint `/api/orders` o `/api/shipments`.

### Solución

- Verificar endpoint en `apiService.real.ts`.
- Asegurar que el backend devuelva un array vacío `[]` en lugar de error 404 si no hay datos.
- Implementar manejo de errores resiliente (fallback a lista vacía con alerta toast).

## 3. Seguimiento (Refactor UX)

**Archivo:** `frontend/pages/VisibilitySecurityPage.tsx`

### Requerimientos

1. **Contexto de Flota:**
   - Cambiar la lista lateral de "Envíos Activos" a una vista centrada en "Vehículos / Flota".
   - Mostrar estado del vehículo (En tránsito, Detenido, Riesgo).

2. **Alertas Predictivas Contextuales:**
   - Mover la sección "Alertas Predictivas" (actualmente al fondo) al panel de detalle del vehículo seleccionado.
   - Asociar el análisis de riesgo al ID del vehículo/envío seleccionado automáticamente.
   - Permitir guardar el análisis como un "Evento de Riesgo" en el historial.

3. **Naming:**
   - Renombrar módulo a "Inteligencia de Ruta" o "Monitor de Flota".

## 4. Oportunidades (Bugfix)

**Archivo:** `frontend/pages/AvailableRequestsPage.tsx`

### Diagnóstico

- Pantalla de error similar a "Mis Requerimientos".

### Solución

- Homologar corrección de endpoint de "Mis Requerimientos".
- Verificar permisos de usuario (Carrier vs Shipper) en el backend para este endpoint.

---

## Plan de Ejecución

1. **Setup & Fixes (Endpoints):** Prioridad Alta. Resolver errores 500/404 en listados.
2. **Maps Integration:** Prioridad Media-Alta. Implementar Autocomplete y Rutas.
3. **UX Refactor:** Prioridad Media. Cambios en Seguimiento y Flujo de Creación.
