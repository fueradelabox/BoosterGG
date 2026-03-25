<div style="page-break-after: always;"></div>

# Capítulo 1: Arquitectura Multi-Runtime y Ecosistema Gemini AI

---

## 1.1 Introducción: La Decisión Arquitectónica Fundacional

Booster 2.0 ejecuta su capa de Inteligencia Artificial sobre una arquitectura **Multi-Runtime heterogénea** que combina dos entornos de ejecución completamente independientes — **Node.js 22 (TypeScript)** y **Python 3.14 (FastAPI)** — conectados mediante comunicación interna HTTP/2 dentro de la VPC de Google Cloud Platform. Ambos runtimes consumen los modelos Gemini de Google DeepMind a través de los **SDKs unificados de nueva generación** (`@google/genai` para Node.js y `google-genai` para Python), eliminando por completo la dependencia de wrappers históricos como `@google-ai/generativelanguage` o el paquete legacy `google-generativeai`.

Esta decisión de diseño no es incidental: obedece a un principio de **eliminación de capas de abstracción innecesarias** que impactan directamente en la latencia de las operaciones de inferencia en producción.

---

## 1.2 Integración Dual de SDKs: Eliminación Deliberada de Wrappers

### 1.2.1 La Anti-Patrón de las Capas de Orquestación

Frameworks como **LangChain**, **LlamaIndex** o **Semantic Kernel** son herramientas pedagógicamente valiosas y útiles en entornos de prototipado rápido. Sin embargo, en un sistema de producción con requisitos de latencia p99 < 3 segundos para matching logístico en tiempo real, introducen costos ocultos que son inaceptables:

| Capa | Overhead Típico | Impacto en Booster |
|------|:---:|---|
| LangChain `BaseLLM` abstraction | +40-80ms serialización/deserialización por llamada | Cada ciclo de matching multiplica este costo por N carriers evaluados |
| LangChain Chain orchestration | +15-25ms por eslabón de cadena | Incompatible con el objetivo de respuesta sub-segundo en OCR |
| Callback handlers y tracing | +10-20ms instrumentación | Booster ya exporta métricas directamente a BigQuery (ver `insertGeminiLog()`) |
| Dependencia transitiva | ~120+ sub-paquetes npm adicionales | Superficie de ataque de supply-chain inaceptable para ADR-006 |

**La decisión arquitectónica:** Booster 2.0 invoca directamente las APIs de Gemini mediante los SDKs oficiales sin ninguna capa intermedia. Cada servicio instancia su propio cliente `GoogleGenAI` (Node.js) o `genai.Client` (Python) con inicialización lazy y acceso directo al método `ai.models.generateContent()`.

### 1.2.2 Node.js Runtime: 8 Servicios, 1 SDK

El runtime principal del backend (Express/TypeScript, desplegado en Cloud Run `southamerica-west1`) integra el paquete `@google/genai` **v1.34.0** en exactamente **ocho servicios** de producción:

```
Servicio                              Modelo Default           Función AI
─────────────────────────────────────────────────────────────────────────────
gemini.service.ts                     gemini-2.5-flash         Generación de texto, Route Optimization (RAG)
embedding.service.ts                  text-embedding-004       Generación de vectores 768-dim, Similarity Search
ai-assistant.service.ts               gemini-2.5-flash         NLQ (Natural Language Query) sobre datos operativos
document-processor.service.ts         gemini-1.5-flash         OCR Multimodal (Vision) de documentos logísticos
contract.service.ts                   gemini-2.5-flash         Contract Copilot — análisis de riesgo contractual
ai-agent.service.ts                   gemini-2.5-flash         Multi-Agent Orchestrator (Function Calling)
operations-assistant.controller.ts    gemini-2.5-flash         Operations Assistant con Tool Declarations
session-store.service.ts              (no genera — almacena)   Persistencia de historial conversacional (Content[])
```

El patrón de inicialización es idéntico en cada servicio y sigue una disciplina de **lazy instantiation con fail-safe**:

```typescript
// gemini.service.ts — Líneas 12-22
const GEMINI_API_KEY = process.env.GEMINI_API_KEY || "";
const GEMINI_TEXT_MODEL = process.env.GEMINI_MODEL || "gemini-2.5-flash";

if (!GEMINI_API_KEY) {
    console.error("⚠️ WARNING: GEMINI_API_KEY is not configured. Gemini endpoints will not work.");
}

const ai = GEMINI_API_KEY ? new GoogleGenAI({ apiKey: GEMINI_API_KEY }) : null;
```

Este patrón garantiza que:
1. **El servicio nunca crashea por falta de API key** — degrada gracefully retornando `null` y las funciones consumidoras lanzan errores controlados (`throw new Error("Gemini API key not configured")`).
2. **El cliente se instancia una sola vez** a nivel de módulo (singleton implícito vía ESM module caching).
3. **No existe ningún `try/catch` alrededor de la instanciación** — la clase `GoogleGenAI` del SDK `@google/genai` v1.34.0 no realiza validación de la API key en el constructor; la validación ocurre en la primera llamada a `generateContent()`.

### 1.2.3 Python Runtime: FastAPI Microservice

El segundo runtime es un microservicio Python FastAPI desplegado como imagen Docker independiente en Cloud Run. Su manifest de dependencias (`requirements.txt`) declara:

```
google-genai==1.5.0
google-cloud-secret-manager>=2.20.0
```

El cliente se instancia mediante el patrón **lazy init con guard de API key** idéntico al de Node.js, pero utilizando la API unificada de Python:

```python
# matching_service.py — Líneas 27-35
from google import genai

_client: genai.Client | None = None

def _get_client() -> genai.Client | None:
    """Lazy init — only create client when needed."""
    global _client
    if _client is None and GEMINI_API_KEY:
        _client = genai.Client(api_key=GEMINI_API_KEY)
    return _client
```

La diferencia clave con el patrón Node.js es que Python utiliza un **singleton mutable global** (`_client`) protegido por una función factory `_get_client()`, mientras que Node.js aprovecha el caching nativo de módulos ESM. Ambos garantizan exactamente **una instancia por proceso** del cliente de Gemini.

### 1.2.4 Superficie Completa de Imports

Para dimensionar la profundidad de adopción del SDK, la siguiente tabla documenta los symbols importados desde `@google/genai` en cada servicio del runtime Node.js:

```
Archivo                                Import Statement
─────────────────────────────────────────────────────────────────────────────
gemini.service.ts                      GoogleGenAI, GenerateContentResponse, GenerateContentParameters
embedding.service.ts                   GoogleGenAI
ai-assistant.service.ts                GoogleGenAI
document-processor.service.ts          GoogleGenAI
contract.service.ts                    GoogleGenAI
ai-agent.service.ts                    GoogleGenAI
operations-assistant.controller.ts     GoogleGenAI, FunctionCall, Type
session-store.service.ts               Content  (solo tipo para historial)
```

El servicio `operations-assistant.controller.ts` es el único que importa `FunctionCall` y `Type` del SDK, indicando que implementa el protocolo de **Gemini Function Calling** (tool use) para ejecutar acciones programáticas mediante declaraciones de herramientas.

---

## 1.3 Inyección de Secretos: Zero-Trust via GCP Secret Manager

### 1.3.1 El Problema: API Keys en Producción

La `GEMINI_API_KEY` es el secreto más crítico del sistema de IA. Su filtración permitiría a un atacante generar costos ilimitados contra la cuenta de GCP del proyecto y, potencialmente, exfiltrar datos inyectados en prompts de matching y contratos. El principio rector es **ADR-006**: ningún secreto en texto plano en producción.

### 1.3.2 Arquitectura de Inyección (Python Runtime)

El microservicio Python implementa un módulo dedicado `secret_manager.py` (164 líneas) que orquesta una secuencia de boot en tres fases:

```
┌─────────────────────────────────────────────────────────┐
│                    BOOT SEQUENCE                         │
│                                                          │
│  Phase 1: load_dotenv(.env)        ← Local Dev only     │
│  Phase 2: load_secrets()           ← Prod: Secret Mgr   │
│  Phase 3: config.py reads os.env   ← Constants loaded    │
│                                                          │
│  ORDER IS CRITICAL: Phase 2 MUST precede Phase 3        │
└─────────────────────────────────────────────────────────┘
```

**Detección de entorno GCP** — El sistema determina si está ejecutándose en Cloud Run inspeccionando variables de entorno inyectadas automáticamente por la plataforma:

```python
def is_running_on_gcp() -> bool:
    return bool(
        os.getenv("K_SERVICE")        # Cloud Run service name
        or os.getenv("K_REVISION")    # Cloud Run revision
        or os.getenv("GOOGLE_CLOUD_PROJECT_ID")
    )
```

**Registro de secretos** — Se define un `SECRET_REGISTRY` estático que mapea nombres de secretos en GCP a variables de entorno del proceso:

```python
SECRET_REGISTRY: list[SecretMapping] = [
    SecretMapping("booster-database-url",     "DATABASE_URL",    required=True),
    SecretMapping("booster-jwt-secret",       "JWT_SECRET",      required=True),
    SecretMapping("booster-gemini-api-key",   "GEMINI_API_KEY",  required=False),
]
```

Nótese que `GEMINI_API_KEY` se marca como `required=False`. Esto es intencional: el sistema puede operar en modo degradado sin IA (los endpoints de matching retornan arrays vacíos, el OCR falla con error controlado), pero **no puede operar sin base de datos ni sin JWT**.

**Fetch de secretos** — Cuando el proceso corre en GCP, la función `_fetch_secret()` utiliza el client `SecretManagerServiceClient` del paquete `google-cloud-secret-manager` (>= v2.20.0) para acceder a la versión `latest` de cada secreto:

```python
from google.cloud import secretmanager

client = secretmanager.SecretManagerServiceClient()
name = f"projects/{project_id}/secrets/{secret_name}/versions/latest"
response = client.access_secret_version(request={"name": name})
payload = response.payload.data.decode("UTF-8")
```

La autenticación al Secret Manager se realiza vía **Workload Identity Federation** — Cloud Run asigna automáticamente las credenciales del Service Account `booster-agent` al contenedor, y el SDK de Secret Manager las consume de forma transparente sin necesidad de archivos de llave JSON en el filesystem.

### 1.3.3 Node.js Runtime: Inyección Implícita

El backend Node.js utiliza una estrategia ligeramente diferente: las variables de entorno se inyectan directamente en la configuración del servicio Cloud Run (via `cloudbuild.yaml` o `gcloud run deploy --set-secrets`). El paquete `@google-cloud/secret-manager` **v6.1.1** está instalado como dependencia directa en `package.json`, pero la inyección de `GEMINI_API_KEY` se realiza a nivel de infraestructura (Cloud Run → Secret Manager mount) en lugar de en código aplicativo.

Los servicios acceden exclusivamente a `process.env.GEMINI_API_KEY`:

```typescript
const GEMINI_API_KEY = process.env.GEMINI_API_KEY || "";
```

No existe ninguna llamada programática a `SecretManagerServiceClient` en el runtime Node.js. Esto reduce la complejidad del código pero traslada la responsabilidad de la inyección a la capa de infraestructura (IaC).

---

## 1.4 FinOps y Model Routing: Dicotomía Flash/Pro

### 1.4.1 La Estrategia de Routing de Modelos

Booster 2.0 implementa una estrategia deliberada de **model routing** que asigna diferentes modelos Gemini a diferentes cargas de trabajo según tres variables: **complejidad del razonamiento requerido**, **sensibilidad a la latencia** y **costo por millón de tokens**.

La configuración declarada en `config.py` del runtime Python expone esta dicotomía de forma explícita:

```python
# config.py — Líneas 29-33
# Gemini AI — Flash by default, Pro for complex reasoning / >150k tokens
GEMINI_API_KEY: str = os.getenv("GEMINI_API_KEY", "")
GEMINI_MODEL: str = os.getenv("GEMINI_MODEL", "gemini-2.5-flash")
GEMINI_FLASH_MODEL: str = os.getenv("GEMINI_FLASH_MODEL", "gemini-2.5-flash")
GEMINI_PRO_MODEL: str = os.getenv("GEMINI_PRO_MODEL", "gemini-2.5-pro")
```

El comentario inline es la declaración de política: **Flash por defecto; Pro reservado para razonamiento complejo o contextos superiores a 150,000 tokens**.

### 1.4.2 Mapa de Asignación de Modelos por Workload

La siguiente tabla documenta qué modelo se asigna a cada carga de trabajo en producción, con la justificación técnica y económica:

```
Workload                     Modelo Asignado        Temperature   Justificación
─────────────────────────────────────────────────────────────────────────────────────
Smart Matching (Python)      gemini-2.5-flash       0.2           Scoring determinístico de carriers.
                                                                   Output JSON con schema fijo.
                                                                   Latencia crítica: respuesta
                                                                   esperada < 4s para 50 carriers.

Route Optimization (RAG)     gemini-2.5-flash       (default)     Generación de texto con contexto
                                                                   RAG inyectado (< 5000 tokens).
                                                                   disableThinking: true para
                                                                   thinkingBudget=0 en 2.5-flash.

OCR Multimodal (Vision)      gemini-1.5-flash       0.1           Extracción de datos de documentos
                                                                   PDF/imagen. La entrada es binaria
                                                                   (base64 del documento). Flash Vision
                                                                   es 10-15x más barato que Pro para
                                                                   tareas de extracción estructurada.

Contract Analysis            gemini-2.5-flash       0.3           Análisis de riesgo contractual.
                                                                   Textos de hasta 15,000 caracteres.
                                                                   Temperature ligeramente superior
                                                                   para capturar matices legales.

Multi-Agent Chat             gemini-2.5-flash       (default)     Conversación multi-turno con
                                                                   4 agentes especializados.
                                                                   Latencia percibida > precisión
                                                                   absoluta.

NLQ / AI Assistant           gemini-2.5-flash       (default)     Consultas en lenguaje natural.
                                                                   Prioridad: velocidad de respuesta.

Text Embeddings              text-embedding-004     N/A           Modelo de embedding dedicado.
                                                                   768 dimensiones. Sin temperatura
                                                                   (embedding es determinístico).
```

### 1.4.3 Thinking Budget Control: Optimización Exclusiva de gemini-2.5-flash

El servicio `gemini.service.ts` implementa un mecanismo de control del **Thinking Budget** exclusivo del modelo `gemini-2.5-flash`. Cuando se activa la flag `disableThinking: true`, el servicio inyecta la configuración `thinkingConfig: { thinkingBudget: 0 }` en los parámetros de generación:

```typescript
// gemini.service.ts — Líneas 92-95
if (config?.disableThinking && GEMINI_TEXT_MODEL === "gemini-2.5-flash") {
    fullConfig.thinkingConfig = { thinkingBudget: GEMINI_THINKING_BUDGET_LOW_LATENCY };
}
```

Donde `GEMINI_THINKING_BUDGET_LOW_LATENCY = 0`. Esto instruye al modelo a **omitir la fase de razonamiento interno (chain-of-thought)** y generar directamente la respuesta. El resultado es una reducción de latencia de 40-60% en tareas donde la reflexión del modelo no aporta valor (e.g., route optimization con contexto RAG pre-computado).

Esta feature se utiliza explícitamente en la función `generateRouteOptimization()`:

```typescript
return generateText(prompt, { disableThinking: true });
```

### 1.4.4 Análisis de Costos FinOps

La tabla de costos publicada por Google (marzo 2026) para los modelos utilizados en Booster 2.0:

```
Modelo                     Input ($/1M tokens)   Output ($/1M tokens)   Speed
─────────────────────────────────────────────────────────────────────────────
gemini-2.5-flash           $0.15                  $0.60                  ~180 tok/s
gemini-2.5-pro             $1.25                  $10.00                 ~60 tok/s
gemini-1.5-flash           $0.075                 $0.30                  ~200 tok/s
text-embedding-004         $0.00625 / 1K chars    N/A                    Batch
```

Para Booster 2.0, el costo proyectado mensual de IA con la estrategia Flash-First se estima en **$45–$120 USD** para 10,000 operaciones/mes (matching + OCR + contracts). Si las mismas cargas se enrutaran exclusivamente a `gemini-2.5-pro`, el costo ascendería a **$380–$950 USD/mes** — un incremento de **8x** sin mejora funcional medible, dado que los outputs son JSON estructurado con schemas predefinidos donde la capacidad de razonamiento profundo de Pro no aporta diferencial.

### 1.4.5 Resilencia: Retry con Backoff Exponencial

El runtime Python implementa retry en la llamada a Gemini mediante el decorador `tenacity`:

```python
@retry(
    wait=wait_random_exponential(multiplier=1, max=10),
    stop=stop_after_attempt(3),
    reraise=True
)
def _call_gemini():
    return client.models.generate_content(
        model=GEMINI_MODEL,
        contents=prompt,
        config=types.GenerateContentConfig(
            system_instruction=SYSTEM_INSTRUCTION,
            temperature=0.2,
            response_mime_type="application/json",
        ),
    )
```

Los parámetros configurados son:
- **`wait_random_exponential(multiplier=1, max=10)`**: Jitter aleatorio entre reintentos, con máximo de 10 segundos. Previene thundering herd contra la API de Gemini.
- **`stop_after_attempt(3)`**: Máximo 3 intentos antes de escalar el error al caller.
- **`reraise=True`**: El error original se propaga (no se oculta tras una excepción genérica de Tenacity).

El handler de errores discrimina entre tipos de fallo para métricas de observabilidad:

```python
if "quota" in err_str or "resource_exhausted" in err_str:
    error_detail = "quota_exceeded"
elif "timeout" in err_str or "deadline" in err_str:
    error_detail = "timeout"
else:
    error_detail = "unknown"
```

Esto alimenta el label `error_detail` en Cloud Logging, permitiendo la creación de alertas diferenciadas en Cloud Monitoring para quota exhaustion vs. timeouts genéricos.

---

## 1.5 Observabilidad: Logging Estructurado a BigQuery

Cada llamada exitosa o fallida a Gemini en el runtime Node.js genera un registro de telemetría enviado de forma asíncrona a BigQuery mediante la función `insertGeminiLog()`:

```typescript
// gemini.service.ts — Líneas 112-118
insertGeminiLog({
    model: GEMINI_TEXT_MODEL,
    promptChars: prompt.length,
    responseChars: responseText.length,
    latencyMs: duration,
    status: 'SUCCESS'
}).catch(err => console.warn('Gemini log error', err));
```

El `.catch()` asíncrono garantiza que un fallo en el envío a BigQuery **nunca bloquea ni impacta** la respuesta al usuario. Los campos exportados (`model`, `promptChars`, `responseChars`, `latencyMs`, `status`, `errorMessage`) permiten construir dashboards de FinOps que correlacionan:

- **Costo estimado** = `(promptChars / 4) * input_price_per_token + (responseChars / 4) * output_price_per_token`
- **Latencia p99** por modelo y por servicio.
- **Tasa de error** segmentada por `status` y `errorMessage`.

---

## 1.6 Resumen de Configuraciones de Generación por Servicio

La siguiente tabla consolida todos los parámetros de `GenerateContentConfig` utilizados en producción:

| Servicio | `temperature` | `responseMimeType` | `systemInstruction` | `thinkingConfig` | `response_mime_type` (Python) |
|---|:---:|:---:|:---:|:---:|:---:|
| `gemini.service.ts` | Configurable (default: none) | Configurable | Configurable | `thinkingBudget=0` si `disableThinking` | — |
| `document-processor.service.ts` | `0.1` | `application/json` | OCR expert prompt (168 chars) | — | — |
| `contract.service.ts` | `0.3` | `application/json` | Legal analysis prompt | — | — |
| `ai-agent.service.ts` | Default (none) | — | Per-agent system prompt (4 agents) | — | — |
| `matching_service.py` | `0.2` | — | — | — | `application/json` |

---

*Fin del Capítulo 1. Solo se detallan las arquitecturas implementadas en código. No se incluyen roadmaps ni funcionalidades planificadas.*
