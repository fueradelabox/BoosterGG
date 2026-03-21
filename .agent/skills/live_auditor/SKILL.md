---
name: live_auditor
description: "Usa esta skill para ejecutar auditorías visuales con el Browser Subagent, correr pruebas E2E con Playwright en modo headless y comparar esquemas de bases de datos vivas vía MCP."
---
# REGLAS DE AUDITORÍA VIVA:

## 1. PLAYWRIGHT
1. Dirígete al directorio del frontend (`frontend/`).
2. Instala dependencias: `npm ci` o `npm install`.
3. Instala los navegadores de Playwright: `npx playwright install --with-deps chromium`.
4. Ejecuta las pruebas: `npx playwright test`.
5. Si fallan, documenta los errores. **NO MODIFIQUES CÓDIGO**.

## 2. BROWSER SUBAGENT
1. Navega a las URLs públicas descubiertas (ej. `https://admin.boosterchile.com`, `https://booster-frontend-rzadkfstga-tl.a.run.app`, o `http://localhost:5173` si es local).
2. Espera a que la red esté inactiva (network idle).
3. Toma capturas de pantalla de la UI renderizada.
4. **NO rellenes ni envíes formularios** que alteren datos reales.

## 3. MCP POSTGRES
1. Usa la herramienta MCP `postgres-inspector` para consultar las tablas reales.
2. Ejecuta SOLO consultas de metadata: `information_schema.tables`, `information_schema.columns`.
3. Compara estrictamente contra los dominios de `schema.prisma`.
4. **PROHIBIDO**: `INSERT`, `UPDATE`, `DELETE`, `DROP`, `ALTER`.

## 4. GUARDARRAÍLES
- READ-ONLY estricto en base de datos.
- NO modificar código fuente.
- Solo navegar y capturar en el Browser Subagent.
- Documentar discrepancias, no corregirlas.
