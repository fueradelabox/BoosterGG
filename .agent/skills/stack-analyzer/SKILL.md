---
name: stack-analyzer
description: Analiza recursivamente el workspace para identificar lenguajes, frameworks y dependencias principales.
---

# Instrucciones de la skill stack-analyzer

1. Utiliza comandos como `find_by_name`, `grep_search` o las capacidades de terminal (`find`, `grep`) para mapear la arquitectura física del proyecto.
2. Identifica configuraciones clave (por ejemplo, archivos `.sql`, `prisma.schema`, `docker-compose.yml`, etc.).
3. Opera siempre en modo lectura estricta, sin modificar el código fuente.
4. Omite secretos y credenciales en cualquier reporte generado.
5. El output de tu análisis debe ayudar a generar un `Discovery_Report.md`.
