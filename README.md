# Booster 2.0

[![Build Status](https://img.shields.io/badge/build-passing-brightgreen)](https://github.com/boosterchile/Booster-2.0)
[![Tests](https://img.shields.io/badge/tests-79%20passing-brightgreen)](https://github.com/boosterchile/Booster-2.0)
[![E2E Tests](https://img.shields.io/badge/E2E-30%20tests-blue)](https://github.com/boosterchile/Booster-2.0)
[![Security](https://img.shields.io/badge/vulnerabilities-0-brightgreen)](https://github.com/boosterchile/Booster-2.0)
[![TypeScript](https://img.shields.io/badge/TypeScript-5.x-blue)](https://www.typescriptlang.org/)
[![Node](https://img.shields.io/badge/Node-18+-339933)](https://nodejs.org/)
[![License](https://img.shields.io/badge/license-CORFO-orange)](https://github.com/boosterchile/Booster-2.0)

**Plataforma de Carga Sostenible** - Conectando generadores de carga con transportistas, priorizando la optimización de retornos vacíos y la trazabilidad de huella de carbono certificable.

## 🌱 Propuesta de Valor

| Característica | Descripción |
|----------------|-------------|
| 🔄 **Smart Matching Engine** | Prioriza vehículos en retorno vacío para máximo impacto ambiental |
| 🌍 **Carbon Footprint Engine** | Medición basada en GLEC Framework v3.0, GHG Protocol, ISO 14064 |
| 📜 **Certificación ESG** | Documentos auditables para compliance corporativo |
| 🛣️ **AI Route Optimizer** | Rutas seguras con menor impacto ambiental (Google Maps + Gemini AI) |
| 📊 **Predictive ML** | Patrones históricos para optimización de flota |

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
