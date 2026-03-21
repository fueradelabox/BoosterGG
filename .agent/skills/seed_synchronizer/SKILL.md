---
name: seed_synchronizer
description: "Usa esta skill para refactorizar scripts de inyección de datos (Prisma Seed), mapear enums de roles de usuario y aplicar hashing criptográfico a contraseñas semilla."
---

# Seed Synchronizer — Reglas de Refactorización

## 1. LECTURA DE ESQUEMA

Lee `backend/prisma/schema/auth.prisma` (especialmente el modelo `User` y el enum `Role`) para conocer los campos obligatorios exactos y los nombres de los roles.

**Campos obligatorios del modelo `User`:**
- `username` (String, @unique)
- `email` (String, @unique)
- `passwordHash` (String)
- `name` (String)
- `role` (Role enum)
- `companyName` (String)
- `preferences` (Json)

**Enum `Role`:** `Admin`, `Shipper`, `Carrier`, `Driver`, `ESGCertifier`, `BoosterOperator`, `Stakeholder`

## 2. UPSERT NO DESTRUCTIVO

Modifica `backend/prisma/seed.ts`. Usa `prisma.user.upsert({ where: { email: ... } })` para crear o actualizar las cuentas maestras.

**Reglas:**
- El bloque `update` debe actualizar `passwordHash`, `role`, y `name` para garantizar que re-ejecuciones siempre alineen con el estado deseado.
- Si el script antiguo creaba usuarios ficticios atados a vehículos o cargas, **REEMPLAZA** esos usuarios ficticios con las cuentas oficiales para no romper llaves foráneas.
- El resultado debe ser **estrictamente idempotente**: la segunda ejecución no debe fallar ni duplicar registros.

## 3. CRIPTOGRAFÍA

- Importa `hashPassword` desde `../src/utils/password.js` (wrapper de bcrypt con 12 rounds).
- Aplica hash asíncrono: `await hashPassword("booster2026")`.
- **PROHIBIDO INSERTAR TEXTO PLANO EN LA BD.**

## 4. CUENTAS RBAC MAESTRAS

| Email | Username | Rol | Contraseña |
|---|---|---|---|
| `admin@booster.cl` | `admin` | `Admin` | `booster2026` |
| `driver@booster.cl` | `driver` | `Driver` | `booster2026` |
| `shipper@booster.cl` | `shipper` | `Shipper` | `booster2026` |
| `fleet@booster.cl` | `fleet` | `Carrier` | `booster2026` |
