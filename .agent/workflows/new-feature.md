---
description: Workflow completo para implementar una nueva feature end-to-end
---

# ✨ Nueva Feature

## Prerrequisitos

- [ ] Ticket/Issue con descripción clara
- [ ] Aprobación del diseño (si aplica)
- [ ] Rama main actualizada

## Pasos

// turbo

1. **Actualizar main**

   ```bash
   cd ~/Desktop/Booster-2.0
   git checkout main && git pull origin main
   ```

2. **Crear rama de feature**

   ```bash
   git checkout -b feature/[nombre-descriptivo]
   ```

   > Ejemplo: `feature/add-route-optimization`

3. **Planificar con @planning-architect**

   Invocar al Planning Architect para crear el plan:

   ```
   @planning-architect Necesito implementar [descripción de la feature].
   Crea un TODO.md con los pasos necesarios.
   ```

   Esperar archivo `TODO.md` o `PLAN.md`

4. **Diseño de base de datos** (si aplica)

   Con @database-admin:

   ```
   @database-admin Según el TODO.md, diseña el schema necesario.
   ```

   Ejecutar migración:

   ```bash
   cd backend
   npx prisma migrate dev --name [nombre-migracion]
   ```

5. **Implementar Backend**

   Con @backend-engineer:

   ```
   @backend-engineer Implementa los endpoints según el TODO.md
   ```

   Verificar:

   ```bash
   npm run test
   npm run build
   ```

6. **Implementar Frontend**

   Con @frontend-engineer:

   ```
   @frontend-engineer Implementa los componentes y hooks según el TODO.md
   ```

7. **Aplicar estilos**

   Con @ui-ux-designer:

   ```
   @ui-ux-designer Aplica estilos y mejora la UX de los componentes creados
   ```

8. **Escribir tests**

   Con @qa-engineer:

   ```
   @qa-engineer Crea tests E2E para el flujo de [feature]
   ```

   Ejecutar:

   ```bash
   cd frontend
   npx playwright test tests/e2e/[feature].spec.ts
   ```

9. **Auditoría de seguridad**

   Con @security-auditor:

   ```
   @security-auditor Revisa la implementación de [feature] buscando vulnerabilidades
   ```

10. **Documentar**

    Con @tech-writer:

    ```
    @tech-writer Actualiza la documentación con la nueva feature
    ```

// turbo
11. **Commit y Push**
    ```bash
    git add .
    git commit -m "feat: [descripción de la feature]"
    git push origin HEAD
    ```

    > ⚠️ Si el push falla por memoria, ejecutar workflow `/post-sprint-push`.
    
    **Verificar** que el SHA local coincida con el remoto:
    ```bash
    git log --oneline -1 && git ls-remote origin HEAD | cut -c1-7
    ```

1. **Crear Pull Request**

    Abrir PR en GitHub con:
    - Descripción de los cambios
    - Screenshots (si hay cambios UI)
    - Checklist de testing
    - Link al Issue/Ticket

2. **Code Review**

    Con @fullstack-lead:

    ```
    @fullstack-lead Revisa el PR de [feature] para integración
    ```

3. **Merge y Deploy**

    Una vez aprobado:

    ```bash
    git checkout main
    git pull origin main
    git merge feature/[nombre]
    git push origin main
    ```

    Seguir workflow `/deploy-production`

## Template de Commit Messages

```
feat: add route optimization endpoint
fix: correct distance calculation
docs: update API documentation
test: add E2E tests for optimization
refactor: simplify route algorithm
style: improve optimization form UX
```

## Checklist Final

- [ ] Tests pasando (unit + E2E)
- [ ] Sin vulnerabilidades de seguridad
- [ ] Documentación actualizada
- [ ] PR revisado y aprobado
- [ ] Merge a main exitoso
- [ ] Deploy a producción verificado
