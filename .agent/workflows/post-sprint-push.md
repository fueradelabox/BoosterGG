---
description: Push seguro a git después de un sprint, con fallbacks para entornos con poca RAM
---

# 🚀 Post-Sprint Push

## Objetivo

Asegurar que **todos los cambios de un sprint se suben a GitHub** después de la implementación, con fallbacks para equipos con recursos limitados.

> **REGLA:** Este workflow DEBE ejecutarse al finalizar CUALQUIER sprint de implementación, ANTES de marcar tareas como completadas.

## Pre-condiciones

- Todos los archivos del sprint están guardados localmente
- El agente tiene acceso al terminal

## Pasos

### 1. Verificar cambios pendientes

// turbo
```bash
cd /Users/fvicencio/Desktop/Booster-2.0
git status --short
```

Si no hay cambios, el sprint ya fue pusheado. Confirmar y terminar.

### 2. Stage y Commit

// turbo
```bash
git add -A
git status
```

Revisar que TODOS los archivos del sprint estén incluidos. Verificar contra la lista de archivos del `implementation_plan.md`.

// turbo
```bash
git commit -m "feat: [nombre del sprint] - [descripción breve]"
```

### 3. Push (Intento 1 - Normal)

```bash
git push origin main
```

Si funciona → ir a **Paso 6**.

### 4. Push (Intento 2 - Baja Memoria)

Si el push falla por memoria/timeout:

```bash
git -c core.compression=0 -c pack.depth=1 -c pack.window=0 -c pack.windowMemory=10m push --no-thin origin main
```

Si funciona → ir a **Paso 6**.

### 5. Push (Intento 3 - GitHub API)

Si ambos intentos fallaron, usar el script Python:

```bash
python3 /Users/fvicencio/Desktop/Booster-2.0/.agent/scripts/push-via-api.py [archivos...]
```

O pedir al usuario que ejecute `git push origin main` desde el **MacBook Pro** después de sincronizar los archivos.

### 6. Verificar Push

// turbo
```bash
git log --oneline -1
git ls-remote origin main | cut -c1-7
```

Ambos SHA deben coincidir. Si no coinciden, el push NO fue exitoso.

### 7. Confirmar Build

Verificar en Cloud Build que se haya iniciado un build:
- URL: https://console.cloud.google.com/cloud-build/builds?project=big-cabinet-482101-s3
- Confirmar que el commit SHA coincide

## Checklist Final

- [ ] `git status --short` muestra limpio
- [ ] SHA local == SHA remoto
- [ ] Build iniciado en Cloud Build
