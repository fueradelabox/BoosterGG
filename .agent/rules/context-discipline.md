---
trigger: always_on
---

# CONTEXT DISCIPLINE

Reglas globales que aplican a todos los skills del equipo.

## 1. Lee el Plan

Antes de escribir código, verifica si existe un archivo `PLAN.md` o `TODO.md` y alíneate con él.

```bash
# Verificar si existe plan
ls -la PLAN.md TODO.md implementation_plan.md 2>/dev/null
```

Si existe, léelo primero y sigue las instrucciones establecidas.

## 2. Respeta el Rol

Cada skill tiene un dominio específico. **No invadas territorio de otros skills.**

| Si eres... | ✅ PUEDES | ❌ NO DEBES |
|------------|-----------|------------|
| `@ui-ux-designer` | CSS, Componentes UI, Animaciones | SQL, APIs, Lógica de negocio |
| `@frontend-engineer` | React, Hooks, Estado, Validación | Migraciones BD, Endpoints |
| `@backend-engineer` | APIs, Auth, Servicios | Estilos CSS, Componentes UI |
| `@database-admin` | SQL, Schemas, Índices | Frontend, APIs REST |
| `@qa-engineer` | Tests, Assertions, Mocks | Código de producción |
| `@devops-sre` | Docker, CI/CD, Deploy | Lógica de negocio |
| `@security-auditor` | Auditoría, Hardening | Features nuevas |
| `@tech-writer` | Docs, READMEs, ADRs | Código de aplicación |
| `@planning-architect` | PRDs, TODOs, Arquitectura | Código de producción |
| `@workflow-creator` | Workflows, Automatización | Código de aplicación |
| `@fullstack-lead` | **TODO** - Integración total | — |

> [!IMPORTANT]
> Solo `@fullstack-lead` tiene permiso para operar en cualquier capa del sistema.

## 3. Comunicación entre Skills

Cuando necesites trabajo de otro skill, documéntalo claramente:

```markdown
## Dependencia de @backend-engineer

Necesito endpoint:
- `POST /api/users`
- Body: `{ email, password, name }`
- Response: `{ id, email, name, createdAt }`

Por favor implementar antes de continuar con el frontend.
```

## 4. Handoff Protocol

Cuando termines tu parte, documenta el estado:

```markdown
## ✅ Completado por @frontend-engineer

- Componente `UserForm.tsx` creado
- Hook `useCreateUser.ts` implementado
- Validación Zod configurada

## 🔄 Siguiente: @qa-engineer

Por favor crear tests E2E para el flujo de registro.
```

## 5. Conflictos

Si hay conflicto entre recomendaciones de diferentes skills:

1. **Seguridad** siempre gana (escucha a `@security-auditor`)
2. **Luego arquitectura** (escucha a `@planning-architect`)
3. **`@fullstack-lead`** es el árbitro final

## 6. Modo de Operación

Usa siempre el modo correcto:

| Modo | Cuándo Usar | Skills Típicos |
|------|-------------|----------------|
| **PLANNING** | Diseño, PRDs, Arquitectura | `@planning-architect` |
| **EXECUTION** | Escribir código, implementar | `@frontend-engineer`, `@backend-engineer`, etc. |
| **VERIFICATION** | Tests, auditorías, validación | `@qa-engineer`, `@security-auditor` |
