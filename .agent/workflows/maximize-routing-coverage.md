---
description: 
---

# Workflow: /maximize-routing-coverage

## Objetivo

Elevar la cobertura del archivo `backend/src/services/routing.service.ts` al 95% o superior.

## Pasos de Ejecución

1. **Auditoría de Ramas:** Identificar líneas exactas no cubiertas en `routing.service.ts` usando el reporte de Vitest/Jest.
2. **Mocking de Google Maps:** Configurar un mock exhaustivo que simule:
   - Rutas no encontradas (Zero results).
   - Errores de cuota (Over query limit).
   - Tiempos de respuesta lentos (Timeout).
3. **Generación de Casos Críticos:** Crear tests para:
   - Cálculos de distancia con coordenadas inválidas.
   - Optimización de múltiples paradas.
   - Manejo de errores de red.
4. **Ejecución y Ajuste:** Ejecutar `npm run test:coverage` iterativamente hasta alcanzar el 95%.

## Resultado Esperado

- Archivo `backend/test/unit/routing.service.spec.ts` completado.
- Reporte de cobertura confirmando >95% en dicho servicio.
