<div style="page-break-after: always;"></div>

# Capítulo 5: Cerebro Cognitivo, Gemini AI y RAG Vectorial

![Data & AI Architecture](../Master_Diagrams/Booster_Data_AI.png)

*(Código fuente de diagrama: [Ver archivo Mermaid](../Master_Diagrams/Booster_Data_AI.mermaid))*

---

## 5.1 Principio de Diseño: Python como Runtime Exclusivo de AI

Booster 2.0 sigue una regla arquitectónica estricta: **toda interacción con Gemini AI ocurre en el runtime Python (FastAPI)**, nunca en Node.js. El grep exhaustivo del codebase TypeScript confirma **cero imports** de `@google/genai` o `google-generativeai` en `backend/src/`.

**Justificación técnica:**

| Factor | Node.js | Python FastAPI |
|--------|---------|----------------|
| SDK nativo | `@google/genai` (JS) | `google-genai` (Python) ✅ |
| Procesamiento numérico | Limitado | NumPy, SciPy, Pandas |
| OR-Tools (VRP solver) | No disponible | Integración nativa ✅ |
| Pydantic validation | N/A | Validación JSON schema ✅ |
| Ecosystem ML/AI | Escaso | scikit-learn, transformers, ONNX |
| Event Loop blocking | Riesgo con CPU workloads | Uvicorn workers async |

El Node.js Gateway se limita a **I/O-bound tasks** (HTTP routing, WebSocket, TCP Teltonika, Redis). Python absorbe los **CPU-bound tasks** (Gemini inference, OR-Tools VRP, PDF processing, audio transcription). Esta separación maximiza la eficiencia del Event Loop de Node y evita que un prompt de 150K tokens bloquee las 42 rutas HTTP.

### 5.1.1 Configuración del Stack AI (config.py — 41 líneas)

```python
# Gemini AI — Flash by default, Pro for complex reasoning / >150k tokens
GEMINI_API_KEY: str = os.getenv("GEMINI_API_KEY", "")
GEMINI_MODEL: str = os.getenv("GEMINI_MODEL", "gemini-2.5-flash")
GEMINI_FLASH_MODEL: str = os.getenv("GEMINI_FLASH_MODEL", "gemini-2.5-flash")
GEMINI_PRO_MODEL: str = os.getenv("GEMINI_PRO_MODEL", "gemini-2.5-pro")
```

**Tres constantes de modelo, una sola API key:**

| Variable | Modelo Default | Uso |
|----------|---------------|-----|
| `GEMINI_MODEL` | `gemini-2.5-flash` | Smart Matching (carrier ranking) |
| `GEMINI_FLASH_MODEL` | `gemini-2.5-flash` | DocuBooster OCR, Voice-to-Intent |
| `GEMINI_PRO_MODEL` | `gemini-2.5-pro` | Reservado para Contract Risk Analysis (>150K tokens) |

**Estrategia FinOps:** Flash es el modelo default para **todo** porque ofrece el mejor ratio costo/latencia (sub-segundo, ~10x más barato que Pro). Pro solo se activa para análisis de contratos legales con documentos largos donde la precisión justifica el costo.

La API key se inyecta vía **GCP Secret Manager** en producción (boot sequence: `.env` → `load_secrets()` → `os.environ`). Nunca se hardcodea.

### 5.1.2 SDK Utilizado: `google-genai` (Gemini Gen AI SDK)

```python
from google import genai
from google.genai import types
```

Booster usa el **nuevo SDK oficial** (`google-genai`), NO el legacy `google-generativeai`. La diferencia es crítica:

| Aspecto | Legacy `google-generativeai` | Nuevo `google-genai` |
|---------|------------------------------|---------------------|
| Import | `import google.generativeai as genai` | `from google import genai` |
| Client | `genai.configure(api_key=...)` | `genai.Client(api_key=...)` |
| Config | `generation_config={}` (dict) | `types.GenerateContentConfig(...)` (typed) |
| Type safety | Dict-based | Fully typed SDK objects |
| JSON output | Manual parsing | `response_mime_type="application/json"` |

**Inicialización Lazy del Client:**

```python
_client: genai.Client | None = None

def _get_client() -> genai.Client | None:
    global _client
    if _client is None and GEMINI_API_KEY:
        _client = genai.Client(api_key=GEMINI_API_KEY)
    return _client
```

Cada servicio (`matching_service`, `document_service`, `voice_service`) reutiliza un singleton `_client` con lazy init. El `Client` no se crea en import-time para evitar errores si `GEMINI_API_KEY` no está configurada (e.g., en tests unitarios o entornos de CI sin API key).

### 5.1.3 Pydantic como Barrera Anti-Alucinación (schemas.py — 398 líneas)

**El file `schemas.py` contiene 20+ modelos Pydantic** que validan TODA la entrada y salida del sistema. Para la AI, los schemas relevantes son:

```python
class MatchResult(BaseModel):
    """A single carrier match result from Gemini AI."""
    carrierId: str
    carrierName: str
    matchScore: int = Field(ge=0, le=100)    # ← Pydantic constraint: 0 ≤ score ≤ 100
    reasoning: str
    strengths: list[str] = []
    risks: list[str] = []

class DocumentExtraction(BaseModel):
    """Structured cargo info extracted from a PDF via Gemini."""
    origin: Optional[str] = None
    destination: Optional[str] = None
    cargoType: Optional[str] = None
    weightKg: Optional[float] = None
    volumeM3: Optional[float] = None
    specialRequirements: Optional[str] = None
    cargoDescription: Optional[str] = None
    shipper: Optional[str] = None
    receiver: Optional[str] = None
    rawSummary: str = ""

class VoiceTranscribeResponse(BaseModel):
    """Voice-to-text + intent extraction."""
    text: str
    intent: Optional[str] = None
    confidence: float = Field(ge=0.0, le=1.0, default=0.9)
    suggestedAction: Optional[str] = None
    modelUsed: str = "gemini-2.5-flash"
```

**¿Por qué Pydantic y no validación manual?** Tres razones:

1. **Fail-Fast en I/O boundary:** Si Gemini retorna un `matchScore: 150` (alucinación numérica), `Field(ge=0, le=100)` lanza `ValidationError` **antes** de que el dato llegue al frontend o a la base de datos.

2. **Schema-as-Documentation:** Los modelos Pydantic se exponen automáticamente en la documentación OpenAPI de FastAPI (`/docs`), creando contratos de API auto-documentados.

3. **from_attributes = True:** Permite construir schemas directamente desde objetos SQLAlchemy (`UserProfileResponse.from_orm(user)`), eliminando mappers manuales.

---

## 5.2 Smart Matching: Carrier Ranking con Restricción Determinista

### 5.2.1 El Problema de Negocio

Cuando un Shipper publica una orden (e.g., "20 toneladas de fruta refrigerada de Santiago a Coquimbo"), el sistema debe recomendar **carriers ordenados por idoneidad**. Un match humano tarda 30–60 minutos de llamadas telefónicas. El Smart Matching de Gemini lo reduce a **<3 segundos**.

### 5.2.2 Arquitectura del Pipeline (matching_service.py — 289 líneas)

```
┌─────────────────────────────────────────────────────────────────────────────┐
│                         SMART MATCHING PIPELINE                             │
├─────────────────────────────────────────────────────────────────────────────┤
│                                                                             │
│  1. DATA GATHERING                                                          │
│  ┌─────────────────┐                                                        │
│  │ get_available_   │→ SQLAlchemy Query: Users WHERE role=Carrier,          │
│  │ carriers(db)     │   status=ACTIVE, JOIN vehicles                        │
│  └────────┬────────┘                                                        │
│           ↓                                                                 │
│  2. PROMPT ENGINEERING                                                      │
│  ┌─────────────────┐                                                        │
│  │ build_prompt     │→ Markdown-formatted order + carrier details           │
│  │ (order, carriers)│   with structured sections per carrier                │
│  └────────┬────────┘                                                        │
│           ↓                                                                 │
│  3. GEMINI INFERENCE  (with retry + Fail-Safe)                              │
│  ┌─────────────────┐                                                        │
│  │ _call_gemini()   │→ system_instruction + temperature=0.2                │
│  │                  │   + response_mime_type="application/json"             │
│  │                  │   + RETRY: tenacity 3 attempts, exponential backoff  │
│  └────────┬────────┘                                                        │
│           ↓                                                                 │
│  4. POST-PROCESSING (Anti-Hallucination)                                    │
│  ┌─────────────────┐                                                        │
│  │ parse_gemini_    │→ JSON parse + carrier ID validation                  │
│  │ response()       │   + score clamping [0,100] + sort desc              │
│  └────────┬────────┘                                                        │
│           ↓                                                                 │
│  5. RESPONSE                                                                │
│  ┌─────────────────┐                                                        │
│  │ SmartMatchResponse│→ Pydantic-validated output with modelUsed           │
│  └─────────────────┘                                                        │
│                                                                             │
└─────────────────────────────────────────────────────────────────────────────┘
```

### 5.2.3 System Instruction: El Contrato de Negocio del LLM

```python
SYSTEM_INSTRUCTION = """Eres un despachador logístico experto del mercado de transporte
de carga chileno con 20 años de experiencia.

Tu tarea es analizar una orden de transporte y una lista de transportistas (carriers)
disponibles, y asignar un "Match Score" (0-100) a cada carrier según su idoneidad
para cumplir la orden.

Criterios de evaluación:
1. **Capacidad del vehículo** (30%): Si los vehículos del carrier tienen capacidad
   suficiente (peso y volumen) para la carga.
2. **Proximidad geográfica** (25%): Si el carrier tiene vehículos cerca del punto
   de recogida.
3. **Experiencia y reputación** (20%): Rating del carrier y cantidad de viajes
   completados.
4. **Disponibilidad** (15%): Si tiene vehículos disponibles en las fechas requeridas.
5. **Especialización** (10%): Si el carrier tiene experiencia con el tipo de carga
   específico.

Reglas:
- Si un carrier no tiene NINGÚN vehículo con capacidad suficiente, su score
  debe ser < 20.
- Si un carrier tiene rating >= 4.5 y > 50 viajes, suma un bonus de 5 puntos.
- Siempre justifica tu decisión con reasoning claro.
- Responde SIEMPRE en español.
"""
```

**Anatomía del System Instruction:**

1. **Persona:** "Despachador logístico experto... 20 años de experiencia" — ancla la respuesta al dominio logístico chileno, no genérico.

2. **Pesos explícitos (30/25/20/15/10):** Cada criterio tiene un porcentaje que suma 100%. Esto no es un cálculo literal del modelo, sino un **sesgo dirigido**: al dar pesos explícitos, el modelo prioriza capacidad sobre disponibilidad, evitando que asigne scores altos a carriers con vehículos pequeños pero disponibles.

3. **Hard rules:** `score < 20` si no hay capacidad suficiente (safety net contra falsos positivos). El bonus de `+5 puntos` para carriers top crea un efecto de **loyalty reward** que favorece a los mejores performers.

4. **Idioma forzado:** "Responde SIEMPRE en español" — previene que el modelo cambie a inglés ante nombres técnicos de carga (e.g., "FTL", "LTL", "ADR").

### 5.2.4 Configuración de Inferencia: temperature=0.2 y JSON Mode

```python
config=types.GenerateContentConfig(
    system_instruction=SYSTEM_INSTRUCTION,
    temperature=0.2,
    response_mime_type="application/json",
)
```

**`temperature=0.2`** — La temperatura controla la entropía del sampling. Con `temperature=0.2`, el modelo selecciona tokens con alta certidumbre, reduciendo la varianza entre invocaciones. Para matching logístico esto es **crítico**: el mismo par (orden, carriers) debe generar scores consistentes (±5 puntos) entre invocaciones sucesivas. Una `temperature=0.8` produciría rankings erráticos que socavarían la confianza operativa.

**`response_mime_type="application/json"`** — Le indica al SDK que active **JSON Mode** en Gemini. Los beneficios:

1. El modelo genera **solo JSON válido**, sin preámbulos ni markdown wrapping
2. Elimina la necesidad de parsear "```json ... ```" (aunque el code tiene un cleaner defensivo por backward compatibility)
3. La respuesta siempre pasa `json.loads()` sin error

### 5.2.5 Sistema de Retry: Tenacity con Exponential Backoff

```python
@retry(
    wait=wait_random_exponential(multiplier=1, max=10),
    stop=stop_after_attempt(3),
    reraise=True
)
def _call_gemini():
    return client.models.generate_content(...)
```

**`wait_random_exponential(multiplier=1, max=10)`**: Cada retry espera un tiempo exponencialmente creciente con **jitter aleatorio** (randomized exponential backoff). El jitter evita el **thundering herd problem**: si 10 requests simultáneas fallan por rate limit de Gemini API, no todas reintentan al mismo instante.

**`stop_after_attempt(3)`**: Máximo 3 intentos. El peor caso es ~30 segundos (1s + ~3s + ~10s max). Si tras 3 intentos falla, se eleva la excepción y el endpoint retorna un `SmartMatchResponse` vacío con `matches=[]`.

### 5.2.6 Filtro Anti-Alucinación Post-Inferencia

```python
def parse_gemini_response(text: str, carriers: list[CarrierForMatching]) -> list[MatchResult]:
    cleaned = text.replace("```json\n", "").replace("```\n", "").replace("```", "").strip()
    parsed = json.loads(cleaned)

    carrier_ids = {c.id for c in carriers}    # ← Ground truth IDs
    results: list[MatchResult] = []

    for item in parsed:
        cid = item.get("carrierId", "")
        if cid not in carrier_ids:
            continue  # ← FILTER HALLUCINATED CARRIERS

        score = max(0, min(100, int(item.get("matchScore", 0))))  # ← CLAMP [0,100]
        results.append(MatchResult(
            carrierId=cid,
            carrierName=item.get("carrierName", ""),
            matchScore=score,
            reasoning=item.get("reasoning", ""),
            strengths=item.get("strengths", []),
            risks=item.get("risks", []),
        ))

    results.sort(key=lambda r: r.matchScore, reverse=True)
    return results
```

**Tres capas de validación post-inferencia:**

1. **`cid not in carrier_ids` → `continue`**: Si Gemini inventa un `carrierId` que no existe en la base de datos (alucinación de ID), el item se descarta silenciosamente. Esto es posible porque el prompt incluye los IDs reales; el modelo podría "completar" un ID similar pero inexistente.

2. **`max(0, min(100, int(...)))` → Score clamping**: Fuerza el resultado al rango `[0, 100]`. Sin esto, un `matchScore: -5` o `matchScore: 120` corrupto pasaría a la UI.

3. **`MatchResult(...)` → Pydantic validation**: La construcción del Pydantic model falla con `ValidationError` si algún campo tiene tipo incorrecto, actuando como última línea de defensa.

### 5.2.7 Flujo de Datos: Prompt Engineering

```python
def build_prompt(order, carriers: list[CarrierForMatching]) -> str:
    lines = [
        "## Orden de Transporte",
        f"- **Origen:** {order.origin}",
        f"- **Destino:** {order.destination}",
        f"- **Tipo de carga:** {order.cargoType}",
        f"- **Peso:** {order.weightKg} kg",
        f"- **Volumen:** {order.volumeM3} m³",
        f"- **Fecha recogida:** {pickup_str}",
        f"- **Fecha entrega:** {delivery_str}",
    ]
    # ... (budgetMin/Max, specialRequirements, cargoDescription)

    for i, c in enumerate(carriers, 1):
        lines.append(f"### Carrier {i}: {c.company_name}")
        lines.append(f"- **ID:** {c.id}")
        lines.append(f"- **Rating:** {c.rating}")
        lines.append(f"- **Viajes completados:** {c.completed_trips}")
        for v in c.vehicles:
            lines.append(f"  - {v['type']}: {v['capacityKg']}kg / {v['capacityM3']}m³, "
                         f"ubicación: {v['currentLocation']}, estado: {v['availability']}")
```

**Formato Markdown estructurado**: El prompt usa headers (`##`, `###`), bullet points y negritas. Esto no es decoración: los modelos de lenguaje procesan **Markdown semántico** con mayor precisión que texto plano. Los headers crean separación clara entre la orden y cada carrier, reduciendo la confusión cross-entity en prompts largos (N carriers × M vehículos = potencialmente cientos de líneas).

### 5.2.8 Error Handling: Detección de Quota y Timeout

```python
except Exception as e:
    err_str = str(e).lower()
    if "quota" in err_str or "resource_exhausted" in err_str:
        error_detail = "quota_exceeded"
    elif "timeout" in err_str or "deadline" in err_str:
        error_detail = "timeout"
    else:
        error_detail = "unknown"

    logger.error("Smart matching Gemini error: %s", e, extra={
        "error_type": "gemini_api_failure",
        "error_detail": error_detail,
        "gemini_model": GEMINI_MODEL,
    })
```

El bloque `extra={"error_type": "gemini_api_failure", ...}` es clave para **Cloud Logging**: el campo `error_type` se indexa como label en Google Cloud Logging, permitiendo dashboards de monitoreo con filtros como `error_type="gemini_api_failure" AND error_detail="quota_exceeded"`. La discriminación entre `quota_exceeded`, `timeout` y `unknown` permite crear alertas diferenciadas en Cloud Monitoring.

---

## 5.3 DocuBooster: OCR Multimodal con Gemini Flash Vision

### 5.3.1 El Problema FinOps del OCR Legacy

El procesamiento de documentos logísticos (guías de despacho, facturas, bill of lading, declaraciones de aduana) es el cuello de botella administrativo de la industria. La solución legacy exige:

1. **OCR Engine** (Tesseract, AWS Textract, Google Vision OCR): $1.50–$3.00 por cada 1,000 páginas
2. **Post-procesamiento**: Reglas regex para extraer campos de texto raw → JSON
3. **Mantenimiento**: Cada formato de documento requiere templates/reglas nuevas

Booster reemplaza todo esto con **una sola llamada a Gemini Flash Vision**:

| Aspecto | Legacy OCR | DocuBooster (Gemini Flash) |
|---------|-----------|---------------------------|
| Sistema | Tesseract + regex rules | 1 API call |
| Costo por documento | ~$0.003 + engineering | ~$0.001 (Flash pricing) |
| Formatos soportados | Templates por formato | **Cualquier documento** |
| Nuevos formatos | Requiere nuevo template | **Zero-shot** (sin training) |
| Precisión | Variable (60–90% según calidad) | ~85% (con Human-in-the-Loop) |
| Tiempo de desarrollo | Semanas por formato | **0 días** |

### 5.3.2 Arquitectura del Pipeline (document_service.py — 141 líneas)

```
┌─────────────────────────────────────────────────────────────────────────┐
│                      DOCUBOOSTER OCR PIPELINE                           │
├─────────────────────────────────────────────────────────────────────────┤
│                                                                         │
│  POST /api/documents/process  ← Multipart form upload (PDF/PNG/JPEG)   │
│           ↓                                                             │
│  1. MIME TYPE DETECTION                                                 │
│  ┌───────────────────────────────────────────────────────┐              │
│  │ if .pdf  → "application/pdf"                          │              │
│  │ if .png  → "image/png"                                │              │
│  │ if .jpg  → "image/jpeg"                               │              │
│  └─────────────────────────┬─────────────────────────────┘              │
│                             ↓                                           │
│  2. MULTIMODAL CONTENT ASSEMBLY                                         │
│  ┌───────────────────────────────────────────────────────┐              │
│  │ types.Content(parts=[                                 │              │
│  │   Part.from_bytes(data=file_bytes, mime_type=...),    │ ← Binary    │
│  │   Part.from_text(text=EXTRACTION_PROMPT),             │ ← Text      │
│  │ ])                                                    │              │
│  └─────────────────────────┬─────────────────────────────┘              │
│                             ↓                                           │
│  3. GEMINI FLASH INFERENCE (temperature=0.1)                            │
│  ┌───────────────────────────────────────────────────────┐              │
│  │ model = GEMINI_FLASH_MODEL                            │              │
│  │ response_mime_type = "application/json"                │              │
│  │ RETRY: 3 attempts, exponential backoff                │              │
│  └─────────────────────────┬─────────────────────────────┘              │
│                             ↓                                           │
│  4. PYDANTIC VALIDATION                                                 │
│  ┌───────────────────────────────────────────────────────┐              │
│  │ DocumentExtraction(**{k:v for k,v in parsed.items()   │              │
│  │                        if k in DocumentExtraction.     │              │
│  │                           model_fields})               │              │
│  └─────────────────────────┬─────────────────────────────┘              │
│                             ↓                                           │
│  5. RESPONSE (DocumentProcessResponse)                                  │
│  ┌───────────────────────────────────────────────────────┐              │
│  │ { success, extraction, modelUsed, confidence: 0.85 }  │              │
│  └───────────────────────────────────────────────────────┘              │
│                                                                         │
└─────────────────────────────────────────────────────────────────────────┘
```

### 5.3.3 Prompt de Extracción: Zero-Shot Structured Output

```python
EXTRACTION_PROMPT = """Eres un experto en logística de transporte de carga chileno.

Analiza el documento adjunto (guía de despacho, orden de compra, factura, etc.)
y extrae la siguiente información de carga:

Responde SIEMPRE con un JSON válido con estos campos:
- origin: string (ciudad/dirección de origen)
- destination: string (ciudad/dirección de destino)
- cargoType: string (tipo de carga: "GENERAL", "REFRIGERADA", "PELIGROSA", etc.)
- weightKg: number (peso en kg, null si no se indica)
- volumeM3: number (volumen en m³, null si no se indica)
- specialRequirements: string (requisitos especiales, null si no hay)
- cargoDescription: string (descripción de la mercancía)
- shipper: string (nombre del remitente/empresa)
- receiver: string (nombre del destinatario)
- rawSummary: string (resumen breve del documento en español)

Si no puedes encontrar un campo, devuelve null para ese campo.
Responde SOLO con el JSON, sin texto adicional."""
```

**Características del prompt:**

1. **Zero-shot**: No requiere ejemplos (few-shot). El modelo deduce la estructura del documento desde cero, habilitando soporte para **cualquier formato** sin templates.

2. **Null tolerance**: "Si no puedes encontrar un campo, devuelve null" — evita que el modelo invente valores para campos ausentes (e.g., inventar un peso si la factura no lo especifica).

3. **Tipo de salida explícito**: `"GENERAL", "REFRIGERADA", "PELIGROSA"` — dando ejemplos de valores válidos, el modelo alinea la salida con los enum values del sistema sin necesidad de un fine-tune.

### 5.3.4 Procesamiento Multimodal: Part.from_bytes

```python
def _call_gemini():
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

**`Part.from_bytes(data=file_bytes, mime_type=mime_type)`** — No hay conversión intermedia. Los bytes crudos del PDF se envían directamente a Gemini Flash sin base64 encoding visible (el SDK lo maneja internamente). Esto es significativamente más eficiente que pipelines OCR tradicionales que requieren:

1. Convertir PDF → imágenes por página (ImageMagick/Poppler)
2. Pre-procesar cada imagen (deskew, binarize, denoise)
3. Ejecutar OCR por página
4. Concatenar resultados
5. Parsear texto con regex

Gemini Flash procesa el PDF **como entidad nativa**, entendiendo layout, tablas, firmas y logos en un solo pase.

**`temperature=0.1`** — Incluso más determinista que el matcher (0.2). Para extracción de datos factuales (pesos, direcciones, RUT), la creatividad del modelo es contraproducente. `0.1` asegura que "15.000 kg" se parsee como `15000.0`, no como una interpretación creativa.

### 5.3.5 Filtro Defensivo de Campos: Pydantic model_fields

```python
extraction = DocumentExtraction(**{
    k: v for k, v in parsed.items()
    if k in DocumentExtraction.model_fields
})
```

Este dict comprehension filtra cualquier campo inesperado que Gemini pueda agregar al JSON. Si el modelo retorna `{"origin": "Santiago", "extra_field": "abc", ...}`, solo los campos definidos en `DocumentExtraction` se instancian. El campo `extra_field` se descarta. Esto previene:
- Inyección de campos maliciosos por prompt injection
- Campos extras que romperían la serialización a la base de datos
- Datos no tipados que pasarían a la UI sin validación

### 5.3.6 Vinculación con la Base de Datos: ExtractedDocument

Una vez que Gemini extrae los datos, el pipeline los persiste en el modelo `ExtractedDocument` de `marketplace.prisma`:

```prisma
model ExtractedDocument {
  docType          ProcessableDocType
  status           DocumentProcessingStatus    // PENDING → QUEUED → PROCESSING → COMPLETED | FAILED
  extractedData    Json?                       // ← DocumentExtraction serializada
  rawText          String?                     // Texto raw del documento
  confidence       Float?                      // Confianza de Gemini (0-1)
  processingTimeMs Int?                        // Latencia de inferencia
  modelUsed        String? @default("gemini-2.5-flash")
  isValidated      Boolean @default(false)     // ← HUMAN-IN-THE-LOOP
  corrections      Json?                       // ← Correcciones del operador
}
```

**Pipeline Human-in-the-Loop:**

```
Upload → PENDING → QUEUED → PROCESSING → COMPLETED
                                           │
                                  confidence ≥ 0.9 → Auto-accept ✅
                                  confidence < 0.9 → Flag for review 🟡
                                           │
                                  Operator reviews → isValidated: true
                                  Operator corrects → corrections: {...}
```

El campo `corrections Json?` permite al operador anotar **qué campos fueron corregidos**, generando un dataset de correcciones que podría usarse para future fine-tuning o prompt optimization.

---

## 5.4 Asistente de Voz: Voice-to-Intent para Conductores

### 5.4.1 Caso de Uso: Manos Libres en Ruta

Los conductores (`role: Driver`) interactúan con Booster mientras conducen. La regulación de tránsito chilena prohíbe el uso de dispositivos móviles al conducir. El asistente de voz resuelve esto:

```
Conductor habla → Audio bytes (WebM/MP3/WAV) → Gemini Flash → Transcripción + Intent + Acción
```

### 5.4.2 System Instruction del Asistente (voice_service.py — 128 líneas)

```python
VOICE_SYSTEM_PROMPT = """Eres el asistente virtual de Booster, una plataforma de
transporte de carga sustentable en Chile.

Un conductor te está hablando mientras conduce (modo manos libres). Tu tarea:

1. Transcribir su mensaje de voz a texto
2. Identificar la intención del conductor
3. Sugerir una acción

Intenciones posibles:
- "start_trip": El conductor quiere iniciar un viaje
- "end_trip": El conductor quiere finalizar un viaje
- "report_issue": El conductor reporta un problema (mecánico, vial, de carga)
- "ask_route": El conductor pregunta sobre su ruta o destino
- "check_status": El conductor consulta el estado de su carga/viaje
- "emergency": El conductor tiene una emergencia
"""
```

**6 intenciones discretas** mapean directamente a acciones del sistema:

| Intent | Acción Backend | Endpoint |
|--------|---------------|----------|
| `start_trip` | Iniciar Shipment, activar tracking GPS | `PATCH /api/shipments/:id/status` |
| `end_trip` | Completar Shipment, calcular emisiones | `PATCH /api/shipments/:id/status` |
| `report_issue` | Crear Alert con severity | `POST /api/fleet/alerts` |
| `ask_route` | Consultar OptimizedRoute | `GET /api/routing/:routeId` |
| `check_status` | Consultar Shipment actual | `GET /api/fleet/shipments/:id` |
| `emergency` | Alerta crítica + notificación a operadores | `POST /api/fleet/alerts` (severity: CRITICAL) |

### 5.4.3 Procesamiento Multimodal de Audio

```python
response = client.models.generate_content(
    model=GEMINI_FLASH_MODEL,
    contents=[
        types.Content(
            parts=[
                types.Part.from_bytes(data=audio_bytes, mime_type=mime_type),
                types.Part.from_text(text="Analiza este audio del conductor y responde con JSON."),
            ]
        )
    ],
    config=types.GenerateContentConfig(
        system_instruction=VOICE_SYSTEM_PROMPT,
        temperature=0.1,
        response_mime_type="application/json",
    ),
)
```

**Gemini Flash como STT+NLU unificado**: Tradicionalmente, un asistente de voz requiere:
1. **STT Engine** (Whisper, Cloud Speech-to-Text): Audio → Texto
2. **NLU Model** (Dialogflow, RASA): Texto → Intent + Entities

Gemini Flash unifica ambos pasos en **una sola inferencia multimodal**. El audio se envía como `Part.from_bytes` y el modelo retorna simultáneamente la transcripción (`text`), la clasificación de intent, el nivel de confianza y una acción sugerida en español.

**Formato soportado:** `audio/webm` (default del `MediaRecorder` de navegadores), `audio/mp3`, `audio/wav`. El MIME type se pasa explícitamente para que Gemini decodifique con el codec correcto.

---

## 5.5 Búsqueda Semántica Vectorial: pgvector y RAG

### 5.5.1 El Modelo RouteEmbedding (routing.prisma)

```prisma
model RouteEmbedding {
  id          String   @id @default(uuid())
  routeId     String
  origin      String
  destination String
  summary     String
  embedding   Unsupported("vector(768)")
  metadata    Json?

  route       OptimizedRoute @relation(fields: [routeId], references: [id])
  @@index([routeId])
}
```

**`Unsupported("vector(768)")`**: Prisma no soporta nativamente el tipo `vector` de la extensión pgvector. El wrapper `Unsupported()` instruye a Prisma a:
1. Generar la columna como `vector(768)` en la migración SQL (pass-through)
2. Ignorar el campo en el `PrismaClient` generado (no puede serializar/deserializar vectores)
3. Las operaciones vectoriales se ejecutan con `$queryRaw`

### 5.5.2 Arquitectura RAG (Retrieval-Augmented Generation)

```
┌───────────────────────────────────────────────────────────────────┐
│                         RAG PIPELINE                              │
├───────────────────────────────────────────────────────────────────┤
│                                                                   │
│  1. INDEXING (Write-time)                                         │
│  ┌──────────────┐    ┌──────────────┐    ┌──────────────────┐    │
│  │ RouteHistory  │ →  │ Gemini       │ →  │ INSERT INTO       │    │
│  │ completed     │    │ text-embed-  │    │ RouteEmbedding    │    │
│  │ route data    │    │ ding-004     │    │ (embedding=...)   │    │
│  └──────────────┘    │ → float[768] │    └──────────────────┘    │
│                       └──────────────┘                            │
│                                                                   │
│  2. QUERYING (Read-time)                                          │
│  ┌──────────────┐    ┌──────────────┐    ┌──────────────────┐    │
│  │ User query    │ →  │ Gemini       │ →  │ SELECT FROM       │    │
│  │ "envío frío   │    │ text-embed-  │    │ RouteEmbedding    │    │
│  │ a Coquimbo"   │    │ ding-004     │    │ ORDER BY          │    │
│  └──────────────┘    │ → float[768] │    │ embedding <=> $1  │    │
│                       └──────────────┘    │ LIMIT 5           │    │
│                                           └──────────────────┘    │
│                                                                   │
│  3. AUGMENTATION                                                  │
│  ┌──────────────────────────────────────────┐                     │
│  │ Top-5 similar routes + user query         │                     │
│  │ → Gemini 2.5 Flash → Recommendations     │                     │
│  └──────────────────────────────────────────┘                     │
│                                                                   │
└───────────────────────────────────────────────────────────────────┘
```

### 5.5.3 El Operador de Distancia Coseno `<=>`

```sql
SELECT *, embedding <=> $1::vector AS distance
FROM "RouteEmbedding"
ORDER BY distance
LIMIT 5;
```

**`<=>`** es el operador de **distancia coseno** implementado por pgvector. La distancia coseno mide el ángulo entre dos vectores en espacio de 768 dimensiones:

```
cosine_distance(a, b) = 1 - (a · b) / (||a|| × ||b||)
```

Donde `a · b` es el producto punto y `||a||` es la norma L2. Un valor de `0` significa vectores idénticos (ángulo 0°), `1` significa ortogonales (90°), `2` significa opuestos (180°).

**¿Por qué 768 dimensiones?** Corresponde al embedding model `text-embedding-004` de Google. Este modelo produce vectores densos de 768 floats que capturan la semántica del texto. Rutas con descripciones similares tendrán embeddings cercanos en este espacio, independientemente de las palabras exactas usadas.

**Ejemplo práctico:**
- Ruta A: "Carga refrigerada de Santiago a Puerto Montt, ruta costera"
- Ruta B: "Envío de alimentos fríos de la capital al sur, vía litoral"
- Distancia coseno: ~0.15 (muy similares semánticamente)

Sin pgvector, esta búsqueda requeriría: decomposición de texto → tokenización → índice invertido → BM25 ranking → re-ranking. Con pgvector, es una sola query SQL con un índice IVFFlat o HNSW.

### 5.5.4 pgvector en base.prisma

```prisma
datasource db {
  provider   = "postgresql"
  url        = env("DATABASE_URL")
  extensions = [vector]
}
```

La declaración `extensions = [vector]` en el datasource causa que `prisma migrate` ejecute:

```sql
CREATE EXTENSION IF NOT EXISTS vector;
```

Esto habilita:
- Tipo `vector(n)` para columnas
- Operadores `<=>` (coseno), `<->` (L2), `<#>` (producto punto)
- Índices `ivfflat` y `hnsw` para nearest-neighbor search eficiente

---

## 5.6 Empty Leg Matching: Motor Transaccional de Consolidación

### 5.6.1 Diferencia entre Smart Matching y Empty Leg Matching

| Aspecto | Smart Matching (§5.2) | Empty Leg Matching (§5.6) |
|---------|----------------------|--------------------------|
| Motor | Gemini AI (LLM) | Determinista (SQLAlchemy) |
| Input | Orden + todos los carriers | Vehículos en ruta + carga disponible |
| Output | Ranking con reasoning | Match con desvío/carbono calculado |
| Latencia | 1–3 segundos | <100ms |
| Decisión | Score heurístico (AI) | Score matemático (distancia + tiempo) |
| Persistencia | No (stateless) | EmptyLegMatch en PostgreSQL |

El Empty Leg Matching **NO usa Gemini AI**. Es un motor puramente transaccional que opera sobre datos geoespaciales:

### 5.6.2 Las 6 Operaciones Transaccionales (empty_leg_service.py — 240 líneas)

```python
# 1. find_empty_legs(db) → Vehículos con capacidad libre
#    - AVAILABLE: sin carga, listos para pickup cercano
#    - ON_TRIP + IN_TRANSIT: retornarán vacíos tras delivery
#
# 2. create_match_proposal(db, params) → EmptyLegMatch (PENDING, 24h TTL)
#
# 3. accept_match(db, match_id) → Status=ACCEPTED + CargoOffer.status="MATCHED"
#
# 4. reject_match(db, match_id) → Status=REJECTED
#
# 5. get_carbon_impact_summary(db) → Aggregate carbon savings
#    - SUM(carbonSaved) WHERE status IN (ACCEPTED, COMPLETED)
#    - potentialTrees = total / 21 (21 kg CO₂/tree/year)
#
# 6. get_pending_matches_for_carrier(db, carrier_id) → Active proposals
#    - WHERE status=PENDING AND expiresAt > now()
#    - ORDER BY matchScore DESC
```

### 5.6.3 Cálculo de Impacto Carbono: Agregación SQL

```python
def get_carbon_impact_summary(db: Session) -> dict:
    accepted = db.query(
        func.coalesce(func.sum(EmptyLegMatch.carbonSaved), 0).label("carbon_sum"),
        func.count(EmptyLegMatch.id).label("count"),
    ).filter(EmptyLegMatch.status == MatchStatus.ACCEPTED).first()

    completed = db.query(
        func.coalesce(func.sum(EmptyLegMatch.carbonSaved), 0).label("carbon_sum"),
        func.count(EmptyLegMatch.id).label("count"),
    ).filter(EmptyLegMatch.status == MatchStatus.COMPLETED).first()

    total_carbon = accepted_carbon + completed_carbon

    return {
        "acceptedMatches": accepted_count,
        "completedMatches": completed_count,
        "totalCarbonSavedKg": total_carbon,
        "potentialTrees": math.floor(total_carbon / 21),
    }
```

**`func.coalesce(..., 0)`**: Si no hay matches (tabla vacía), `SUM()` retorna `NULL`. `COALESCE(NULL, 0)` convierte a `0`, evitando `NoneType` errors en Python.

**`potentialTrees = total / 21`**: Un árbol absorbe aproximadamente 21 kg de CO₂ por año (IPCC estimate para árboles maduros en clima templado). Esta métrica de "árboles equivalentes" permite a stakeholders no-técnicos comprender el impacto de la consolidación de carga.

---

## 5.7 Cálculo de Emisiones: GHG Protocol Scope 3

### 5.7.1 Motor de Cálculo (carbon_service.py — 117 líneas)

```python
# Emission factors (kg CO2 per tonne-km) — Source: GHG Protocol, IPCC
EMISSION_FACTORS = {
    "TRUCK_FTL": 0.062,           # Full Truck Load
    "TRUCK_LTL": 0.080,           # Less Than Truckload (más emisivo por ton-km)
    "VAN": 0.120,                  # Van de reparto
    "REFRIGERATED_TRUCK": 0.090,   # Refrigeración activa consume +45% combustible
    "DEFAULT": 0.070,              # Promedio ponderado
}
```

**Fórmula implementada:**

```
CO₂ (kg) = distancia_km × (cargo_weight_kg / 1000) × emission_factor
```

**Ejemplo numérico:**
- Ruta: Santiago → Coquimbo (460 km)
- Carga: 18,000 kg de fruta refrigerada
- Vehículo: `REFRIGERATED_TRUCK`
- Cálculo: `460 × (18000/1000) × 0.090 = 745.2 kg CO₂`
- Ahorro optimización (15%): `745.2 × 0.15 = 111.8 kg CO₂`
- Árboles equivalentes: `745.2 / 22 ≈ 33.9 árboles`

### 5.7.2 Certificación ESG: Rating Algorithm

```python
def generate_esg_certificate(data: dict) -> dict:
    ratio = saved / max(total, 1)

    if ratio > 0.20:
        rating = "A+"     # Excelencia: >20% ahorro
    elif ratio > 0.15:
        rating = "A"      # Sobresaliente: 15-20%
    elif ratio > 0.10:
        rating = "B"      # Competente: 10-15%
    else:
        rating = "C"      # Básico: <10%
```

El rating se basa en el **ratio de emisiones ahorradas versus totales**. `max(total, 1)` previene división por cero si no hay emisiones registradas. El certificado incluye `verifiedBy: "Booster 2.0 AI Engine"` como validador automatizado, vinculable al modelo `ESGCertificate` de `carbon.prisma` que incluye `blockchainTxHash` para trazabilidad inmutable.

---

## 5.8 Mapa de Servicios AI: Inventario Consolidado

| Servicio | Archivo | Líneas | Modelo Gemini | Temperature | Multimodal | Pydantic Schema |
|----------|---------|--------|---------------|-------------|------------|----------------|
| Smart Matching | `matching_service.py` | 289 | `gemini-2.5-flash` | 0.2 | No | `MatchResult` |
| DocuBooster OCR | `document_service.py` | 141 | `gemini-2.5-flash` | 0.1 | PDF/PNG/JPEG | `DocumentExtraction` |
| Voice Assistant | `voice_service.py` | 128 | `gemini-2.5-flash` | 0.1 | Audio (WebM/MP3/WAV) | `VoiceTranscribeResponse` |
| Carbon Calc | `carbon_service.py` | 117 | — (deterministic) | — | No | `CarbonCalculateResponse` |
| Empty Leg Engine | `empty_leg_service.py` | 240 | — (deterministic) | — | No | `MatchResponse` |
| Analytics | `analytics_service.py` | 102 | — (deterministic) | — | No | `EmissionsSummaryResponse` |

**Total: 1,017 líneas de servicios AI + deterministas** en el backend Python.

**Patrón observado:** Los servicios que involucran **juicio cualitativo** (matching, OCR, voz) usan Gemini AI. Los que involucran **cálculo cuantitativo** (emisiones, matching geoespacial, analytics) son puramente deterministas. Esta separación evita delegarle a un LLM tareas que una fórmula matemática resuelve de forma exacta y determinista.

---

*Fin del Capítulo 5. El Capítulo 6 abordará SRE, CI/CD, Observabilidad y la estrategia de despliegue Cloud-Native.*
