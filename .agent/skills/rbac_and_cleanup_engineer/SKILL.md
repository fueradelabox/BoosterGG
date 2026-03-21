---
name: rbac_and_cleanup_engineer
description: "Skill dual: elimina escombros técnicos de Prisma y programa Guards de enrutamiento basado en roles (RBAC) en React."
---
# TAREA 1: LIMPIEZA BACKEND
1. Ve a `backend/prisma/`.
2. Elimina permanentemente el archivo `schema.prisma.backup`.
3. Elimina el directorio `migrations/` que está en la raíz de `prisma/` (¡CUIDADO ABSOLUTO! NO borres el que está dentro de `schema/migrations/`, esa es la carpeta canónica y debe mantenerse intacta).
4. Ejecuta `npx prisma validate --schema=prisma/schema` dentro de la carpeta `backend/` para confirmar que el ORM sigue 100% funcional y compila.

# TAREA 2: BLINDAJE FRONTEND (RBAC)
1. Ve al código del frontend (React). Ubica la carpeta de componentes de autenticación/rutas (ej. `src/components/`, `src/router/`, o donde resida `ProtectedRoute.tsx`).
2. Crea el archivo `RoleGuard.tsx`. 
   - Debe recibir un prop `allowedRoles: string[]`.
   - Debe importar y usar el hook de autenticación actual de Firebase (ej. `useAuth()`).
   - LÓGICA: Si no hay usuario, retorna `<Navigate to="/login" replace />`. Si el `currentUser.role` está en el array permitido, retorna `<Outlet />` (o `children`). Si NO lo está, retorna `<Navigate to="/dashboard" replace />`.
3. Ubica el archivo principal de rutas (ej. `App.tsx` o `routes.tsx`).
4. Importa y envuelve las rutas de los portales con tu nuevo `RoleGuard`. Asegúrate de pasar las props correctas:
   - `/portal/admin` y `/operator` -> `allowedRoles={['Admin', 'Stakeholder', 'ESGCertifier', 'BoosterOperator']}`
   - `/portal/driver` -> `allowedRoles={['Driver']}`
   - `/portal/shipper` -> `allowedRoles={['Shipper']}`
   - `/portal/fleet` -> `allowedRoles={['Carrier']}`
5. Ejecuta la validación de TypeScript del frontend (`npm run build` en el directorio frontend) para asegurar que no introdujiste errores de tipado y que React compila perfectamente.
