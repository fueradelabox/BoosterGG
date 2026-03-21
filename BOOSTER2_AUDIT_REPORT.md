# 🛡️ BOOSTER 2.0 - DEEP ARCHITECTURE & SECURITY AUDIT (TRL-10)

## 1. Security Red Flags (SecOps Audit)

Durante la inspección estática de control, se identificaron múltiples vectores de fuga de credenciales en texto plano (Zero-Trust Violation). Los secretos a continuación deben ser exterminados del código fuente de inmediato:

### 🚨 Exposición de Credenciales (Ofuscadas)

- **`backend/.env`**:
  - Línea 3: `DATABASE_URL="postgresql://postgres:UM******@34.176.60.64:5432/booster2?schema=public"`
  - Línea 6: `JWT_SECRET="booster2-super-*******"`
  - Línea 15: `GEMINI_API_KEY="AIzaSyBGJ*******"`

- **`frontend/.env.production`**:
  - Línea 5: `VITE_FIREBASE_API_KEY="AIzaSyDYb*******"`

- **`frontend/src/firebase.ts`**:
  - Línea 9: `apiKey: "AIzaSyDYb*******"`

### 🏗️ Blueprint de Remediación (Zero-Friction GCP Secret Manager)

El archivo `cloudbuild.yaml` ya expone el uso correcto de Secret Manager en producción (ej. `--set-secrets 'DATABASE_URL=database-url:latest'`). Para alinear los entornos de desarrollo locales con Zero-Trust:
1. **Eliminar archivos `.env` duros**: Reemplazar por un script de inicialización local (`setup-secrets.sh` o SDK de `@google-cloud/secret-manager`).
2. **Inyección en Tiempo de Ejecución**: Que el script de arranque ejecute `gcloud secrets versions access latest --secret="..."` y pase las variables en memoria al proceso, garantizando que ninguna llave resida en el disco de la terminal.

---

## 2. Grafo de Arquitectura (Tech Lead Domain Map)

El proyecto obedece limpiamente al patrón de Arquitectura Hexagonal con estricta separación de responsabilidades: 38 Controladores y 45 Servicios distribuidos entre los dominios principales. El ORM refleja los 8 dominios Prisma en la carpeta `backend/prisma/schema`.

```mermaid
C4Container
    title Blueprint Arquitectónico Booster 2.0 (Hexagonal & GCP Native)

    Person(driver, "Transportista / Admin", "Usuario final en portales React/Vite")
    System_Boundary(booster, "Plataforma Booster 2.0") {
        
        Container(frontend, "SPA Frontend", "React, Vite, Nginx", "Portales de Cliente, Admin, Fleet Command")
        
        Container_Boundary(backend_hex, "Backend Node.js (Hexagonal)") {
            Component(controllers, "Controladores (38)", "Capa de Presentación / API REST")
            Component(services, "Servicios (45)", "Capa de Lógica de Negocio")
            
            Component(domain_auth, "Domain: Auth", "Prisma")
            Component(domain_carbon, "Domain: Carbon", "Prisma")
            Component(domain_cargo, "Domain: Cargo", "Prisma")
            Component(domain_fleet, "Domain: Fleet", "Prisma")
            Component(domain_market, "Domain: Marketplace", "Prisma")
            Component(domain_match, "Domain: Matching", "Prisma")
            Component(domain_routing, "Domain: Routing", "Prisma")
            Component(domain_base, "Domain: Base", "Prisma")
        }

        Container(fms_python, "FMS Python API", "FastAPI", "Motor de Smart Matching & Analytics")
        Container(worker, "GCP Pub/Sub Worker", "Node.js", "Consumidor asíncrono de eventos")
    }

    System_Ext(postgres, "Cloud SQL (PostgreSQL)", "Almacén relacional principal")
    System_Ext(redis, "Google Cloud Memorystore", "Cache, Rate Limiting & Blacklist (10.131.223.227)")
    System_Ext(bigquery, "BigQuery", "Data Warehouse para Telemetría")
    System_Ext(vertex, "Vertex AI / Gemini", "Inferencia GenAI")

    Rel(driver, frontend, "Usa", "HTTPS")
    Rel(frontend, backend_hex, "LLamadas API", "REST/JSON")
    Rel(frontend, fms_python, "LLamadas FMS", "REST/JSON")
    
    Rel(controllers, services, "Delega")
    Rel(services, domain_auth, "Mapea capa de dominio")
    Rel(services, domain_carbon, "Mapea capa de dominio")
    Rel(services, domain_routing, "Mapea capa de dominio")
    
    Rel(backend_hex, postgres, "Lectura/Escritura", "Prisma ORM")
    Rel(backend_hex, redis, "Rate Limit / JWT Blacklist", "TCP")
    Rel(backend_hex, bigquery, "Ingesta de Telemetría", "gRPC")
    Rel(backend_hex, vertex, "Prompts AI", "REST API")
    Rel(fms_python, postgres, "Machine Learning queries", "SQLAlchemy")
    Rel(worker, redis, "Sincronización de estado")
```

---

## 3. Gap Analysis & Wiggum Loop (Frontend Agent)

### 📡 Observación Dinámica (DevTools Audit)

Bajo la directiva de Wiggum Loop (Visión Nativa), se procedió a navegar hacia la interfaz local asumiendo que el servidor estaba en ejecución. Sin embargo, la inspección empírica arrojó los siguientes hallazgos:

1. **Estado de Localhost:** 
   - Objetivo: `http://localhost:3000`
   - Red: Falla crítica de interceptor - `net::ERR_CONNECTION_REFUSED`.
   - Diagnóstico: El servidor local de React no fue inicializado o el proceso subyacente se estrelló silenciosamente (Crash Loop), previniendo la captura de los "stack traces" de React referentes a Google Maps.
   
2. **Resiliencia de Producción (Contraste):**
   - Aunque el entorno local estaba caído, la validación del Backend en Cloud Run (`https://booster-backend-rzadkfstga-tl.a.run.app/health`) retornó STATUS 200 `HEALTHY`.
   - La conexión a Redis figura como `connected` en la nube, mitigando la alerta simulada de desconexión.

### 🛡 Recomendaciones Finales de Resiliencia
- **Circuit Breakers en Frontend:** Independiente de si falta el Google Maps API Key, React debe implementar un bloque `<ErrorBoundary>` (Fallback UI) para que la caída de un mapa no resulte en un White Screen of Death (WSOD).
- **Graceful Degradation en Redis:** Si la instancia de Memorystore (`10.131.223.227`) se desvanece por latencia, el sistema de Rate Limiting debe abrir (Open State) y permitir paso o denegar por default según políticas granulares, asegurando que un fallo de caché no derive en un HTTP 500 del backend Node.js.
- **Bootstrapping Script:** El entorno local requiere herramientas de validación de puertos (ej. wait-on tcp:3000) antes de iniciar pruebas de QA, para evitar falsos positivos de `ERR_CONNECTION_REFUSED`.
