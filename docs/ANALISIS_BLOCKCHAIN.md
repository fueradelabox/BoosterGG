# Análisis: Uso de Blockchain en Booster 2.0

**Fecha:** 24 de Enero, 2026
**Contexto:** Revisión de la implementación actual (simulada) vs. viabilidad de implementación real.

## 1. Contexto Actual

La documentación de Booster 2.0 define el uso de Blockchain para:
> "Registro inmutable de eventos críticos del viaje para garantizar la integridad y auditoría de la información."

Actualmente, esta funcionalidad está **simulada** (`apiService.ts`) mediante un array en memoria (`blockchainLog`), lo cual es adecuado para prototipos (TRL 4-6) pero insuficiente para un entorno productivo (TRL 7+).

## 2. Análisis de Viabilidad

### ¿Es realmente necesaria una Blockchain?

Para determinar si se justifica el costo y complejidad de una Blockchain real, evaluamos los siguientes criterios:

| Criterio | Blockchain es útil si... | Situación Booster 2.0 |
|----------|--------------------------|-----------------------|
| **Confianza** | No existe una entidad central en la que todos confíen. | **Centralizado:** Booster actúa como la torre de control y entidad de confianza. |
| **Escritura** | Múltiples entidades ajenas deben escribir en el ledger. | **Mixto:** Shippers y Carriers generan eventos, pero autenticados por Booster. |
| **Inmutabilidad** | Se requiere prueba criptográfica de que nadie (ni el admin) alteró datos. | **Alta Importancia:** Crítico par la certificación de Huella de Carbono y disputas de seguros. |
| **Desintermediación**| Se busca eliminar al intermediario. | **No:** Booster *es* el intermediario de valor. |

### Ventajas vs. Desventajas en Logística

#### ✅ Ventajas

1. **Auditoría Forense:** Imposibilidad matemática de reescribir la historia de un envío (accidentes, cadenas de frío, tiempos).
2. **Valor Comercial (Certificación Verde):** Los "Créditos de Carbono" o certificados de reducción de emisiones tienen más valor de mercado si son on-chain (traceables y únicos).
3. **Transparencia Radical:** Aumenta la confianza de clientes enterprise.

#### ❌ Desafíos

1. **Costo Operativo:** Gas fees en redes públicas o costo de servidores en redes privadas (Hyperledger/Fabric).
2. **Latencia:** Confirmación de bloques vs. tiempo real necesario en logística.
3. **Complejidad de UX:** Gestión de wallets o claves privadas por parte de camioneros/operarios.
4. **Privacidad:** Datos sensibles de carga no pueden estar en una chain pública.

## 3. Alternativas Tecnológicas

### Opción A: Base de Datos con Tabla de Auditoría (Estado Actual Refinado)

* **Descripción:** Tabla SQL `AuditLog` donde solo se permite `INSERT`.
* **Pros:** Rápido, barato, fácil de consultar.
* **Contras:** El administrador de la BD puede alterar los registros (update/delete) si tiene acceso root. No garantiza inmutabilidad real frente a corrupción interna.

### Opción B: Ledger Database (Recomendada Fase 1)

* **Tecnologías:** Amazon QLDB (Quantum Ledger DB) o Google Cloud SQL con extensiones inmutables.
* **Descripción:** Bases de datos centralizadas pero con propiedades criptográficas de inmutabilidad y verificabilidad.
* **Ventajas:** Simplicidad de uso (como una BD estándar) pero con garantías matemáticas de "Append-only".

### Opción C: Blockchain Privada / Consorcio

* **Tecnologías:** Hyperledger Fabric, Quorum.
* **Descripción:** Red cerrada donde solo actores autorizados participan.
* **Ventajas:** Privacidad y control.
* **Contras:** Alto costo de mantenimiento de infraestructura.

### Opción D: Blockchain Híbrida / L2 (Recomendada Fase 2 - Certificación)

* **Descripción:** Registrar operaciones en BD central y publicar solo el "Hash" (resumen criptográfico) diario o por viaje en una Blockchain pública (Polygon, Ethereum) para anclaje de seguridad.
* **Ventajas:** Costo mínimo, velocidad máxima, pero con garantía pública de inmutabilidad.

## 4. Recomendación para Booster 2.0

Dado que Booster busca escalar a TRL 9, la recomendación es un enfoque híbrido incremental:

1. **Corto Plazo (MVP Productivo): Implementar "Tamper-Evident Logging"**
    * No usar Blockchain completa todavía.
    * Implementar una tabla de eventos con encadenamiento de Hashes (cada evento contiene el hash del anterior).
    * Esto cumple el requisito de "integridad" sin la complejidad de infraestructura Distributed Ledger Technology (DLT).

2. **Mediano Plazo (Certificación): Hashing en L2 (Polygon)**
    * Para los **Certificados de Carbono** (que son activos de valor), generar un registro on-chain.
    * Esto permite que los clientes verifiquen sus certificados de forma independiente sin depender de la base de datos de Booster.

## 5. Hoja de Ruta Sugerida (Código)

1. Migrar el `blockchainLog` en memoria a una entidad `BlockchainEvent` en **Prisma/PostgreSQL**.
2. Agregar columna `previousHash` y `currentHash` al modelo `BlockchainEvent`.
3. Implementar lógica en backend para calcular `SHA-256(timestamp + data + previousHash)` al insertar.
4. Exponer API para que auditores externos verifiquen la cadena de hashes.

Esta solución ofrece el 90% de los beneficios de seguridad de Blockchain con el 1% del costo y complejidad.
