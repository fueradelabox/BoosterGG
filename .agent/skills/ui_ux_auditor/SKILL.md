---
name: ui_ux_auditor
description: "Analiza componentes React, barras de navegación (Sidebars), layouts y botones para detectar falta de filtrado RBAC, dead-clicks y llamadas API rotas o mockeadas."
---

# UI/UX Auditor Skill

## Propósito
Auditoría estática READ-ONLY del frontend React para detectar:
- **UI Bleeding**: Menús/rutas visibles para roles que no deberían acceder
- **Mock Debt**: Datos falsos, botones sin handler, APIs no implementadas
- **Dead Clicks**: Elementos clicables sin funcionalidad real

## Reglas de Auditoría (READ-ONLY STRICT)

### 1. Analizar Navegación Global
Inspeccionar `Sidebar.tsx`, `constants.ts` (NAV_ITEMS) y el enrutador (`App.tsx`).
- Verificar si `navItems` se filtran condicionalmente usando `currentUser.role`
- Si el menú muestra todos los enlaces a todos los usuarios → **FALLO CRÍTICO (UI Bleeding)**
- Cruzar `allowedRoles` en NAV_ITEMS con roles reales: Admin, Driver, Shipper, Carrier

### 2. Analizar los 4 Portales
Revisar `AdminPortal.tsx`, `DriverPortal.tsx`, `ShipperPortal.tsx`, `FleetCommandPortal.tsx`.
- Inventario de tarjetas y botones
- Identificar handlers vacíos (`onClick={() => {}}`), `console.log`, enlaces a `#`
- Identificar llamadas a APIs no implementadas o datos mockeados

### 3. Analizar Páginas Compartidas
Revisar `DashboardPage.tsx` y páginas de features.
- Identificar tarjetas/acciones NO protegidas por renderizado condicional
- Verificar que métricas y acciones correspondan al rol del usuario

### 4. Prohibido Modificar Código
Solo lectura. Documentar hallazgos para el Plan de Remediación.

## Artefactos de Salida
- `Plan_Saneamiento_UX_UI.md` — Plan maestro por rol
- `Resumen.md` — State tracker actualizado
