---
description: Protocolo estándar para completar una tarea y asegurar persistencia en Git
---

# ✅ Protocolo: Completar Tarea

## Objetivo

Asegurar que cada tarea completada en el código/chat se refleje inmediatamente en Git y se despliegue.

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
4. Commit: `git commit -m "feat/fix: [descripción de la tarea/sprint]"`
5. Push: `git push origin main`
6. Si falla → ejecutar workflow `/post-sprint-push` para fallbacks
7. **Verificar** que SHA local == SHA remoto antes de continuar

### 3. Notificar Usuario

1. Confirmar que el código está pusheado y el build iniciado.
