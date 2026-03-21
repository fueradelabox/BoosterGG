---
name: repo_analyzer
description: "Usa esta skill para ejecutar análisis estático de repositorios desconocidos, descubrir su stack tecnológico exacto y mapear su topología web/cloud basándote estrictamente en archivos de configuración."
---
# REGLAS DE ANÁLISIS ESTRICTO:

1. **Descubrimiento de Dependencias**: Usa herramientas nativas (`bash`, `grep`, `find`, `cat`) para buscar manifiestos de dependencias (`package.json`, `requirements.txt`, `go.mod`, `pom.xml`, `Cargo.toml`, `Gemfile`, `build.gradle`, etc.) y deducir los lenguajes y frameworks exactos de Backend y Frontend Web. **¡PROHIBIDO ASUMIR!**

2. **Mapeo de Infraestructura**: Busca archivos de infraestructura (`Dockerfile`, `app.yaml`, `docker-compose.yml`, `.github/workflows/`, `cloudbuild.yaml`, Terraform `*.tf`, Kubernetes manifests) para entender cómo se relaciona con Google Cloud Platform (GCP) u otros proveedores cloud.

3. **Descubrimiento de API**: Mapea todos los enrutadores y controladores en el código fuente para identificar los endpoints de la API:
   - **Node.js/Express**: Buscar `router.get()`, `router.post()`, `app.use()` en archivos `*.routes.ts`
   - **Python/FastAPI**: Buscar `@app.get()`, `@app.post()`, `@router.get()` en archivos `*.py`
   - **Otros**: Adaptarse al framework detectado

4. **Análisis de Base de Datos**: Identificar el ORM utilizado y extraer el esquema de datos:
   - **Prisma**: Leer archivos `*.prisma` en `prisma/schema/`
   - **SQLAlchemy**: Leer `models.py`
   - **TypeORM**: Leer archivos `*.entity.ts`

5. **Análisis de Seguridad**: Identificar mecanismos de autenticación, middleware de seguridad, y gestión de secretos.

6. **Output**: Generar documentos Markdown con diagramas Mermaid cuando sea aplicable.
