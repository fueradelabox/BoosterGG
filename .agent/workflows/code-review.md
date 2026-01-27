---
description: Code review completo de un Pull Request
---

# 👀 Code Review

## Prerrequisitos

- [ ] PR creado en GitHub
- [ ] Tests pasando en CI
- [ ] Descripción clara del PR

## Pasos

1. **Obtener el PR localmente**

   ```bash
   cd ~/Desktop/Booster-2.0
   git fetch origin pull/[PR_NUMBER]/head:pr-[PR_NUMBER]
   git checkout pr-[PR_NUMBER]
   ```

2. **Revisar cambios**

   ```bash
   # Ver archivos modificados
   git diff main...HEAD --stat
   
   # Ver diferencias
   git diff main...HEAD
   ```

3. **Ejecutar la aplicación**

   ```bash
   # Iniciar servicios
   docker-compose up -d db
   cd backend && npm run dev &
   cd ../frontend && npm run dev
   ```

   Probar la funcionalidad manualmente.

4. **Ejecutar tests**

   ```bash
   cd backend && npm run test
   cd ../frontend && npm run test
   ```

## Checklist de Revisión

### 📋 General

- [ ] ¿El código hace lo que dice el PR?
- [ ] ¿Es la solución más simple posible?
- [ ] ¿Hay código duplicado que podría extraerse?
- [ ] ¿Los nombres de variables/funciones son claros?

### 🔒 Seguridad

- [ ] ¿Inputs validados correctamente?
- [ ] ¿Sin secretos hardcodeados?
- [ ] ¿Autorización verificada en endpoints?
- [ ] ¿Sin vulnerabilidades obvias?

### ⚡ Performance

- [ ] ¿Sin queries N+1?
- [ ] ¿Índices de BD necesarios?
- [ ] ¿Componentes React optimizados (memo, useMemo)?

### 🧪 Tests

- [ ] ¿Tests para casos positivos?
- [ ] ¿Tests para casos de error?
- [ ] ¿Coverage adecuado?

### 📝 Documentación

- [ ] ¿Código autoexplicativo?
- [ ] ¿Comentarios donde son necesarios?
- [ ] ¿README/docs actualizados?

### 🎨 Frontend (si aplica)

- [ ] ¿Responsive design?
- [ ] ¿Accesibilidad (ARIA, keyboard nav)?
- [ ] ¿Estados de loading/error?
- [ ] ¿UX intuitiva?

### 🔧 Backend (si aplica)

- [ ] ¿API RESTful correcta?
- [ ] ¿Error handling apropiado?
- [ ] ¿Logs útiles?
- [ ] ¿Swagger/OpenAPI actualizado?

## Comentarios de Feedback

### Aprobar con Sugerencias

```markdown
✅ LGTM (Looks Good To Me)

Pequeñas sugerencias opcionales:
- [ ] Considerar extraer [X] a un hook
- [ ] Podrías usar [Y] para simplificar
```

### Solicitar Cambios

```markdown
🔄 Cambios Solicitados

Antes de aprobar:
1. **[BLOQUEANTE]** El endpoint no valida [X]
2. **[BLOQUEANTE]** Falta test para [Y]
3. **[Sugerencia]** Considerar renombrar [Z]
```

### Aprobar

```markdown
✅ Aprobado

- Código limpio y bien estructurado
- Tests cubren los casos principales
- Documentación clara

Buen trabajo! 🎉
```

## Merge

Una vez aprobado:

```bash
git checkout main
git pull origin main
git merge pr-[PR_NUMBER]
git push origin main
```

O usar el botón "Merge" en GitHub.

## Limpiar rama local

```bash
git checkout main
git branch -D pr-[PR_NUMBER]
```

## Checklist Final

- [ ] Código revisado línea por línea
- [ ] Funcionalidad probada localmente
- [ ] Tests ejecutados y pasando
- [ ] Feedback proporcionado
- [ ] PR aprobado o cambios solicitados
