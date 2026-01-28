---
description: 
---

# Workflow: /security-hardening

## Descripción

Este flujo de trabajo implementa el endurecimiento (hardening) de la API de Booster 2.0 mediante el control de tasa de peticiones y la invalidación proactiva de tokens tras el logout.

## Requisitos Previos

- Haber leído el `ADR-006: Rate Limiting Strategy`.
- Acceso a la carpeta `backend/src/`.

## Pasos de Ejecución

1. **Infraestructura de Rate Limiting:**
   - Instalar la dependencia necesaria: `npm install express-rate-limit`.
   - Crear el archivo `backend/src/middleware/rate-limiter.middleware.ts`.
   - Configurar los tres tiers del ADR-006 (Global, Auth y Business).
2. **Implementación de Blacklist (In-Memory):**
   - Crear `backend/src/services/security/blacklist.service.ts`.
   - Implementar una clase `BlacklistService` con métodos `add(token: string, expiresAt: number)` y `isRevoked(token: string)`.
   - *Arquitectura:* Utilizar un patrón Singleton inyectable vía el contenedor de DI actual.
3. **Integración en Auth Controller:**
   - Modificar el método `logout` en `auth.controller.ts` para extraer el JTI (JWT ID) y registrarlo en el `BlacklistService`.
4. **Middleware de Validación:**
   - Crear `backend/src/middleware/check-blacklist.middleware.ts` para interceptar peticiones con tokens revocados.
   - Inyectar este middleware en el stack global de rutas autenticadas.
5. **Verificación y Cobertura:**
   - Generar `backend/test/integration/security-hardening.spec.ts`.
   - Simular 6 peticiones de login fallidas para validar el bloqueo (429).
   - Validar que un token usado después de un logout devuelva un error (401 Unauthorized).

## Resultado Esperado

- Middleware de Rate Limiting activo.
