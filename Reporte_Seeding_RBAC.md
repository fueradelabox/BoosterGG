# Reporte Seeding RBAC — Fase 4.1: Data Parity

**Fecha:** 2026-03-19  
**Autor:** Agente Antigravity (seed_synchronizer)  
**Archivo modificado:** `backend/prisma/seed.ts`

---

## 1. Cuentas RBAC Inyectadas

| Email | Username | Rol (Enum) | Contraseña | Hash |
|---|---|---|---|---|
| `admin@booster.cl` | `admin` | `Admin` | `booster2026` | bcrypt (12 rounds) |
| `driver@booster.cl` | `driver` | `Driver` | `booster2026` | bcrypt (12 rounds) |
| `shipper@booster.cl` | `shipper` | `Shipper` | `booster2026` | bcrypt (12 rounds) |
| `fleet@booster.cl` | `fleet` | `Carrier` | `booster2026` | bcrypt (12 rounds) |

## 2. Fragmento de Código — Upsert con bcrypt

```typescript
// Contraseña universal — bcrypt hash (12 rounds)
const password = await hashPassword('booster2026');

// Ejemplo: Admin
const adminUser = await prisma.user.upsert({
    where: { email: 'admin@booster.cl' },
    update: { passwordHash: password, role: 'Admin', name: 'Admin Booster' },
    create: {
        username: 'admin',
        email: 'admin@booster.cl',
        passwordHash: password,  // ← bcrypt hash, NUNCA texto plano
        name: 'Admin Booster',
        role: 'Admin',
        companyName: 'Booster Chile SpA',
        // ... campos adicionales
    },
});
```

> La función `hashPassword()` importa `bcrypt` con `SALT_ROUNDS = 12` desde `src/utils/password.ts`.

## 3. Logs de Ejecución en Docker E2E

### Primera ejecución (seed limpio):

```
🌱 Booster 2.0 — Seed RBAC Unificado (Fase 4.1)
   Empresa: TransAustral Logística SpA

🧹 Limpiando base de datos (Entidades transaccionales)...
✅ Base de datos limpiada. Iniciando inyección de datos...

✅ 4 Cuentas RBAC creadas: admin@booster.cl, driver@booster.cl, shipper@booster.cl, fleet@booster.cl
✅ 6 vehículos creados
✅ 8 ofertas de carga creadas
✅ 5 envíos creados
✅ 5 lecturas de sensores IoT
✅ 6 alertas creadas
✅ 4 notificaciones creadas
✅ 3 matches de empty legs
✅ 2 registros de carbono
✅ 2 certificados ESG
✅ 2 rutas optimizadas con waypoints
✅ 4 registros de historial de rutas (ML training data)
✅ 4 predicciones ML (Demand, Fleet, ETA)
✅ 1 solicitud de servicio + 1 oferta
✅ 2 órdenes + 1 cotización
✅ 1 contrato + 4 cláusulas + análisis IA
✅ 3 documentos DocuBooster
✅ 2 integraciones configuradas
✅ Trust: 3 verificaciones, 2 ratings, 3 badges
✅ 5 eventos blockchain (tamper-evident chain)

==================================================
🎉 SEED COMPLETADO — Fase 4.1 Data Parity
==================================================
```

### Segunda ejecución (test de idempotencia): ✅ Sin errores

```
🎉 SEED COMPLETADO — Fase 4.1 Data Parity
   (Segunda ejecución — cero duplicados, cero fallos de constraint)
```

## 4. Cambios respecto al seed anterior

| Aspecto | Antes | Después |
|---|---|---|
| **Usuarios** | `admin`, `transaustral`, `carrier_maria`, `carrier_luis` | `admin`, `driver`, `shipper`, `fleet` |
| **Emails** | `felipe@boosterchile.com`, etc. | `admin@booster.cl`, `driver@booster.cl`, `shipper@booster.cl`, `fleet@booster.cl` |
| **Contraseña** | `Booster2026!` | `booster2026` |
| **Roles** | Admin, Shipper, Carrier, Carrier | Admin, Driver, Shipper, Carrier |
| **Upsert key** | `username` | `email` (alineado con login de producción) |
| **Vehículos** | Split entre 2 carriers | Todos asignados a `fleet@booster.cl` |

## 5. Guardarraíles cumplidos

- ✅ **bcrypt hash** — `hashPassword('booster2026')` con 12 rounds
- ✅ **Upsert idempotente** — `where: { email: ... }` con `update` no vacío
- ✅ **Relaciones FK preservadas** — vehículos, cargas, envíos, contratos, ratings, badges
- ✅ **Cero errores TypeScript** — compilación exitosa en Docker
- ✅ **Cero errores de constraint** — segunda ejecución sin fallos
