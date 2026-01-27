---
description: Ejecutar migraciones de base de datos de forma segura
---

# 🗄️ Migración de Base de Datos

## Prerrequisitos

- [ ] Prisma CLI instalado
- [ ] Acceso a la base de datos
- [ ] Backup reciente (para producción)

## Pasos

// turbo

1. **Navegar al backend**

   ```bash
   cd ~/Desktop/Booster-2.0/backend
   ```

2. **Verificar estado actual de migraciones**

   ```bash
   npx prisma migrate status
   ```

   > Revisar si hay migraciones pendientes

3. **Editar schema.prisma** (si es necesario)

   ```bash
   code prisma/schema.prisma
   ```

   Ejemplo de cambio:

   ```prisma
   model NewTable {
     id        String   @id @default(cuid())
     name      String
     createdAt DateTime @default(now())
   }
   ```

4. **Crear migración en desarrollo**

   ```bash
   npx prisma migrate dev --name [nombre-descriptivo]
   ```

   > Ejemplo: `add-routes-table`, `add-user-preferences`

   Esto:
   - Crea archivo SQL en `prisma/migrations/`
   - Aplica la migración a la BD local
   - Regenera Prisma Client

5. **Verificar migración creada**

   ```bash
   ls -la prisma/migrations/
   cat prisma/migrations/[timestamp]_[nombre]/migration.sql
   ```

   > Revisar que el SQL sea correcto

6. **Regenerar tipos de TypeScript**

   ```bash
   npx prisma generate
   ```

7. **Verificar que la app compila**

   ```bash
   npm run build
   ```

8. **Ejecutar tests**

   ```bash
   npm run test
   ```

## Migración a Producción

> ⚠️ **CUIDADO**: Las migraciones en producción pueden causar downtime

### Opción A: Via Cloud Run (Recomendado)

Las migraciones se ejecutan automáticamente en el deploy si configuras:

```dockerfile
# En Dockerfile
CMD ["sh", "-c", "npx prisma migrate deploy && node dist/index.js"]
```

### Opción B: Manual

1. **Crear backup primero**

   ```bash
   pg_dump $DATABASE_URL > backup-$(date +%Y%m%d-%H%M%S).sql
   ```

2. **Ejecutar migración**

   ```bash
   DATABASE_URL="$PRODUCTION_DATABASE_URL" npx prisma migrate deploy
   ```

3. **Verificar**

   ```bash
   DATABASE_URL="$PRODUCTION_DATABASE_URL" npx prisma migrate status
   ```

## Rollback

Si algo sale mal:

### Ver migración aplicada

```bash
npx prisma migrate status
```

### Revertir manualmente (crear migración inversa)

```bash
# Crear migración de rollback
npx prisma migrate dev --name rollback-[nombre]
```

### Restaurar desde backup

```bash
psql $DATABASE_URL < backup-YYYYMMDD-HHMMSS.sql
```

## Troubleshooting

### "Migration failed"

```bash
# Ver el error detallado
npx prisma migrate dev --create-only
cat prisma/migrations/[last]/migration.sql
```

### "Database schema drift"

```bash
# Resetear BD de desarrollo (⚠️ BORRA DATOS)
npx prisma migrate reset
```

### "Prisma Client outdated"

```bash
npx prisma generate
```

## Checklist

- [ ] Schema.prisma modificado correctamente
- [ ] Migración creada y revisada
- [ ] Tests pasando
- [ ] Build exitoso
- [ ] Backup de producción (si aplica)
- [ ] Migración aplicada en producción
- [ ] Verificación post-migración
