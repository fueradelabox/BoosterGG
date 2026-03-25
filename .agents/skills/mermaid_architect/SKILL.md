---
name: mermaid_architect
description: Usa esta skill para estructurar, redactar y validar diagramas de arquitectura en sintaxis MermaidJS pura, asegurando topologías correctas y previniendo errores de renderizado en diagramas de red, secuencia y entidad-relación.
---
# INSTRUCCIONES DE LA SKILL
1. Al usar `sequenceDiagram`, define los participantes explícitamente antes de trazar los flujos.
2. Al usar `graph TD` o `LR`, emplea `subgraph` para agrupar lógicamente redes (ej. `e2e-network`) y proveedores cloud (GCP).
3. Al usar `erDiagram`, define estrictamente las entidades y sus relaciones.
4. Escapa caracteres especiales y evita espacios conflictivos en la declaración de nodos.
5. El archivo final debe contener ÚNICAMENTE código Mermaid válido, SIN bloques de código markdown (```mermaid) envolviéndolo.
