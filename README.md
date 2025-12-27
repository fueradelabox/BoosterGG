# Booster 2.0

**Plataforma de Carga Sostenible** - Conectando generadores de carga con transportistas, priorizando la optimización de retornos vacíos y la trazabilidad de huella de carbono certificable.

## 🌱 Propuesta de Valor

1. **Smart Matching Engine** - Prioriza vehículos en retorno vacío para máximo impacto ambiental
2. **Carbon Footprint Engine** - Medición basada en estándares GHG Protocol, ISO 14064, GLEC Framework
3. **Certificación ESG** - Documentos auditables para compliance corporativo
4. **AI Route Optimizer** - Rutas seguras con menor impacto ambiental
5. **Predictive ML** - Patrones históricos para optimización de flota

## 📁 Estructura del Proyecto

```
Booster-2.0/
├── frontend/          # Aplicación React + TypeScript + Vite
├── backend/           # API REST con Node.js + TypeScript + Prisma
└── docs/              # Documentación del proyecto
```

## 🚀 Inicio Rápido

### Prerequisitos

- **Node.js** v18 o superior
- **npm** o **yarn**
- **Base de datos** PostgreSQL

### Frontend

```bash
cd frontend
npm install
npm run dev
```

El frontend estará disponible en `http://localhost:5173`

### Backend

```bash
cd backend
npm install

# Configurar variables de entorno
cp .env.example .env
# Editar .env con tus credenciales de base de datos

# Ejecutar migraciones de Prisma
npx prisma migrate dev

# Iniciar servidor
npm run dev
```

El backend estará disponible en `http://localhost:3000`

## 🛠️ Tecnologías Principales

### Frontend

- React 18 + TypeScript
- Vite
- TanStack Query
- Google Maps API
- Gemini AI

### Backend

- Node.js + Express
- TypeScript
- Prisma ORM
- PostgreSQL
- JWT Authentication

## 📄 Licencia

Proyecto Corfo Código 25IR-305522

---

**Booster 2.0** - Optimizando la logística de carga con sostenibilidad 🚛🌱
