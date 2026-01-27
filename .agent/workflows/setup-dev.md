---
description: Iniciar el entorno de desarrollo local
---

# 💻 Setup Desarrollo Local

## Prerrequisitos

- [ ] Node.js 20+ instalado
- [ ] Docker instalado y corriendo
- [ ] Git configurado
- [ ] Acceso al repositorio

## Pasos

// turbo

1. **Clonar repositorio** (si es primera vez)

   ```bash
   cd ~/Desktop
   git clone https://github.com/[org]/Booster-2.0.git
   cd Booster-2.0
   ```

// turbo
2. **Actualizar código**

   ```bash
   cd ~/Desktop/Booster-2.0
   git checkout main
   git pull origin main
   ```

1. **Iniciar base de datos con Docker**

   ```bash
   docker-compose up -d db
   ```

   > Esperar ~10 segundos para que PostgreSQL inicie

2. **Configurar variables de entorno del Backend**

   ```bash
   cd backend
   cp .env.example .env
   ```

   Editar `.env`:

   ```
   DATABASE_URL="postgresql://postgres:postgres@localhost:5432/booster"
   JWT_SECRET="dev-secret-change-in-production"
   GOOGLE_MAPS_API_KEY="tu-api-key-aqui"
   GEMINI_API_KEY="tu-api-key-aqui"
   ```

// turbo
5. **Instalar dependencias del Backend**

   ```bash
   npm install
   ```

1. **Ejecutar migraciones**

   ```bash
   npx prisma migrate dev
   ```

2. **Generar Prisma Client**

   ```bash
   npx prisma generate
   ```

3. **Seed de datos (opcional)**

   ```bash
   npx prisma db seed
   ```

// turbo
9. **Instalar dependencias del Frontend**

   ```bash
   cd ../frontend
   npm install
   ```

1. **Configurar variables de entorno del Frontend**

    ```bash
    cp .env.example .env.local
    ```

    Editar `.env.local`:

    ```
    VITE_API_URL=http://localhost:3000
    VITE_GOOGLE_MAPS_API_KEY="tu-api-key-aqui"
    ```

2. **Iniciar Backend**

    ```bash
    cd ../backend
    npm run dev
    ```

    > Corre en <http://localhost:3000>

3. **Iniciar Frontend** (en otra terminal)

    ```bash
    cd ~/Desktop/Booster-2.0/frontend
    npm run dev
    ```

    > Corre en <http://localhost:5173>

## Verificación

// turbo
13. **Verificar Backend**
    ```bash
    curl http://localhost:3000/health
    ```
    > Debe retornar `{"status":"healthy"}`

1. **Verificar Frontend**

    Abrir <http://localhost:5173> en el navegador.
    Debe cargar la página de login.

## Comandos Útiles

### Reiniciar Base de Datos

```bash
docker-compose down -v
docker-compose up -d db
cd backend
npx prisma migrate reset --force
```

### Ver logs de Docker

```bash
docker-compose logs -f db
```

### Abrir Prisma Studio (GUI de BD)

```bash
cd backend
npx prisma studio
```

> Abre en <http://localhost:5555>

### Ejecutar tests en modo watch

```bash
cd backend
npm run test:watch
```

## Troubleshooting

### Puerto 3000 ocupado

```bash
lsof -i :3000
kill -9 [PID]
```

### Base de datos no conecta

```bash
docker ps  # Verificar que el container esté corriendo
docker-compose logs db  # Ver logs de PostgreSQL
```

### Prisma Client desactualizado

```bash
npx prisma generate
```

### Node modules corrupto

```bash
rm -rf node_modules package-lock.json
npm install
```

## Estructura Final

```
Terminal 1: docker-compose up -d db
Terminal 2: cd backend && npm run dev     (localhost:3000)
Terminal 3: cd frontend && npm run dev    (localhost:5173)
```

## Checklist

- [ ] Docker corriendo
- [ ] PostgreSQL en puerto 5432
- [ ] Backend en puerto 3000
- [ ] Frontend en puerto 5173
- [ ] Health check OK
- [ ] Prisma Studio disponible (opcional)
