# Local Redis Testing Setup

Para validar los tests de Rate Limiting que fallaron, el Agente debe:

1. Crear un archivo `docker-compose.test.yml` en la raíz.
2. Levantar una instancia efímera de Redis: `docker-compose -f docker-compose.test.yml up -d`.
3. Ejecutar los tests apuntando a `localhost:6379`.
4. Apagar el servicio tras la validación.
