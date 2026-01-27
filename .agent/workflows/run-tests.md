---
description: Ejecutar suite completa de tests (Unit, Integration, E2E)
---

# 🧪 Ejecutar Tests

## Prerrequisitos

- [ ] Node.js 20+ instalado
- [ ] Dependencias instaladas (`npm install`)
- [ ] Base de datos de test disponible
- [ ] Playwright browsers instalados

## Pasos

// turbo

1. **Navegar al proyecto**

   ```bash
   cd ~/Desktop/Booster-2.0
   ```

// turbo
2. **Verificar dependencias backend**

   ```bash
   cd backend && npm install
   ```

// turbo
3. **Verificar dependencias frontend**

   ```bash
   cd ../frontend && npm install
   ```

1. **Ejecutar tests unitarios del backend**

   ```bash
   cd ../backend
   npm run test
   ```

   > Verificar que todos pasen antes de continuar

2. **Ver coverage del backend**

   ```bash
   npm run test:coverage
   ```

   > Target: > 80% en archivos críticos

3. **Ejecutar tests unitarios del frontend**

   ```bash
   cd ../frontend
   npm run test
   ```

4. **Ejecutar tests E2E con Playwright**

   ```bash
   # Asegurar que la app esté corriendo
   # En otra terminal: npm run dev
   
   npx playwright test
   ```

   > Ver resultados en `playwright-report/`

5. **Ver reporte visual de E2E**

   ```bash
   npx playwright show-report
   ```

## Tests Específicos

### Solo tests de autenticación

```bash
cd backend
npm run test -- --grep "auth"
```

### Solo tests de un archivo

```bash
npm run test -- src/services/user.service.test.ts
```

### Solo E2E de login

```bash
cd frontend
npx playwright test tests/e2e/auth.spec.ts
```

### Tests en modo watch

```bash
npm run test:watch
```

## Troubleshooting

### Tests de BD fallan

```bash
# Resetear BD de test
cd backend
DATABASE_URL="postgresql://localhost:5432/booster_test" npx prisma migrate reset --force
```

### Playwright browsers no instalados

```bash
npx playwright install
```

### Tests flaky

```bash
# Ejecutar test específico 3 veces
npx playwright test --repeat-each=3 tests/e2e/flaky.spec.ts
```

## Resultado Esperado

```
✓ Backend Unit Tests: XX passed
✓ Frontend Unit Tests: XX passed  
✓ E2E Tests: XX passed
✓ Coverage: > 80%
```
