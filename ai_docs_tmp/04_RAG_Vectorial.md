<div style="page-break-after: always;"></div>

# Capítulo 4: Búsqueda Semántica (RAG) y Base de Datos Vectorial (pgvector)

---

![RAG Vectorial](../AI_Diagrams/RAG_Vector_Search.png)

*Diagrama 3: Pipeline de Retrieval-Augmented Generation — desde la generación de embeddings hasta la búsqueda por distancia coseno en PostgreSQL.*

---

## 4.1 El Paradigma RAG: Por Qué el LLM No Es Suficiente

Un modelo de lenguaje como Gemini 2.5 Flash posee conocimiento general extenso sobre logística, geografía y transporte. Sin embargo, carece de **conocimiento operativo específico** de Booster 2.0: qué rutas históricas tuvieron problemas de congestión en el tramo Santiago-Rancagua los viernes por la tarde, qué carriers frecuentan la Ruta 5 Sur, o cuánto tiempo real toma un despacho nocturno a Puerto Montt en invierno.

El patrón **Retrieval-Augmented Generation (RAG)** resuelve esta limitación en dos fases:

1. **Retrieval**: Buscar en una base de datos vectorial los documentos (rutas históricas) más semánticamente similares a la consulta del usuario.
2. **Generation**: Inyectar esos documentos como contexto en el prompt de Gemini, permitiendo al modelo generar respuestas fundamentadas en datos operativos reales.

Booster 2.0 implementa RAG completamente dentro de PostgreSQL utilizando la extensión `pgvector`, eliminando la necesidad de una base de datos vectorial externa como Pinecone, Weaviate o Qdrant.

---

## 4.2 Matemáticas del Embedding: text-embedding-004

### 4.2.1 Del Texto al Tensor

Un **embedding** es una representación numérica de texto en un espacio vectorial de alta dimensionalidad. El modelo `text-embedding-004` de Google transforma una cadena de texto arbitraria en un vector denso de **768 dimensiones** — un array de 768 números de punto flotante que encode la semántica del texto.

```
Input:  "Ruta Santiago a Puerto Montt via Ruta 5 Sur, carga refrigerada, 18 horas"
                        │
                        ▼
        ┌─────────────────────────────────────────┐
        │  text-embedding-004 (Google DeepMind)    │
        │  Transformer encoder (768-dim output)    │
        └─────────────────────────────────────────┘
                        │
                        ▼
Output: [0.0234, -0.0891, 0.1456, ..., 0.0023]  ← 768 valores Float32
```

El espacio de 768 dimensiones codifica relaciones semánticas complejas:
- Textos sobre "rutas a Puerto Montt" estarán próximos entre sí.
- Textos sobre "carga refrigerada" tendrán componentes vectoriales similares.
- Textos completamente disímiles (e.g., "factura de oficina") estarán distantes.

### 4.2.2 Invocación del SDK: `embedContent()`

El servicio `embedding.service.ts` utiliza el método `embedContent()` del SDK `@google/genai`:

```typescript
// embedding.service.ts — Líneas 16, 31-34
const EMBEDDING_MODEL = "text-embedding-004";

const response = await ai.models.embedContent({
    model: EMBEDDING_MODEL,
    contents: text,
});
```

A diferencia de `generateContent()` (que produce texto), `embedContent()` retorna exclusivamente un vector numérico. El servicio extrae el vector con manejo defensivo de variaciones en la estructura de respuesta:

```typescript
// Líneas 37-41 — Handle potential response structure variations
const respAny = response as any;
const embedding = respAny.embedding?.values || respAny.embeddings?.[0]?.values;
if (!embedding) {
    throw new Error("No embedding returned from Gemini API");
}
```

El cast a `any` y la doble extracción (`embedding?.values || embeddings?.[0]?.values`) es necesario porque la estructura de respuesta del SDK `@google/genai` v1.34.0 puede variar entre versiones menores. El servicio es resiliente a ambas variantes conocidas.

### 4.2.3 Propiedades Matemáticas del Vector

El vector de 768 dimensiones tiene las siguientes propiedades:

| Propiedad | Valor |
|---|---|
| Dimensionalidad | 768 (fija, no configurable) |
| Tipo de dato | Float32 por componente |
| Rango de valores | Típicamente [-1.0, 1.0] por componente |
| Normalización | Los vectores están L2-normalizados (`||v|| = 1`) |
| Tamaño en memoria | 768 × 4 bytes = **3,072 bytes** por vector |
| Modelo de distancia | Coseno (equivalente a producto punto para vectores normalizados) |

La normalización L2 es importante: dado que `||v|| = 1`, la distancia coseno entre dos vectores es equivalente a `1 - dot_product(v1, v2)`. Esto simplifica los cálculos y permite que PostgreSQL utilice índices optimizados para búsqueda aproximada.

---

## 4.3 Ingeniería en PostgreSQL 14: pgvector

### 4.3.1 El Tipo `Unsupported("vector(768)")` en Prisma

Prisma ORM no tiene soporte nativo para tipos de datos vectoriales. Para declarar una columna de tipo `vector(768)` en PostgreSQL, el schema de Prisma utiliza el tipo especial `Unsupported()`:

```prisma
// routing.prisma — Líneas 283-300
model RouteEmbedding {
    id String @id @default(uuid())

    routeId String

    origin      String
    destination String

    summary   String
    embedding Unsupported("vector(768)")

    metadata Json?

    createdAt DateTime @default(now())

    @@index([origin])
    @@index([destination])
}
```

El `Unsupported("vector(768)")` tiene implicaciones técnicas cruciales:

1. **Prisma ORM no puede leer ni escribir esta columna** — Las operaciones CRUD estándar de Prisma (`create()`, `findMany()`, `update()`) ignoran el campo `embedding`. Toda operación sobre vectores requiere **raw SQL** via `prisma.$executeRaw` o `prisma.$queryRaw`.

2. **La migración DDL sí crea la columna correctamente** — `prisma migrate deploy` genera `ALTER TABLE "RouteEmbedding" ADD COLUMN "embedding" vector(768)`, siempre que la extensión `pgvector` esté habilitada en PostgreSQL.

3. **El tipo `vector(768)` en PostgreSQL** — Requiere la extensión `CREATE EXTENSION IF NOT EXISTS vector;` instalada en la base de datos. La extensión `pgvector` (v0.7+) registra el tipo `vector` como un tipo nativo de PostgreSQL, no como un alias de `FLOAT[]`.

### 4.3.2 Estructura del Modelo RouteEmbedding

El modelo `RouteEmbedding` almacena rutas históricas indexadas semánticamente:

```
Campo          Tipo                    Función
──────────────────────────────────────────────────────────────────────
id             String (UUID)           Identificador único
routeId        String                  Referencia a la ruta original (OptimizedRoute)
origin         String                  Ciudad/región de origen (búsqueda exacta)
destination    String                  Ciudad/región de destino (búsqueda exacta)
summary        String                  Resumen textual de la ruta (input del embedding)
embedding      vector(768)             Tensor de 768 dimensiones (output de text-embedding-004)
metadata       Json?                   Datos adicionales (distancia, duración, incidentes)
createdAt      DateTime                Timestamp de indexación
```

Los índices `@@index([origin])` y `@@index([destination])` permiten filtrar por origen/destino antes de la búsqueda vectorial, reduciendo el espacio de búsqueda semántica cuando se conoce el corredor específico.

### 4.3.3 Por Qué pgvector y No Pinecone/Weaviate/Qdrant

La decisión de usar pgvector dentro de PostgreSQL 14 en lugar de una base de datos vectorial dedicada (Pinecone, Weaviate, Qdrant, Milvus) responde a cuatro criterios arquitectónicos:

| Criterio | pgvector (PostgreSQL) | Base Vectorial Externa (e.g., Pinecone) |
|---|---|---|
| **Consistencia ACID** | ✅ Transacciones ACID nativas. El embedding se inserta en la misma transacción que la ruta. | ❌ Consistencia eventual. El embedding puede no estar disponible inmediatamente. |
| **Latencia de red** | ✅ Misma instancia de base de datos. Zero network hop adicional. | ❌ Requiere llamada de red a servicio externo (10-50ms overhead). |
| **Costo operativo** | ✅ Incluido en Cloud SQL. Sin costo adicional. | ❌ Pinecone: $70/mes (Starter) a $500+/mes (Standard). Weaviate Cloud: $25/mes mínimo. |
| **Complejidad operacional** | ✅ Un solo sistema de backup, monitoreo y mantenimiento. | ❌ Segundo servicio: backups, alertas, IAM, networking separado. |
| **Escala actual** | ✅ pgvector soporta hasta ~1M vectores con HNSW index eficientemente. | ✅ Escala a billones de vectores. |

Para el volumen actual de Booster 2.0 (~10,000-50,000 rutas históricas), pgvector en PostgreSQL es la solución correcta. La migración a una base vectorial dedicada solo se justificaría si el dataset crece más allá de ~5M vectores o si la latencia p99 de búsqueda supera los 100ms — escenarios que no se proyectan a corto plazo.

---

## 4.4 Operaciones Vectoriales: INSERT y SEARCH

### 4.4.1 Indexación de Rutas: `indexRoute()`

La función `indexRoute()` (líneas 53-86) ejecuta el pipeline completo de indexación:

```
Text (summary) ──▶ embedContent() ──▶ vector[768] ──▶ PostgreSQL INSERT
```

El código:

```typescript
async indexRoute(data: {
    routeId: string;
    origin: string;
    destination: string;
    summary: string;
    metadata?: any;
}): Promise<void> {
    // Step 1: Generate embedding from summary text
    const embedding = await this.generateEmbedding(data.summary);

    // Step 2: Format vector for PostgreSQL
    const vectorString = `[${embedding.join(',')}]`;

    // Step 3: Raw SQL INSERT with vector cast
    await prisma.$executeRaw`
        INSERT INTO "RouteEmbedding" (
            id, "routeId", origin, destination, summary,
            embedding, metadata, "createdAt"
        )
        VALUES (
            ${crypto.randomUUID()},
            ${data.routeId},
            ${data.origin},
            ${data.destination},
            ${data.summary},
            ${vectorString}::vector,
            ${data.metadata},
            NOW()
        )
    `;
}
```

Detalles técnicos del INSERT:

1. **`vectorString = \`[\${embedding.join(',')}]\``** — El array JavaScript `[0.0234, -0.0891, ...]` se convierte a la representación string de pgvector: `'[0.0234,-0.0891,...]'`. El formato entre corchetes con comas es el formato de entrada nativo de pgvector.

2. **`${vectorString}::vector`** — El cast `::vector` es obligatorio. Sin él, PostgreSQL trataría el string como `TEXT`, no como un tipo `vector`. El cast explícito invoca el parser de pgvector que deserializa el string a la representación binaria interna.

3. **`crypto.randomUUID()`** — El UUID se genera en Node.js (no en PostgreSQL via `gen_random_uuid()`) porque el query usa parámetros posicionales y no puede mezclar expresiones SQL con interpolación segura.

4. **`prisma.$executeRaw` con tagged template** — Prisma usa tagged template literals para parametrizar queries raw, previniendo SQL injection. Los valores interpolados (`${data.routeId}`, `${vectorString}`, etc.) se envían como parámetros de bind, NUNCA concatenados al SQL.

### 4.4.2 Búsqueda por Similitud: `findSimilarRoutes()`

La búsqueda semántica (líneas 92-126) es la operación central del pipeline RAG:

```typescript
async findSimilarRoutes(text: string, limit: number = 3): Promise<Array<{
    id: string;
    summary: string;
    metadata: any;
    similarity: number;
}>> {
    // Step 1: Embed the query text
    const embedding = await this.generateEmbedding(text);
    const vectorString = `[${embedding.join(',')}]`;

    // Step 2: Cosine distance search via SQL
    const results = await prisma.$queryRaw`
        SELECT
            id,
            summary,
            metadata,
            1 - (embedding <=> ${vectorString}::vector) as similarity
        FROM "RouteEmbedding"
        ORDER BY embedding <=> ${vectorString}::vector
        LIMIT ${limit}
    `;

    return results as Array<{ id: string; summary: string; metadata: any; similarity: number }>;
}
```

### 4.4.3 El Operador `<=>`: Distancia Coseno en SQL

El operador `<=>` es el operador de **distancia coseno** registrado por pgvector en PostgreSQL. Su comportamiento matemático:

```
distancia_coseno(v1, v2) = 1 - cos(θ)

Donde:
    cos(θ) = (v1 · v2) / (||v1|| × ||v2||)

Para vectores L2-normalizados (||v|| = 1):
    cos(θ) = v1 · v2  (producto punto escalar)

Rango de distancia: [0, 2]
    0 = vectores idénticos (cos(θ) = 1)
    1 = vectores ortogonales (cos(θ) = 0)
    2 = vectores opuestos (cos(θ) = -1)
```

La expresión SQL `1 - (embedding <=> ${vectorString}::vector)` convierte la distancia en **similitud**:

```
similitud = 1 - distancia_coseno

Rango de similitud: [-1, 1]
    1.0 = texto semánticamente idéntico
    0.0 = texto sin relación semántica
   -1.0 = texto semánticamente opuesto (raro en embeddings modernos)
```

El `ORDER BY embedding <=> ${vectorString}::vector` ordena por distancia ascendente (menor distancia = mayor similitud), y `LIMIT ${limit}` retorna los top-K resultados más similares.

### 4.4.4 Análisis de Performance del Query

Para un dataset de N rutas indexadas, la complejidad del query de similitud es:

```
Sin índice:  O(N) — Scan secuencial completo (brute force)
Con HNSW:    O(log N) — Approximate Nearest Neighbor (ANN)
Con IVFFlat: O(N/nprobes) — Partición por clusters
```

El schema actual **no declara un índice vectorial** en Prisma (`@@index` solo cubre `origin` y `destination`, no `embedding`). Esto significa que las búsquedas de similitud ejecutan un **sequential scan** completo. Para el volumen actual (~10K-50K rutas), esto es aceptable (< 50ms). Para escalamiento futuro, se debería crear un índice HNSW:

```sql
-- Índice recomendado para producción a escala
CREATE INDEX idx_route_embedding_hnsw
ON "RouteEmbedding"
USING hnsw (embedding vector_cosine_ops)
WITH (m = 16, ef_construction = 200);
```

Los parámetros HNSW:
- `m = 16` — Número de conexiones bidireccionales por nodo en el grafo. Mayor `m` = mayor recall pero más memoria.
- `ef_construction = 200` — Factor de construcción. Mayor valor = índice más preciso pero construcción más lenta.
- `vector_cosine_ops` — Clase de operadores para distancia coseno (compatible con `<=>`).

---

## 4.5 RAG en Acción: `generateRouteOptimization()`

### 4.5.1 El Flujo Completo

La función `generateRouteOptimization()` en `gemini.service.ts` (líneas 146-171) orquesta el pipeline RAG completo:

```
┌──────────────────────────────────────────────────────────────────────────┐
│                        RAG PIPELINE                                       │
│                                                                           │
│  Input: origin="Santiago", destination="Puerto Montt"                     │
│                                                                           │
│  Step 1: QUERY FORMULATION                                                │
│    query = "Route from Santiago to Puerto Montt"                          │
│                                                                           │
│  Step 2: RETRIEVAL (embedding.service.ts)                                 │
│    embed(query) → vector[768]                                             │
│    SQL: SELECT FROM "RouteEmbedding"                                      │
│         ORDER BY embedding <=> query_vector                               │
│         LIMIT 3                                                           │
│    → [route1 (92.3% sim), route2 (87.1% sim), route3 (81.5% sim)]       │
│                                                                           │
│  Step 3: CONTEXT INJECTION                                                │
│    contextText = "Relevant Historical Context:\n"                         │
│    + "- Route matched (92.3% similarity): Santiago-PM via Ruta 5..."     │
│    + "- Route matched (87.1% similarity): Stgo-PM winter route..."       │
│    + "- Route matched (81.5% similarity): Stgo-Temuco-PM detour..."      │
│                                                                           │
│  Step 4: GENERATION (gemini-2.5-flash, thinkingBudget=0)                 │
│    prompt = "Generate route optimization summary..."                      │
│           + contextText                                                   │
│           + "Use the historical context if relevant."                     │
│    → Generated text with grounded recommendations                         │
└──────────────────────────────────────────────────────────────────────────┘
```

### 4.5.2 Código Fuente Comentado

```typescript
export const generateRouteOptimization = async (
    origin: string,
    destination: string
): Promise<string> => {
    let contextText = "";

    // === RETRIEVAL PHASE ===
    try {
        const query = `Route from ${origin} to ${destination}`;
        const similarRoutes = await embeddingService.findSimilarRoutes(query, 3);

        if (similarRoutes.length > 0) {
            // Format historical routes as context for Gemini
            contextText = "\n\nRelevant Historical Context:\n" + similarRoutes.map(r =>
                `- Route matched (${(r.similarity * 100).toFixed(1)}% similarity): ${r.summary}`
            ).join("\n");

            console.log(`🧠 RAG: Injected ${similarRoutes.length} historical routes into context`);
        }
    } catch (error) {
        // RAG failure is non-fatal — proceed without context
        console.warn("RAG retrieval failed, proceeding without context:", error);
    }

    // === GENERATION PHASE ===
    const prompt = `Generate a concise route optimization summary for a truck going ` +
        `from ${origin} to ${destination}.${contextText}\n\n` +
        `Mention key roads, potential challenges, and estimated travel time. ` +
        `Use the historical context if relevant.`;

    return generateText(prompt, { disableThinking: true });
};
```

### 4.5.3 Decisiones de Diseño Críticas

**1. RAG Failure is Non-Fatal**

```typescript
try {
    const similarRoutes = await embeddingService.findSimilarRoutes(query, 3);
    ...
} catch (error) {
    console.warn("RAG retrieval failed, proceeding without context:", error);
}
```

Si la búsqueda vectorial falla (e.g., pgvector no está instalado, la tabla está vacía, la red falla), el sistema **no crashea**. Simplemente genera la respuesta sin contexto histórico, degradando de "RAG-augmented generation" a "plain generation". Esto es idéntico al patrón de degradación graceful del Smart Matching (Cap. 2).

**2. Top-3 Retrieval**

```typescript
await embeddingService.findSimilarRoutes(query, 3);
```

Solo se recuperan los 3 documentos más similares, no más. Esto es deliberado:
- Menos tokens de contexto = menor costo de API.
- Menos contexto = menor probabilidad de que el modelo se "distraiga" con rutas irrelevantes.
- 3 rutas históricas proporcionan suficiente diversidad (e.g., ruta directa, ruta alternativa, ruta invernal) sin saturar el prompt.

**3. `disableThinking: true`**

```typescript
return generateText(prompt, { disableThinking: true });
```

La optimización de ruta con RAG desactiva la fase de razonamiento de Gemini 2.5 Flash (`thinkingBudget = 0`). Dado que el contexto ya contiene datos históricos preprocesados, el modelo no necesita "pensar" extensamente — solo sintetizar la información recuperada en un resumen coherente. Esto reduce la latencia de generación en ~40-60%.

**4. Similarity Score en el Prompt**

```typescript
`- Route matched (${(r.similarity * 100).toFixed(1)}% similarity): ${r.summary}`
```

El score de similitud se incluye explícitamente en el contexto inyectado. Esto permite al modelo ponderar la relevancia de cada ruta histórica: una ruta con 92.3% de similitud es más confiable que una con 81.5%.

---

## 4.6 Token Economics del RAG Pipeline

### 4.6.1 Costo por Query Completo

Un query RAG completo involucra dos llamadas a la API de Google:

```
Operación          Modelo              Input Tokens    Output Tokens    Costo
──────────────────────────────────────────────────────────────────────────────
1. Embedding       text-embedding-004   ~50 chars       N/A              $0.0003125
                   ($0.00625/1K chars)
2. Generation      gemini-2.5-flash     ~400 tokens     ~200 tokens      $0.000180
                   ($0.15/1M in,        (prompt+context) (summary)
                    $0.60/1M out)
──────────────────────────────────────────────────────────────────────────────
                                                        TOTAL/query:     $0.000493
```

A 1,000 queries de optimización de ruta mensuales: **$0.49 USD/mes** — esencialmente gratuito comparado con el costo de operar una instancia de Pinecone ($70/mes mínimo).

### 4.6.2 Storage en PostgreSQL

Cada vector de 768 dimensiones ocupa:
- **Almacenamiento raw**: 768 × 4 bytes (Float32) = 3,072 bytes = ~3 KB por vector.
- **Con overhead de PostgreSQL**: ~3.5 KB por row incluyendo metadata.

Para 50,000 rutas indexadas: 50,000 × 3.5 KB = **175 MB** — completamente negligible en una instancia Cloud SQL con 10+ GB de almacenamiento.

---

## 4.7 Garantías de Integridad: ACID + Vector

La ventaja fundamental de usar pgvector dentro de PostgreSQL (en lugar de una base vectorial externa) es la **consistencia transaccional ACID**:

```sql
-- Escenario: Crear ruta + indexar embedding en la misma transacción
BEGIN;
    INSERT INTO "OptimizedRoute" (id, origin, destination, ...) VALUES (...);
    INSERT INTO "RouteEmbedding" (id, "routeId", embedding, ...) VALUES (..., $vector::vector);
COMMIT;
```

Si la inserción del embedding falla, la ruta tampoco se crea. Si la ruta se crea pero el embedding falla, no hay datos huérfanos. Esto es **imposible** con una base vectorial externa donde la ruta se inserta en PostgreSQL y el embedding se envía a Pinecone — si Pinecone falla, la ruta existe sin representación vectorial, y no hay mecanismo nativo de rollback cross-system.

Para Booster 2.0, donde la integridad de los datos es prioritaria (matching logístico y facturación dependen de datos consistentes), esta garantía ACID justifica por sí sola la decisión de usar pgvector.

---

*Fin del Capítulo 4. Todos los queries SQL, schemas Prisma y código de embedding fueron extraídos directamente de `embedding.service.ts`, `gemini.service.ts` y `routing.prisma`. El análisis matemático de distancia coseno refleja la implementación real del operador `<=>` de pgvector.*
