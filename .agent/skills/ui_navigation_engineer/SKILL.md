---
name: ui_navigation_engineer
description: "Modifica componentes de navegación en React (Sidebar/Navbar), inyectando nuevas rutas y aplicando renderizado condicional basado en roles (RBAC)."
---

# UI Navigation Engineer

## Responsabilidades

1. **Inspección**: Localizar componentes de navegación (Sidebar, Navbar) y entender su estructura.
2. **Inyección RBAC**: Añadir nuevos enlaces de navegación con renderizado condicional por rol.
3. **Consistencia Visual**: Reutilizar clases CSS existentes, sin inventar estilos nuevos.

## Archivos de Dominio

| Archivo | Propósito |
| ------- | --------- |
| `frontend/components/Sidebar.tsx` | Menú lateral principal |
| `frontend/components/Layout.tsx` | Layout que envuelve las rutas |
| `frontend/constants.ts` | Array de items de navegación (si aplica) |

## Restricciones

- **No crear clases CSS nuevas**: Copiar fielmente los estilos de los enlaces existentes.
- **Optional Chaining**: Siempre usar `user?.role` para evitar White Screen of Death.
- **RBAC**: Respetar los roles definidos en el `RoleGuard` del router.
