<div style="page-break-after: always;"></div>

# Capítulo 3: Visión Multimodal, OCR Semántico y DocuBooster

---

![OCR Flow](../AI_Diagrams/OCR_Multimodal_Flow.png)

*Diagrama 2: Pipeline de procesamiento multimodal de documentos logísticos — desde el upload HTTP hasta la validación HITL.*

---

## 3.1 DocuBooster: La Eliminación del OCR Legacy

### 3.1.1 El Problema del Bounding Box

Los sistemas de OCR tradicionales (AWS Textract, Google Document AI, ABBYY) operan bajo un paradigma de **template matching**: el operador define bounding boxes sobre regiones predefinidas del documento (e.g., "el número de factura está en la esquina superior derecha, en un rectángulo de 200×50px") y el motor extrae texto carácter por carácter dentro de esas coordenadas.

Este paradigma tiene tres limitaciones inherentes para la logística chilena:

| Limitación | Impacto en Booster |
|---|---|
| **Rigidez de plantillas** | Cada transportista, shipper y proveedor logístico emite documentos con layouts diferentes. Una guía de despacho de LATAM Cargo no tiene la misma estructura que una de TransChile. Mantener N plantillas para N proveedores es operativamente inviable. |
| **Fragilidad ante escaneos** | Los documentos logísticos frecuentemente se escanean con rotación, manchas, sellos superpuestos y baja resolución. Los motores de bounding box fallan catastróficamente cuando el documento está rotado >5°. |
| **Costo por página** | AWS Textract (AnalyzeDocument API) cobra $0.015/página. Google Document AI cobra $0.01-$0.065/página según features. Para un volumen de 5,000 documentos/mes, esto implica $75-$325 USD/mes solo en extracción — sin contar la lógica de postprocesamiento. |

### 3.1.2 La Arquitectura DocuBooster: Gemini Flash Vision

Booster 2.0 reemplaza completamente el paradigma de bounding boxes con un enfoque de **comprensión semántica de documentos** basado en la capacidad multimodal (Vision) de Gemini. El modelo recibe el documento completo como input binario (PDF nativo o imagen) y produce directamente un JSON estructurado con los campos extraídos — sin necesidad de definir regiones de extracción ni entrenar modelos custom.

La llamada al modelo desde el runtime Node.js (`document-processor.service.ts`, líneas 170-189):

```typescript
const response = await ai.models.generateContent({
    model: 'gemini-1.5-flash',
    contents: [{
        role: 'user',
        parts: [
            {
                inlineData: {
                    mimeType: input.mimeType,    // "application/pdf" o "image/jpeg"
                    data: input.fileBase64        // Documento completo en base64
                }
            },
            { text: prompt },                    // Prompt de extracción específico
        ],
    }],
    config: {
        systemInstruction: systemPrompt,
        temperature: 0.1,
        responseMimeType: 'application/json',
    },
});
```

Aspectos técnicos críticos de esta implementación:

1. **`inlineData` con el documento completo** — El PDF o imagen se transmite en su totalidad como base64 dentro del request body. No se preprocesa, recorta ni binariza. Gemini Flash Vision procesa PDFs multi-página nativamente.

2. **`model: 'gemini-1.5-flash'`** — Nótese que DocuBooster utiliza `gemini-1.5-flash`, NO `gemini-2.5-flash`. Esta es una decisión deliberada: el modelo 1.5 Flash tiene un costo de **$0.075/1M input tokens** vs. $0.15/1M del 2.5 Flash — un ahorro de **50%** para tareas de extracción donde la capacidad de razonamiento avanzado del 2.5 no aporta valor marginal.

3. **`temperature: 0.1`** — Más restrictivo que el Smart Matching (0.2). Para extracción de datos facturales, la varianza en el output es el enemigo: un RUT (Rol Único Tributario) es `76.123.456-7` o es incorrecto; no hay espacio para "creatividad" del modelo.

4. **`responseMimeType: 'application/json'`** — Constrained decoding activado para garantizar JSON válido.

### 3.1.3 Comparativa FinOps: DocuBooster vs. OCR Legacy

Para un flujo típico de extracción de una factura chilena de 2 páginas:

```
Plataforma                Input Cost           Output Cost          Total/doc
───────────────────────────────────────────────────────────────────────────────
AWS Textract               $0.030 (2 pág)       —                   $0.030
Google Document AI         $0.020-$0.130        —                   ~$0.075
DocuBooster (1.5-flash)    ~800 img tokens      ~250 tokens JSON    $0.000210
                           × $0.075/1M          × $0.30/1M
───────────────────────────────────────────────────────────────────────────────
Ahorro DocuBooster vs Textract:                                     ~143x
Ahorro DocuBooster vs Document AI:                                  ~357x
```

A 5,000 documentos/mes:
- **AWS Textract**: ~$150 USD/mes
- **Google Document AI**: ~$375 USD/mes
- **DocuBooster (Gemini 1.5 Flash)**: ~$1.05 USD/mes

El diferencial de costo de **100-350x** es posible porque Gemini Flash procesa el documento como una tarea de "comprensión multimodal" (tokens de entrada baratos), mientras que los servicios de OCR dedicados cobran per-page con pricing fijo que incluye el overhead de sus propios pipelines de ML.

---

## 3.2 Sistema de Prompts por Tipo de Documento

### 3.2.1 El Registry de Prompts

DocuBooster no utiliza un prompt genérico para todos los documentos. Implementa un **registry de prompts tipificados** (`EXTRACTION_PROMPTS`) que selecciona instrucciones de extracción específicas según el tipo de documento:

```typescript
const EXTRACTION_PROMPTS: Record<string, string> = {
    INVOICE: `Extrae los siguientes datos de esta factura chilena...`,
    DISPATCH_GUIDE: `Extrae los siguientes datos de esta guía de despacho...`,
    DEFAULT: `Extrae toda la información relevante de este documento logístico...`,
};
```

La selección se realiza con fallback:

```typescript
const prompt = EXTRACTION_PROMPTS[input.docType] || EXTRACTION_PROMPTS.DEFAULT;
```

### 3.2.2 Prompt de Factura (INVOICE)

El prompt de factura define un schema JSON explícito con 12 campos tipados:

```json
{
  "invoiceNumber": "<número factura>",
  "issueDate": "<fecha emisión YYYY-MM-DD>",
  "dueDate": "<fecha vencimiento YYYY-MM-DD o null>",
  "issuerRUT": "<RUT emisor>",
  "issuerName": "<nombre/razón social emisor>",
  "receiverRUT": "<RUT receptor>",
  "receiverName": "<nombre/razón social receptor>",
  "netAmount": "<monto neto numérico>",
  "taxAmount": "<IVA numérico>",
  "totalAmount": "<total numérico>",
  "currency": "CLP",
  "items": [
    { "description": "<desc>", "quantity": "<n>", "unitPrice": "<n>", "total": "<n>" }
  ]
}
```

Reglas explícitas embebidas en el prompt:
- `"Si un campo no es legible, usa null"` — Preferir ausencia de dato a dato inventado.
- `"Números sin separadores de miles"` — Previene que el modelo extraiga "1.234.567" como string en lugar de `1234567` como número.

### 3.2.3 Prompt de Guía de Despacho (DISPATCH_GUIDE)

El prompt de guía de despacho incluye campos específicos del transporte chileno:

```json
{
  "guideNumber": "<número guía>",
  "senderName": "<remitente>",
  "senderRUT": "<RUT remitente>",
  "receiverName": "<destinatario>",
  "receiverRUT": "<RUT destinatario>",
  "destinationAddress": "<dirección destino>",
  "packages": "<número bultos>",
  "totalWeight": "<peso total numérico>",
  "weightUnit": "kg",
  "items": [
    { "description": "<desc>", "quantity": "<n>", "unitWeight": "<peso unitario o null>" }
  ],
  "transporterName": "<nombre transportista o null>",
  "vehiclePlate": "<patente vehículo o null>"
}
```

Los campos `transporterName` y `vehiclePlate` son únicos de la guía de despacho y permiten trazabilidad logística directa: vincular automáticamente el documento al carrier y vehículo correspondientes en la base de datos de Booster.

### 3.2.4 System Prompt Transversal

Independientemente del tipo de documento, todas las extracciones comparten un `systemPrompt` que establece el marco de operación del modelo:

```typescript
const systemPrompt = `Eres un sistema OCR experto en documentos logísticos y tributarios chilenos.
Tu trabajo es extraer datos estructurados de imágenes/PDFs de documentos.
REGLAS:
1. Responde EXCLUSIVAMENTE en JSON válido, sin markdown ni code fences.
2. Si un campo no es visible o legible, usa null.
3. Los montos deben ser numéricos (sin puntos de miles, sin "$").
4. Las fechas deben estar en formato YYYY-MM-DD.
5. Los RUT deben incluir dígito verificador (formato XX.XXX.XXX-X o sin puntos).`;
```

La regla #3 es particularmente crítica: previene que el modelo retorne `"$1.234.567"` como string, que requeriría parsing adicional y sería propenso a errores de localización (en Chile se usa punto como separador de miles, no coma).

La regla #5 sobre RUT con dígito verificador es una exigencia tributaria chilena: el RUT sin DV es inutilizable para facturación electrónica.

---

## 3.3 Runtime Dual: Node.js + Python

### 3.3.1 Node.js: DocuBooster Engine (349 líneas)

El procesador principal reside en `document-processor.service.ts`. Utiliza `@google/genai` con `inlineData` para enviar el documento en base64:

```typescript
parts: [
    {
        inlineData: {
            mimeType: input.mimeType,    // "application/pdf", "image/jpeg", "image/png"
            data: input.fileBase64        // Base64-encoded document
        }
    },
    { text: prompt },
],
```

### 3.3.2 Python: Document Service (141 líneas)

El runtime Python (`document_service.py`) implementa una versión complementaria utilizando la API `Part.from_bytes()` del SDK `google-genai`:

```python
return client.models.generate_content(
    model=GEMINI_FLASH_MODEL,
    contents=[
        types.Content(
            parts=[
                types.Part.from_bytes(data=file_bytes, mime_type=mime_type),
                types.Part.from_text(text=EXTRACTION_PROMPT),
            ]
        )
    ],
    config=types.GenerateContentConfig(
        temperature=0.1,
        response_mime_type="application/json",
    ),
)
```

La diferencia clave: Node.js envía base64 strings via `inlineData`, mientras que Python envía bytes nativos via `Part.from_bytes()`. Ambos producen el mismo resultado en la API de Gemini (el SDK de Python realiza la conversión a base64 internamente), pero la API Python es más idiomática para procesamiento de archivos pesados.

### 3.3.3 Detección Automática de MIME Type (Python)

El servicio Python incluye detección automática de tipo de contenido basada en la extensión del archivo:

```python
mime_type = "application/pdf"
if filename.lower().endswith((".png", ".jpg", ".jpeg")):
    ext = filename.rsplit(".", 1)[-1].lower()
    mime_type = f"image/{'jpeg' if ext in ('jpg', 'jpeg') else ext}"
```

Esto permite procesar tanto PDFs nativos como fotografías de documentos tomadas con el móvil del conductor — un caso de uso real en la logística de última milla chilena donde los choferes fotografían guías de despacho en terreno.

---

## 3.4 Procesamiento Asíncrono: Pub/Sub Worker

### 3.4.1 El Patrón 202 Accepted

DocuBooster implementa un patrón de procesamiento asíncrono para documentos pesados (PDFs multi-página, imágenes de alta resolución) que podrían exceder el timeout HTTP de Cloud Run (60s default):

```
┌──────────────────────────────────────────────────────────────────────────┐
│                    ASYNC PROCESSING FLOW                                  │
│                                                                           │
│  Client                API (Cloud Run)           Worker (Cloud Run)       │
│    │                        │                          │                   │
│    │──POST /api/documents──▶│                          │                   │
│    │                        │                          │                   │
│    │                        │──prisma.create(QUEUED)──▶│ DB               │
│    │                        │                          │                   │
│    │                        │──pubsub.publish()───────▶│ Pub/Sub          │
│    │                        │                           │                  │
│    │◀──202 { id, QUEUED }──│                           │                  │
│    │                        │                           │                  │
│    │                        │        ┌─────────────────▶│                  │
│    │                        │        │  Pub/Sub pull    │                  │
│    │                        │        │                  │──Gemini Vision──▶│
│    │                        │        │                  │                  │
│    │                        │        │                  │──prisma.update()─│
│    │                        │        │                  │  (COMPLETED)     │
│    │                        │                           │                  │
│    │──GET /status/:id──────▶│                           │                  │
│    │◀──{ COMPLETED, data }─│                           │                  │
└──────────────────────────────────────────────────────────────────────────┘
```

El endpoint API retorna **HTTP 202 Accepted** inmediatamente con el `documentId`, sin esperar a que Gemini procese el documento. El cliente realiza polling via `GET /api/documents/processed/:id/status` hasta que el status cambie de `QUEUED` → `PROCESSING` → `COMPLETED` (o `FAILED`).

### 3.4.2 Worker con Retry Incorporado

El worker (`document-worker.service.ts`, 128 líneas) implementa su propio retry independiente del decorador `tenacity` del servicio:

```typescript
if (attempt < MAX_RETRIES) {
    // Retry: re-publish with incremented attempt
    await pubSubService.publish(DOCUBOOSTER_TOPIC, {
        ...job,
        attempt: attempt + 1,    // Incrementa contador de intentos
    });
} else {
    // Max retries reached: mark as FAILED permanently
    await prisma.extractedDocument.update({
        where: { id: documentId },
        data: {
            status: 'FAILED',
            errorMessage: `Máximo de reintentos alcanzado (${MAX_RETRIES}).`,
        },
    });
}
```

El patrón de retry es **re-enqueue con contador de intentos** (no backoff local). Cada reintento re-publica el mensaje en Pub/Sub con `attempt: attempt + 1`, lo que permite:

1. **Distribución de carga** — El job reintentado puede ser procesado por una instancia diferente de Cloud Run.
2. **Visibilidad** — El campo `attempt` persiste en el mensaje, permitiendo monitoreo de tasas de reintento en Cloud Logging.
3. **Dead-letter behavior** — Después de `MAX_RETRIES = 3`, el documento se marca permanentemente como `FAILED` con el error almacenado en `errorMessage`.

### 3.4.3 Estado de la Máquina de Procesamiento

El enum `DocumentProcessingStatus` en Prisma define 5 estados:

```
PENDING ──▶ QUEUED ──▶ PROCESSING ──▶ COMPLETED
                            │              │
                            ▼              │
                          FAILED           │
                            ▲              │
                            │              │
                         (retry ≤ 3)       │
                                           ▼
                                     [HITL Validation]
```

---

## 3.5 Modelado de Datos: El Schema `ExtractedDocument`

### 3.5.1 Prisma Schema Completo

El modelo `ExtractedDocument` en `marketplace.prisma` (líneas 328-360) es el artefacto de persistencia central de DocuBooster:

```prisma
model ExtractedDocument {
    id     String @id @default(uuid())
    userId String

    originalFileName String
    fileUrl          String?
    mimeType         String  @default("application/pdf")
    fileSizeBytes    Int?

    docType ProcessableDocType
    status  DocumentProcessingStatus @default(PENDING)

    extractedData Json?
    rawText       String?
    confidence    Float?

    processingTimeMs Int?
    modelUsed        String? @default("gemini-2.5-flash")
    errorMessage     String?

    isValidated   Boolean   @default(false)
    validatedById String?
    validatedAt   DateTime?
    corrections   Json?

    createdAt DateTime @default(now())
    updatedAt DateTime @updatedAt

    @@index([userId])
    @@index([docType])
    @@index([status])
    @@index([createdAt])
}
```

### 3.5.2 Análisis Campo por Campo

**Campos de metadata del archivo:**

| Campo | Tipo | Función |
|---|---|---|
| `originalFileName` | `String` | Nombre original del archivo subido. Preserva trazabilidad del documento fuente. |
| `fileUrl` | `String?` | URL en Google Cloud Storage. Nullable porque el archivo puede almacenarse only en Pub/Sub message (base64) sin persistencia GCS. |
| `mimeType` | `String` (default `"application/pdf"`) | Tipo MIME del archivo. Soporta `application/pdf`, `image/jpeg`, `image/png`. |
| `fileSizeBytes` | `Int?` | Tamaño del archivo en bytes. Usado para métricas de FinOps y alertas de documentos excesivamente grandes. |

**Campos de clasificación y estado:**

| Campo | Tipo | Función |
|---|---|---|
| `docType` | `ProcessableDocType` | Enum: `INVOICE`, `DISPATCH_GUIDE`, `BILL_OF_LADING`, `CUSTOMS_DECLARATION`, `WAYBILL`, `OTHER`.  Determina qué prompt de extracción se aplica. |
| `status` | `DocumentProcessingStatus` | Enum: `PENDING`, `QUEUED`, `PROCESSING`, `COMPLETED`, `FAILED`. Máquina de estados del pipeline. |

**Campos de extracción AI:**

| Campo | Tipo | Función |
|---|---|---|
| `extractedData` | `Json?` | **El campo más crítico.** Almacena el JSON completo retornado por Gemini, validado y parseado. La estructura del JSON varía según `docType` (schema de factura ≠ schema de guía de despacho). |
| `rawText` | `String?` | Respuesta cruda de Gemini antes del parsing. Preservado para debugging y auditoría forense. |
| `confidence` | `Float?` | Score de confianza `[0.0, 1.0]` calculado algorítmicamente (no por Gemini). |
| `processingTimeMs` | `Int?` | Latencia de extracción en milisegundos. Usado para dashboards de SRE. |
| `modelUsed` | `String?` (default `"gemini-2.5-flash"`) | Modelo utilizado. En producción siempre es `"gemini-1.5-flash"` (el default del schema es un placeholder que se sobreescribe). |
| `errorMessage` | `String?` | Mensaje de error si `status === FAILED`. Incluye el stack trace de la excepción. |

**Campos HITL (Human-In-The-Loop):**

| Campo | Tipo | Función |
|---|---|---|
| `isValidated` | `Boolean` (default `false`) | Flag que indica si un humano ha revisado y aprobado la extracción. |
| `validatedById` | `String?` | ID del usuario que validó el documento. Trazabilidad de responsabilidad. |
| `validatedAt` | `DateTime?` | Timestamp de la validación. Útil para SLAs de procesamiento documental. |
| `corrections` | `Json?` | Correcciones aplicadas por el validador humano. Almacena las diferencias entre lo que Gemini extrajo y lo que el humano corrigió. |

### 3.5.3 Índices de Base de Datos

El modelo define 4 índices:

```prisma
@@index([userId])     // Filtro por usuario en listados
@@index([docType])    // Filtro por tipo de documento
@@index([status])     // Filtro por estado de procesamiento
@@index([createdAt])  // Ordenamiento cronológico
```

El índice compuesto `(userId, status)` no está declarado explícitamente, pero la combinación de los índices individuales permite a PostgreSQL optimizar queries como `WHERE userId = X AND status = 'COMPLETED'` mediante un bitmap index scan.

---

## 3.6 El Algoritmo de Confianza

### 3.6.1 Cálculo Heurístico de Confidence

A diferencia de los servicios de OCR dedicados que retornan un score de confianza per-character o per-field basado en la certeza del modelo de reconocimiento, DocuBooster calcula un score de confianza **heurístico** basado en la completitud de la extracción:

```typescript
// document-processor.service.ts — Líneas 207-209
const totalFields = Object.keys(extractedData).length;
const nullFields = Object.values(extractedData).filter(v => v === null).length;
const confidence = totalFields > 0 ? (totalFields - nullFields) / totalFields : 0;
```

La fórmula es:

```
confidence = (total_fields - null_fields) / total_fields
```

Para una factura con 12 campos donde 2 no son legibles (retornados como `null`):

```
confidence = (12 - 2) / 12 = 0.833 → 83%
```

Este enfoque tiene la ventaja de ser **completamente determinístico y auditable**: el score refleja exactamente qué proporción de campos se extrajeron exitosamente. No depende de probabilidades internas del modelo (que Gemini no expone en su API actual) ni de heurísticas opacas.

### 3.6.2 Confidence vs. Extracción Python

El runtime Python utiliza un enfoque diferente: retorna un `confidence` estático de `0.85`:

```python
return {
    "success": True,
    "extraction": extraction,
    "modelUsed": GEMINI_FLASH_MODEL,
    "confidence": 0.85,    # Fixed confidence — heuristic not implemented
}
```

Esto indica que el cálculo heurístico del Node.js runtime aún no se ha portado al Python runtime. En producción, el Python runtime asume un confidence baseline de 85%, que es conservador pero no refleja la calidad real de la extracción individual.

---

## 3.7 Human-In-The-Loop (HITL): El Sistema de Validación

### 3.7.1 Por Qué HITL Es Obligatorio

Un LLM con `temperature=0.1` y `response_mime_type="application/json"` es altamente confiable para extraer texto estructurado de documentos escaneados. Sin embargo, hay un caso de uso donde la confianza ciega en el modelo es **inaceptable**: montos de facturación.

Si Gemini extrae `totalAmount: 1234567` de una factura, ¿es CLP $1.234.567 o es un error donde el monto real era CLP $12.345.670? Un dígito de diferencia en un monto facturable puede significar una diferencia de millones de pesos en la conciliación financiera. En la logística chilena, donde los montos de facturas de transporte oscilan entre CLP $500.000 y CLP $50.000.000, un error de parsing de un solo dígito tiene consecuencias financieras reales.

### 3.7.2 Implementación del Endpoint de Validación

El endpoint `PUT /api/documents/processed/:id/validate` (controller línea 142) permite a un operador humano revisar y corregir la extracción:

```typescript
async validateDocument(documentId: string, userId: string, corrections?: Record<string, any>) {
    const doc = await prisma.extractedDocument.findFirst({
        where: { id: documentId, userId },
    });
    if (!doc) throw new Error('Documento no encontrado');

    let finalData = doc.extractedData as any;
    if (corrections && Object.keys(corrections).length > 0) {
        finalData = { ...finalData, ...corrections };  // Merge corrections
    }

    return prisma.extractedDocument.update({
        where: { id: documentId },
        data: {
            isValidated: true,
            validatedById: userId,
            validatedAt: new Date(),
            corrections: corrections ? (corrections as any) : undefined,
            extractedData: finalData as any,    // Overwrite with corrected data
        },
    });
}
```

El flujo HITL opera así:

```
┌──────────────────────────────────────────────────────────────────┐
│  1. Gemini extrae: { totalAmount: 1234567, ...rest }             │
│     → extractedData = { totalAmount: 1234567, ... }              │
│     → isValidated = false                                        │
│     → confidence = 0.83                                          │
│                                                                   │
│  2. Operador revisa en UI y detecta error:                        │
│     "El monto real es $12.345.670, no $1.234.567"                │
│                                                                   │
│  3. PUT /validate con corrections: { totalAmount: 12345670 }     │
│     → corrections = { totalAmount: 12345670 }                    │
│     → extractedData = { ...original, totalAmount: 12345670 }     │
│     → isValidated = true                                         │
│     → validatedById = "user-abc"                                 │
│     → validatedAt = "2026-03-23T..."                             │
└──────────────────────────────────────────────────────────────────┘
```

Aspectos críticos del diseño HITL:

1. **`corrections` se almacena por separado** — Las correcciones se persisten en un campo `Json?` independiente, NO se borran. Esto permite auditar **qué cambió el humano** vs. **qué extrajo Gemini**. Es esencial para mejorar los prompts iterativamente: si el 40% de las correcciones son sobre `totalAmount`, indica que el prompt necesita mejores instrucciones de parsing numérico.

2. **`extractedData` se sobreescribe con el merge** — El `{ ...finalData, ...corrections }` aplica un spread que reemplaza los campos corregidos manteniendo el resto intacto. Si Gemini extrajo 12 campos correctamente y 1 incorrecto, solo el campo erróneo se modifica.

3. **`validatedById` establece responsabilidad** — El ID del usuario que validó queda registrado. En un contexto de auditoría tributaria (SII Chile), esto establece la cadena de custodia digital del documento.

### 3.7.3 Dashboard de Operaciones

El servicio expone un endpoint `GET /api/documents/processed/stats` que agrega métricas HITL:

```typescript
async getStats(userId: string) {
    const [total, completed, failed, validated, avgConfidence] = await Promise.all([
        prisma.extractedDocument.count({ where: { userId } }),
        prisma.extractedDocument.count({ where: { userId, status: 'COMPLETED' } }),
        prisma.extractedDocument.count({ where: { userId, status: 'FAILED' } }),
        prisma.extractedDocument.count({ where: { userId, isValidated: true } }),
        prisma.extractedDocument.aggregate({
            where: { userId, status: 'COMPLETED', confidence: { not: null } },
            _avg: { confidence: true },
        }),
    ]);

    return {
        total,
        completed,
        failed,
        validated,
        pendingValidation: completed - validated,    // ← KEY METRIC
        avgConfidence: Math.round(avgConfidence._avg.confidence * 100),
        byType: ...,
    };
}
```

La métrica `pendingValidation = completed - validated` es el KPI operativo más importante: indica cuántos documentos han sido procesados por Gemini pero **aún no han sido revisados por un humano**. En un entorno de producción, una alerta de Cloud Monitoring debería activarse si `pendingValidation > 50` para evitar acumulación de documentos sin validar.

---

## 3.8 Almacenamiento de Documentos: Google Cloud Storage

Los documentos originales se almacenan en Google Cloud Storage (bucket `booster2-documents`) via `document.service.ts`:

```typescript
const BUCKET_NAME = process.env.GCS_BUCKET_NAME || 'booster2-documents';
const storage = new Storage();
const bucket = storage.bucket(BUCKET_NAME);
```

La convención de naming en GCS es `{orderId}/{uuid}.{extension}`, generando URLs del tipo:

```
https://storage.googleapis.com/booster2-documents/order-abc123/d4e5f6.pdf
```

Para descarga segura, se generan **Signed URLs** con expiración de 1 hora:

```typescript
const [signedUrl] = await file.getSignedUrl({
    action: 'read',
    expires: Date.now() + 60 * 60 * 1000,    // 1 hora
});
```

Esto evita exponer los documentos con URLs públicas permanentes — requisito de seguridad para documentos tributarios y contractuales.

---

## 3.9 Tipos de Documentos Soportados

El enum `ProcessableDocType` define 6 tipos de documentos que DocuBooster puede procesar:

```
Tipo                    Descripción                                  Prompt Específico
───────────────────────────────────────────────────────────────────────────────────────
INVOICE                 Facturas comerciales chilenas (SII)           ✅ Sí (12 campos)
DISPATCH_GUIDE          Guías de despacho (obligatorio en Chile)      ✅ Sí (12 campos)
BILL_OF_LADING          Conocimientos de embarque (marítimo/aéreo)    ❌ Usa DEFAULT
CUSTOMS_DECLARATION     Declaraciones de aduana                       ❌ Usa DEFAULT
WAYBILL                 Cartas de porte                               ❌ Usa DEFAULT
OTHER                   Documentos no clasificados                    ❌ Usa DEFAULT
```

Los tipos sin prompt específico (`BILL_OF_LADING`, `CUSTOMS_DECLARATION`, `WAYBILL`) utilizan el prompt `DEFAULT` que extrae campos genéricos (`documentNumber`, `issueDate`, `parties`, `keyValues`, `summary`). Esto permite procesar cualquier documento logístico con una calidad baseline, mientras que las facturas y guías de despacho — los documentos más frecuentes en el transporte terrestre chileno — reciben extracción especializada.

---

*Fin del Capítulo 3. Todos los schemas Prisma, prompts de extracción, cálculos de confianza y flujos HITL fueron extraídos directamente del código fuente de `document-processor.service.ts`, `document-worker.service.ts`, `document_service.py` y `marketplace.prisma`.*
