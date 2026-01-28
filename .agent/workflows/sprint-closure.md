---
description: Protocolo de cierre de Sprint para mantener la memoria del agente actualizada
---

# 🏁 Sprint Closure Protocol

## Objetivo

Garantizar que el "Cerebro" (`.agent`) se mantenga sincronizado con la realidad del proyecto al finalizar un ciclo de trabajo.

## Frecuencia

Ejecutar al finalizar cada Sprint (o cada 2 semanas).

## Pasos

### 1. Actualización de Contexto Activo

1. Abrir `.agent/active_context.md`.
2. **Archivar:** Mover los ítems completados de "Current State" a una sección de historial o borrarlos si no son relevantes.
3. **Registrar Cambios:** ¿Hubo cambios mayores en infraestructura? (ej. Nueva IP de Redis). Actualizar ahí.
4. **Verificar:** Leer `Current State` y preguntarse: *"¿Si un nuevo dev entra hoy, es esto el 100% de lo que necesita saber?"*

### 2. Gestión de Deuda Técnica

1. Revisar `active_context.md` sección "Outstanding Technical Debt".
2. ¿Se pagó alguna deuda? Marcar como `[x]`.
3. ¿Se generó nueva deuda? (ej. "Hicimos un hack en el login para salir a tiempo").
    * **Acción:** Agregarla explícitamente a la lista.

### 3. Sincronización de Conocimiento

1. ¿Se tomaron nuevas decisiones de arquitectura?
    * Si **SÍ**: Crear/Actualizar un ADR en `knowledge/adr/`.
    * Si **NO**: Continuar.
2. ¿Nuevos términos de negocio?
    * Actualizar `knowledge/business-glossary.md`.

### 4. Limpieza

1. Eliminar ramas `feat/*` o `hotfix/*` que ya fueron mergeadas a main.

    ```bash
    git fetch -p && git branch -vv | grep ': gone]' | awk '{print $1}' | xargs git branch -D
    ```

## Output Esperado

* Un commit con el mensaje: `chore(docs): update active context for Sprint X`
