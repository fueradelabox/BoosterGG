---
name: ux_ui_executor_phase1
description: "Refactoriza App.tsx para aplicar RoleGuards masivos, modifica constantes de navegación para arreglar UI Bleeding, y añade Quick Actions faltantes en Dashboards."
---

# UX/UI Executor Phase 1

## Propósito
Ejecutar las Prioridades 1-2 del Plan de Saneamiento UX/UI:
- TAREA 1: Blindaje de rutas con `RoleGuard` en `App.tsx`
- TAREA 2: Actualización de `NAV_ITEMS` en `constants.ts`
- TAREA 3: Rescate del rol Driver en `DashboardPage.tsx`

## Reglas de Ejecución

### 1. Blindaje de Rutas (App.tsx)
- Envolver rutas desprotegidas en `<Route element={<RoleGuard allowedRoles={[...]} />}>`
- Respetar agrupaciones: Admin-Only, Admin+Shipper, Admin+Carrier, Admin+Driver
- **NO TOCAR**: `/login`, `/register`, `/`, `/dashboard` — deben seguir accesibles

### 2. NAV_ITEMS (constants.ts)
- Agregar `Driver` a `allowedRoles` de `Panel` y `Alertas`
- Inyectar 4 nuevos items para portales SaaS
- Usar iconos existentes del proyecto (phosphor-react)

### 3. Dashboard Driver (DashboardPage.tsx)
- Agregar caso `Driver` a `getRoleDescription()`
- Agregar Quick Actions para Driver: Portal y Alertas

## Validación
- `npx tsc --noEmit` debe pasar sin errores
- Verificar que imports de iconos existen

## Restricciones
- **NO TOCAR Mock Debt** — solo navegación y seguridad
- **NO MODIFICAR** lógica interna de páginas
- Verificar que JSX anida correctamente
