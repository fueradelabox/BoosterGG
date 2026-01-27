# 📋 Sprint Plan - Booster 2.0 Quality Improvement

**Sprint:** Enero 2026 - Semana 4-5  
**Objetivo:** Mejorar cobertura de tests y calidad de código  
**Duración:** 2 semanas

---

## 🎯 Objetivos del Sprint

1. Aumentar cobertura de tests de ~5% a 40%+
2. Implementar tests E2E para flujos críticos
3. Mejorar documentación

---

## 📋 Backlog del Sprint

### 🧪 Tests Unitarios Backend (Prioridad Alta)

| Tarea | Servicio | Estimación |
|-------|----------|------------|
| TEST-001 | `auth.service.ts` - Login, registro, tokens | 4h |
| TEST-002 | `matching.service.ts` - Algoritmo de matching | 6h |
| TEST-003 | `carbon.service.ts` - Cálculos GLEC | 4h |
| TEST-004 | `routing.service.ts` - Optimización rutas | 6h |

**Total: 20 horas**

### 🎭 Tests E2E (Prioridad Alta)

| Tarea | Flujo | Estimación |
|-------|-------|------------|
| E2E-001 | Flujo completo de matching | 4h |
| E2E-002 | Cálculo de huella de carbono | 3h |
| E2E-003 | Generación de certificados ESG | 3h |
| E2E-004 | Dashboard de transportista | 2h |

**Total: 12 horas**

### 🔐 Seguridad (Prioridad Alta)

| Tarea | Descripción | Estimación |
|-------|-------------|------------|
| SEC-001 | Revisar refresh token rotation | 2h |
| SEC-002 | Agregar rate limiting dinámico | 3h |

**Total: 5 horas**

### 📝 Documentación (Prioridad Media)

| Tarea | Descripción | Estimación |
|-------|-------------|------------|
| DOC-001 | Actualizar README con badges | 1h |
| DOC-002 | Crear CHANGELOG.md | 2h |
| DOC-003 | Documentar ADR: Arquitectura | 3h |

**Total: 6 horas**

---

## 📊 Resumen

| Categoría | Horas | Prioridad |
|-----------|-------|-----------|
| Tests Unitarios | 20h | 🔴 Alta |
| Tests E2E | 12h | 🔴 Alta |
| Seguridad | 5h | 🔴 Alta |
| Documentación | 6h | 🟡 Media |
| **Total** | **43h** | |

---

## 🏃 Asignación por Skill

| Skill | Tareas |
|-------|--------|
| @qa-engineer | TEST-001, TEST-002, TEST-003, TEST-004, E2E-001 a E2E-004 |
| @security-auditor | SEC-001, SEC-002 |
| @tech-writer | DOC-001, DOC-002, DOC-003 |
| @fullstack-lead | Code review de todos los PRs |

---

## ✅ Criterios de Aceptación

- [ ] Coverage de tests > 40%
- [ ] Todos los E2E tests pasando
- [ ] 0 vulnerabilidades en npm audit
- [ ] README actualizado con badges
- [ ] CHANGELOG creado

---

## 📅 Timeline

| Semana | Focus |
|--------|-------|
| Semana 1 | Tests unitarios backend + Seguridad |
| Semana 2 | Tests E2E + Documentación |

---

*Plan generado por @planning-architect basado en auditoría del 2026-01-27*
