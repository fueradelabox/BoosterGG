---
description: Protocolo estándar para completar una tarea y sincronizar con Linear
---

# ✅ Protocolo: Completar Tarea

## Objetivo

Asegurar que cada tarea completada en el código/chat se refleje inmediatamente en Git y en "La Memoria del Proyecto" (Linear).

## Cuándo Usar

- Al terminar un ítem del `task.md`.
- Al finalizar un objetivo principal del Sprint.
- Antes de pedir "siguiente tarea".

## Pasos

### 1. Actualizar `task.md`

1. Marcar el ítem como completado `[x]`.

### 2. Git Commit & Push (OBLIGATORIO)

> **CRÍTICO:** No saltar este paso. Sin push, el código NO se despliega.

1. Verificar archivos modificados: `git status --short`
2. Confirmar que TODOS los archivos del sprint están incluidos (comparar con `implementation_plan.md`)
3. Stage todos los cambios: `git add -A`
4. Commit: `git commit -m "feat/fix: [descripción del sprint]"`
5. Push: `git push origin main`
6. Si falla → ejecutar workflow `/post-sprint-push` para fallbacks
7. **Verificar** que SHA local == SHA remoto antes de continuar

### 3. Sincronización Linear

1. **Buscar Ticket:**
   - Usar `mcp_linear-mcp-server_list_issues` con palabras clave.
   - Si no existe, preguntar si se debe crear.

2. **Actualizar Estado:**
   - Usar `mcp_linear-mcp-server_update_issue`.
   - Estado: `Done` (o equivalente).

3. **Comentar Resolución:**
   - Usar `mcp_linear-mcp-server_create_comment`.
   - **Formato Sugerido:**

     ```markdown
     ✅ Tarea completada via Agente

     **Resumen Técnico:**
     - Implementado X en `archivo.ts`
     - Refactorizado Y
     - Tests actualizados

     **Link:** [PR/Commit/Archivo]
     ```

### 4. Notificar Usuario

1. Confirmar que Linear ha sido actualizado con el Link al ticket.
