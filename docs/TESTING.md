# 🧪 Guía de Testing - Booster 2.0

## Resumen de Cobertura

| Tipo | Cantidad | Framework |
|------|----------|-----------|
| **Unit Tests Frontend** | 91 tests | Vitest + React Testing Library |
| **Unit Tests Backend** | 2 suites | Vitest |
| **Integration Tests Backend** | 3 suites (37 tests) | Vitest |
| **E2E Tests** | 3 suites | Playwright |

---

## Tests Unitarios

### Frontend

```bash
cd frontend

# Ejecutar todos los tests
npm run test

# Ejecutar en modo watch
npm run test:ui

# Ejecutar con cobertura
npm run test:coverage
```

**Archivos de test:**

- `tests/components/` - Tests de componentes React
- `tests/hooks/` - Tests de hooks personalizados  
- `tests/contexts/` - Tests de Context providers
- `tests/unit/services/` - Tests de servicios

### Backend

```bash
cd backend

# Ejecutar tests unitarios
npm run test
```

---

## Tests de Integración (Backend)

Requieren el servidor corriendo:

```bash
# Terminal 1: Iniciar servidor
cd backend && npm run dev

# Terminal 2: Ejecutar tests de integración
npm run test:integration
```

**Archivos:**

- `src/__tests__/integration/api.integration.test.ts` - API endpoints
- `src/__tests__/integration/security.test.ts` - Seguridad
- `src/__tests__/integration/maps.integration.test.ts` - Maps API

---

## Tests E2E (Playwright)

### Configuración

```bash
cd frontend

# Instalar browsers
npx playwright install
```

### Ejecución

```bash
# Ejecutar todos los E2E tests
npm run test:e2e

# Ejecutar con UI interactiva
npm run test:e2e:ui

# Ejecutar en modo visible
npm run test:e2e:headed

# Ver reporte HTML
npm run test:e2e:report
```

### Archivos E2E

| Archivo | Descripción |
|---------|-------------|
| `e2e/auth.spec.ts` | Flujo de autenticación |
| `e2e/navigation.spec.ts` | Navegación y accesibilidad |
| `e2e/api.spec.ts` | Tests de API endpoints |

---

## Pruebas de Carga (K6)

### Instalación

```bash
# macOS
brew install k6

# Linux
sudo apt-get install k6

# Windows
choco install k6
```

### Ejecución

```bash
cd backend

# Ejecutar prueba de carga básica
k6 run k6-load-test.js

# Ejecutar con configuración personalizada
k6 run --vus 50 --duration 60s k6-load-test.js

# Exportar resultados a JSON
k6 run --out json=results.json k6-load-test.js
```

### Métricas Objetivo

| Métrica | Threshold |
|---------|-----------|
| Response time (p95) | < 500ms |
| Response time (p99) | < 1000ms |
| Error rate | < 1% |

---

## CI/CD Pipeline

Los tests se ejecutan automáticamente en GitHub Actions:

1. **Frontend CI** - TypeScript check + Unit tests + Build
2. **Backend CI** - TypeScript check + Unit tests + Build
3. **Security Audit** - npm audit
4. **E2E Tests** - Playwright (después de frontend y backend)

Ver `.github/workflows/ci.yml` para configuración completa.

---

## Comandos Rápidos

```bash
# Frontend: todos los tests
cd frontend && npm run test -- --run

# Backend: build + tests
cd backend && npm run build && npm run test -- --run

# E2E: ejecutar con reporte
cd frontend && npm run test:e2e && npm run test:e2e:report
```
