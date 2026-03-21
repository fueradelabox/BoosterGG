---
name: mock_debt_eradicator
description: "Skill de refactorización React para eliminar variables estáticas de prueba (Mocks) y forzar a los componentes a depender estrictamente de la API o inicializar en vacío."
---

# Mock Debt Eradicator

## Propósito

Eliminar la "deuda de mocks" del frontend React: datos ficticios hardcodeados que se inyectan como fallback cuando la API retorna vacío. Esto crea una falsa sensación de funcionalidad y oculta problemas reales de integración.

## Patrón de Detección

Buscar en archivos `.tsx` de páginas:

1. **Arrays constantes con prefijo `initialMock*`** fuera del componente
2. **Llamadas a `apiService.initializeData()`** dentro de `useEffect` — esta función escribe mocks en la API cuando está vacía
3. **Ternarios en `useState` o `useEffect`** que inyectan el mock como fallback: `data.length > 0 ? data : initialMockX`

## Patrón de Corrección

```tsx
// ❌ ANTES (Mock Debt)
const initialMockItems: Item[] = [{ id: '1', name: 'Fake' }];

useEffect(() => {
  const res = await apiService.getData<Item[]>('items');
  if (res.success && res.data!.length === 0) {
    apiService.initializeData('items', initialMockItems);
    // ...re-fetches
  }
}, []);

// ✅ DESPUÉS (Truthful)
useEffect(() => {
  const res = await apiService.getData<Item[]>('items');
  if (res.success) {
    setItems(res.data || []);
  }
}, []);
```

## Empty State

Cuando el array está vacío, renderizar un mensaje descriptivo sin romper la estructura visual:

```tsx
{items.length === 0 ? (
  <p className="text-center text-[#a2abb3]/80 py-5 text-sm">
    No hay datos disponibles en este momento.
  </p>
) : (
  // render items...
)}
```

## Guardarraíles

- **NO ALTERAR** llamadas legítimas a la API (`apiService.getData`, `fetch`, React Query hooks)
- **PRESERVAR** la estructura TailwindCSS (cards, tablas, grid)
- **RESPETAR** los estados `isLoading` existentes — no mostrar "vacío" mientras la API carga
- **VALIDAR** con `npx tsc --noEmit` después de cada eliminación
