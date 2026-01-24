# Guía de Accesibilidad - Booster 2.0

## Componentes Disponibles

### SkipLink

Permite a usuarios de teclado saltar al contenido principal.

```tsx
import { SkipLink } from './components/accessibility';

function App() {
  return (
    <>
      <SkipLink targetId="main-content" />
      <Header />
      <main id="main-content" tabIndex={-1}>
        {/* Contenido */}
      </main>
    </>
  );
}
```

### FocusTrap

Atrapa el foco dentro de modales/dialogs.

```tsx
import { FocusTrap } from './components/accessibility';

function Modal({ isOpen, onClose }) {
  if (!isOpen) return null;
  
  return (
    <FocusTrap active={isOpen} onEscape={onClose}>
      <div className="modal">
        <h2>Título</h2>
        <button onClick={onClose}>Cerrar</button>
      </div>
    </FocusTrap>
  );
}
```

### useAnnounce

Hook para anunciar mensajes a lectores de pantalla.

```tsx
import { useAnnounce } from './components/accessibility';

function Form() {
  const { announce } = useAnnounce();
  
  const handleSubmit = async () => {
    await saveData();
    announce('Datos guardados exitosamente');
  };
  
  return <form onSubmit={handleSubmit}>...</form>;
}
```

## Checklist WCAG 2.1 AA

### Perceptible

- [ ] Todas las imágenes tienen alt text
- [ ] Videos tienen subtítulos
- [ ] Contraste mínimo 4.5:1 (texto) / 3:1 (UI)
- [ ] Texto puede ampliarse 200% sin pérdida de contenido

### Operable

- [x] Skip link disponible (`SkipLink`)
- [x] Focus trap para modales (`FocusTrap`)
- [ ] Todos los elementos interactivos accesibles por teclado
- [ ] Sin trampas de teclado
- [ ] Indicadores de foco visibles

### Entendible

- [ ] Idioma de página definido (`lang="es"`)
- [ ] Labels asociados a inputs
- [ ] Mensajes de error claros e identificables

### Robusto

- [ ] HTML válido y semántico
- [ ] Roles ARIA usados correctamente
- [ ] Compatible con lectores de pantalla

## Herramientas de Testing

```bash
# Lighthouse
npm run build && npx lighthouse http://localhost:3000 --only-categories=accessibility

# axe-core (en consola del navegador)
const axe = await import('https://unpkg.com/axe-core');
axe.default.run().then(console.log);
```
