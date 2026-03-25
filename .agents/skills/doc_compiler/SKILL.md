---
name: doc_compiler
description: Usa esta skill para renderizar diagramas MermaidJS a imágenes PNG nativas y convertir documentos Markdown masivos a formato PDF de alta fidelidad mediante utilidades npx.
---
# INSTRUCCIONES DE LA SKILL
1. Para convertir un archivo `.mermaid` a imagen PNG visual, usa en la terminal: `npx -y @mermaid-js/mermaid-cli mmdc -i <ruta_entrada>.mermaid -o <ruta_salida>.png -b transparent`
2. En el archivo Markdown en el que estés trabajando, NO uses bloques de código ````mermaid`. Incrusta la imagen visual generada usando sintaxis Markdown estándar: `![Descripción del Diagrama](<ruta_al_png>)` y, justo debajo, mantén una referencia en texto plano al archivo original: `*(Código fuente de diagrama: [Ver archivo Mermaid](<ruta_al_mermaid>))*`.
3. Para compilar el documento final consolidado a PDF, usa en la terminal: `npx -y md-to-pdf <ruta>.md`. (Esto generará el `<ruta>.pdf`).
4. Si `md-to-pdf` o `mermaid-cli` fallan por problemas de permisos de sandbox de Chromium en el OS local, añade parámetros como `--puppeteerArgs="--no-sandbox"` a tu comando Bash o busca un workaround nativo.
