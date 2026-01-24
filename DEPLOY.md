# Guía de Despliegue en Producción - Booster 2.0

Este documento detalla el proceso para desplegar la arquitectura completa de Booster 2.0 en Google Cloud Platform (Cloud Run).

## Arquitectura de Despliegue

- **Frontend**: Containerizado con Nginx, desplegado en Cloud Run.
- **Backend**: Containerizado con Node.js, desplegado en Cloud Run.
- **Base de Datos**: Cloud SQL (PostgreSQL) o instancia gestionada.
- **CI/CD**: Google Cloud Build automatiza el pipeline.

## Requisitos Previos

1. Proyecto en Google Cloud Platform.
2. `gcloud` CLI instalado y autenticado.
3. APIs habilitadas: Cloud Run, Cloud Build, Container Registry, Secret Manager.

## Configuración de Secretos

Para seguridad, las variables sensibles deben configurarse en **Secret Manager**. El pipeline `cloudbuild.yaml` espera los siguientes secretos:

| Nombre Secreto | Contenido |
|----------------|-----------|
| `database-url` | Connection string PostgreSQL (`postgresql://user:pass@host:5432/db`) |
| `jwt-secret` | Clave secreta para firmar tokens JWT |
| `google-maps-api-key` | API Key de Google Maps |
| `gemini-api-key` | API Key para Gemini AI |

Comando para crear secretos:

```bash
echo -n "tu-valor-secreto" | gcloud secrets create database-url --data-file=-
```

## Despliegue Manual (Primera Vez)

Si no se usa Cloud Build trigger automático:

```bash
gcloud builds submit --config cloudbuild.yaml
```

## Despliegue Automático

Conectar repositorio GitHub a Cloud Build y configurar trigger para la rama `main` usando `cloudbuild.yaml`.

## Prueba Local (Modo Producción)

Simular el entorno de producción usando Docker Compose:

```bash
# Crear un archivo .env con las variables necesarias
docker-compose -f docker-compose.prod.yml up --build
```

El frontend estará disponible en `http://localhost:3000`.
