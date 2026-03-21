---
name: unified_router_auditor
description: "Usa esta skill para analizar repositorios React, mapear el árbol de rutas, identificar Route Guards RBAC y documentar el flujo de navegación post-login."
---

# Unified Router Auditor Skill

## Objetivo
Auditar estáticamente el código frontend de una aplicación React para generar un mapa completo de navegación que incluya rutas, guards de autenticación/autorización (RBAC), y el flujo post-login para cada rol del sistema.

## Reglas de Auditoría Frontend

1. **Dirígete al directorio `frontend`** del workspace.
2. **Busca los archivos clave de enrutamiento y autenticación:**
   - `App.tsx` o `App.jsx` — definición del árbol de `<Routes>`
   - Carpetas `router/`, `routes/`, `guards/` — si existen
   - Componentes `ProtectedRoute`, `PrivateRoute`, `AuthGuard`
   - `AuthContext.tsx` o `AuthProvider.tsx` — lógica de autenticación
   - `LoginPage.tsx` — lógica de redirección post-login

3. **Identifica el sistema de roles RBAC:**
   - Mapa de roles definidos (ej. Admin, Driver, Shipper, Carrier)
   - Cómo el JWT/token decodifica el rol del usuario
   - Qué componentes o sub-rutas se renderizan por rol

4. **Documenta para cada rol:**
   - Ruta post-login (portal dedicado)
   - Vistas y funcionalidades disponibles
   - Acciones rápidas en el dashboard
   - APIs que consume el portal

5. **Genera un diagrama Mermaid** (`graph TD`) del flujo post-login.

## Restricciones

> [!CAUTION]
> **Misión READ-ONLY.** Está estrictamente prohibido modificar cualquier archivo del código fuente.

## Artefacto de Salida

Genera `Mapa_Navegacion_Unificado.md` en la raíz del workspace con:
- Tabla de todas las rutas definidas
- Mapa de redirección post-login por rol
- Descripción funcional de cada portal
- Diagrama Mermaid del flujo
- Hallazgos de seguridad (guards faltantes, rutas no protegidas, etc.)
