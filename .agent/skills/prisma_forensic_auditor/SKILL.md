---
name: prisma_forensic_auditor
description: "Usa esta skill para auditar directorios Prisma, leer configuraciones modulares (prismaSchemaFolder) y validar la integridad del ORM sin realizar modificaciones."
---
# REGLAS DE AUDITORÍA (READ-ONLY):
1. INSPECCIÓN DE DIRECTORIO: Usa herramientas de terminal (`ls -laR backend/prisma/`) para listar todos los archivos y carpetas. Identifica dónde están los "8 archivos modulares" y cuál es el archivo de entrada principal (suele ser un `schema.prisma` base).
2. LECTURA DE CONFIGURACIÓN: Lee el archivo `.prisma` principal (el que contenga los bloques `generator` y `datasource`). Verifica explícitamente si la propiedad `previewFeatures = ["prismaSchemaFolder"]` está activada.
3. VALIDACIÓN DE COMPILACIÓN: Ejecuta `npx prisma validate` dentro del directorio `backend`. Registra si el comando es exitoso (Exit Code 0) o si arroja errores por la estructura actual.
4. HISTORIAL GIT: Ejecuta `git log -n 3 --stat backend/prisma/` para ver cuándo se hizo exactamente esta modularización.
5. PROHIBIDO MODIFICAR: No renombres, no borres, ni edites ningún archivo. Misión de solo lectura estricta.
