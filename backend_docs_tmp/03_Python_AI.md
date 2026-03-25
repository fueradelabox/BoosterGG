<div style="page-break-after: always;"></div>

# Capítulo 3: Fleet Management System — Inteligencia Artificial y FastAPI

---

## 3.1 Diagrama de Referencia: Pipeline de IA Python

![Python AI Pipeline — FastAPI → SQLAlchemy → Gemini AI → Pydantic → Response](../Backend_Diagrams/Python_AI_Pipeline.png)

*(Código fuente de diagrama: [Ver archivo Mermaid](../Backend_Diagrams/Python_AI_Pipeline.mermaid))*

---

## 3.2 Justificación Arquitectónica: ¿Por Qué un Segundo Backend en Python?

Booster 2.0 opera con dos backends simultáneos:

| Dimensión | Node.js (Express) `puerto 3001` | Python (FastAPI) `puerto 8080` |
|---|---|---|
| **Runtime** | V8 Event Loop (single-threaded) | ASGI uvicorn (asyncio + workers) |
| **Rol primario** | Ingesta IoT (TCP, WebSocket), Auth JWT, CRUD transaccional | Inteligencia algorítmica (Gemini AI), procesamiento de documentos, análisis de emisiones CO₂ |
| **ORM** | Prisma (generador de esquemas, migraciones) | SQLAlchemy (lectura pasiva, sin migraciones) |
| **Base de datos** | PostgreSQL (lee y escribe, es el owner del schema) | PostgreSQL (lee y escribe en las mismas tablas, no genera DDL) |
| **Modelo de concurrencia** | Cooperative multitasking vía Event Loop | Cooperative multitasking vía asyncio + threadpool para ORM sync |

La decisión de extraer la IA a un proceso separado no es arbitraria. Responde a una restricción fundamental del Event Loop de Node.js:

**Las llamadas a Gemini AI son CPU-bound en su fase de parseo y I/O-bound en su fase de red.** Cuando el `matching_service` envía un prompt de ~4 KB con 10 carriers y espera la respuesta de Gemini (~2-5 segundos de latencia), el Event Loop de Node.js estaría bloqueado durante el parsing del JSON de respuesta (~200ms para payloads de 50 KB). Si durante esos 200ms llegan 100 paquetes Teltonika al puerto TCP 5000, quedarían buffereados en el kernel sin procesar, creando un pico de latencia visible para los dispositivos IoT.

FastAPI con uvicorn resuelve esto de tres formas:
1. **Asyncio nativo** para I/O de red (las llamadas a Gemini son `await`-ables).
2. **Threadpool implícito** para operaciones SQLAlchemy síncronas (via `run_in_executor` de Starlette).
3. **Aislamiento de proceso**: un crash o un OOM en el procesamiento de un PDF de 10 MB no afecta la ingesta TCP.

---

## 3.3 Secuencia de Bootstrap: Secret Manager → .env → Config

El boot del servicio Python sigue un orden estricto definido en `config.py`:

```python
# config.py — Boot Sequence
# 1. Load .env from parent backend directory (local dev fallback)
load_dotenv(os.path.join(os.path.dirname(__file__), '..', '.env'))

# 2. Fetch secrets from GCP Secret Manager (no-op in dev)
from secret_manager import load_secrets
load_secrets()

# 3. Read validated environment variables
DATABASE_URL: str = os.environ.get("DATABASE_URL", "")
GEMINI_API_KEY: str = os.getenv("GEMINI_API_KEY", "")
GEMINI_MODEL: str = os.getenv("GEMINI_MODEL", "gemini-2.5-flash")
```

**Paso 1 — `load_dotenv()`:** Carga el archivo `.env` del directorio padre (`backend/.env`), no del directorio `python_api/`. Esto permite compartir las mismas variables de entorno con el backend Node.js sin duplicar archivos de configuración.

**Paso 2 — `load_secrets()`:** El módulo `secret_manager.py` implementa una lógica de detección de entorno GCP:

```python
def is_running_on_gcp() -> bool:
    return bool(
        os.getenv("K_SERVICE")         # Cloud Run inyecta esto automáticamente
        or os.getenv("K_REVISION")     # Cloud Run revisión ID
        or os.getenv("GOOGLE_CLOUD_PROJECT_ID")
    )
```

Si detecta GCP, recorre un `SECRET_REGISTRY` — un array de `SecretMapping` dataclasses — que mapea nombres de secretos GCP a variables de entorno:

| Secret GCP | Variable de Entorno | Obligatorio |
|---|---|---|
| `booster-database-url` | `DATABASE_URL` | ✅ Sí |
| `booster-jwt-secret` | `JWT_SECRET` | ✅ Sí |
| `booster-gemini-api-key` | `GEMINI_API_KEY` | ❌ No |

La lógica de inyección tiene una salvaguarda crítica: **si la variable de entorno ya existe** (por ejemplo, porque fue inyectada vía la configuración de Cloud Run), el secreto se salta. Esto evita sobrescribir variables explícitas del operador con valores de Secret Manager y permite la configuración directa vía `gcloud run deploy --set-env-vars`.

Si un secreto marcado como `required` no se encuentra, se emite un `logger.error()` pero el proceso **no aborta**. A diferencia del backend Node.js (que hace `process.exit(1)` en fail-fast), el backend Python adopta un patrón de **degradación graceful**: si `GEMINI_API_KEY` no está disponible, los endpoints de matching y OCR retornan respuestas vacías en lugar de crashear todo el servicio. Esto permite que los endpoints de CRUD (órdenes, flota, dashboard) sigan funcionando incluso si la IA no está configurada.

**Paso 3 — Constantes de Módulo:** Las variables se exponen como constantes de módulo importables (`from config import GEMINI_MODEL`). Notar la jerarquía de modelos Gemini:

```python
GEMINI_MODEL: str = os.getenv("GEMINI_MODEL", "gemini-2.5-flash")              # Default: Flash
GEMINI_FLASH_MODEL: str = os.getenv("GEMINI_FLASH_MODEL", "gemini-2.5-flash")  # Explícito: Flash
GEMINI_PRO_MODEL: str = os.getenv("GEMINI_PRO_MODEL", "gemini-2.5-pro")        # Reservado: Pro
```

Flash se usa por defecto para matching, OCR y voz. Pro está reservado para razonamiento complejo (>150K tokens).

---

## 3.4 Integración Gemini AI: Smart Matching de Carriers

El servicio de matching (`services/matching_service.py`) es el componente más sofisticado del backend Python. Implementa un pipeline de recomendación de transportistas basado en Gemini AI con las siguientes etapas:

### 3.4.1 System Instruction: El Prompt de 20 Años de Experiencia

El `SYSTEM_INSTRUCTION` define la personalidad y los criterios de evaluación del modelo. Extraído verbatim del código fuente:

```
Eres un despachador logístico experto del mercado de transporte de carga chileno 
con 20 años de experiencia.

Tu tarea es analizar una orden de transporte y una lista de transportistas (carriers) 
disponibles, y asignar un "Match Score" (0-100) a cada carrier según su idoneidad 
para cumplir la orden.

Criterios de evaluación:
1. Capacidad del vehículo (30%): Si los vehículos del carrier tienen capacidad 
   suficiente (peso y volumen) para la carga.
2. Proximidad geográfica (25%): Si el carrier tiene vehículos cerca del punto 
   de recogida.
3. Experiencia y reputación (20%): Rating del carrier y cantidad de viajes completados.
4. Disponibilidad (15%): Si tiene vehículos disponibles en las fechas requeridas.
5. Especialización (10%): Si el carrier tiene experiencia con el tipo de carga específico.

Reglas:
- Si un carrier no tiene NINGÚN vehículo con capacidad suficiente, su score debe ser < 20.
- Si un carrier tiene rating >= 4.5 y > 50 viajes, suma un bonus de 5 puntos.
- Siempre justifica tu decisión con reasoning claro.
- Responde SIEMPRE en español.
```

Las decisiones de diseño en este prompt son deliberadas:

**Pesos con porcentaje explícito (30/25/20/15/10):** Al declarar los pesos numéricamente en el system instruction, se fuerza al modelo a ser reproducible. Sin pesos explícitos, Gemini podría asignar importancia variable a cada criterio entre invocaciones, generando rankings inconsistentes — un problema inaceptable en un sistema comercial donde dos operadores mirando la misma orden deben ver los mismos scores.

**Regla de capacidad < 20:** Esta regla actúa como un hard constraint. Un carrier con un VAN de 1.500 kg no debería aparecer con score 60 para una orden de 20.000 kg de acero. Al anclar el score obligatoriamente por debajo de 20, el prompt previene que el modelo asigne un score alto por otros factores (buen rating, buena ubicación) cuando la restricción física más importante (capacidad) no se cumple.

**Bonus de 5 puntos (rating ≥ 4.5, > 50 viajes):** Esta regla recompensa a los carriers históricamente fiables sin penalizar a los nuevos. Un carrier nuevo con score 70 y un carrier veterano con score 75 refleja la ventaja de la experiencia sin hacerla aplastante.

**Idioma español forzado:** El prompt termina con "Responde SIEMPRE en español" porque los nombres de ciudades, tipos de carga y requisitos especiales están en español (ej. "Coquimbo → Santiago, refrigerada, 15.000 kg"). Si el modelo respondiera en inglés, el frontend tendría que traducir los campos `reasoning`, `strengths` y `risks`, agregando latencia y potencial de error.

### 3.4.2 Estructura del Prompt de Datos (User Content)

La función `build_prompt()` serializa la orden y los carriers en Markdown estructurado:

```markdown
## Orden de Transporte
- **Origen:** Coquimbo
- **Destino:** Santiago
- **Tipo de carga:** REFRIGERADA
- **Peso:** 15000 kg
- **Volumen:** 45 m³
- **Fecha recogida:** 2026-03-25
- **Fecha entrega:** 2026-03-27
- **Requisitos especiales:** Cadena de frío, -18°C

## Carriers Disponibles

### Carrier 1: TransSur SpA
- **ID:** clxyz123
- **Rating:** 4.7
- **Viajes completados:** 120
- **Vehículos:**
  - REFRIGERATED_TRUCK: 20000kg / 60m³, ubicación: La Serena, estado: AVAILABLE
  - TRUCK_FTL: 30000kg / 80m³, ubicación: Santiago, estado: ON_TRIP
```

El uso de Markdown en el prompt (en lugar de JSON o texto plano) no es casual. Los modelos Gemini/GPT procesan Markdown con mayor fidelidad porque su training data incluye millones de archivos `.md`. Los headers (`##`, `###`) establecen una jerarquía semántica que el modelo respeta al generar la respuesta, y las listas con bold (`**campo:**`) reducen la ambigüedad de las claves.

### 3.4.3 Configuración del Modelo: `temperature=0.2`

```python
config=types.GenerateContentConfig(
    system_instruction=SYSTEM_INSTRUCTION,
    temperature=0.2,
    response_mime_type="application/json",
)
```

**`temperature=0.2`:** En un sistema de recomendación comercial, el determinismo es más importante que la creatividad. Con `temperature=1.0`, el mismo input podría generar rankings diferentes en cada llamada — un admin que refresca la página vería scores diferentes, erosionando la confianza en el sistema. Con `temperature=0.2`, la distribución de probabilidad sobre los tokens de salida se "sharpens": el modelo casi siempre elige el token más probable, pero retiene un 20% de variabilidad para manejar casos ambiguos donde dos carriers son genuinamente similares.

**`response_mime_type="application/json"`:** Fuerza al modelo a generar JSON puro en lugar de wrapping en bloques de código Markdown (\`\`\`json). Esta es una feature nativa de la API de Gemini (no un hack del prompt) que reduce el postprocesamiento y elimina una clase entera de errores de parsing.

### 3.4.4 Retry con Backoff Exponencial: `tenacity`

```python
@retry(
    wait=wait_random_exponential(multiplier=1, max=10),
    stop=stop_after_attempt(3),
    reraise=True
)
def _call_gemini():
    return client.models.generate_content(...)
```

La librería `tenacity` implementa retry con backoff exponencial randomizado:

- **Intento 1:** Immediato.
- **Intento 2:** Espera aleatoria entre 1s y ~2.7s (exponencial base e, multiplicador 1).
- **Intento 3:** Espera aleatoria entre 1s y ~7.4s (cap en 10s).
- **Después del intento 3:** `reraise=True` → lanza la excepción original.

El patrón `wait_random_exponential` es superior a un simple `wait_fixed` porque **desincroniza los retries de múltiples instancias**. Si 5 instancias de Cloud Run reciben un error 429 (rate limit) de Gemini al mismo tiempo y todas hacen retry en exactamente 2 segundos, generarán un segundo pico de carga sincronizado (thundering herd). Con backoff exponencial randomizado, los retries se distribuyen temporalmente, suavizando la curva de requests.

### 3.4.5 Anti-Alucinación: Validación de Carrier IDs

```python
def parse_gemini_response(text: str, carriers: list[CarrierForMatching]) -> list[MatchResult]:
    carrier_ids = {c.id for c in carriers}
    
    for item in parsed:
        cid = item.get("carrierId", "")
        if cid not in carrier_ids:
            continue  # Filter hallucinated carriers
        
        score = max(0, min(100, int(item.get("matchScore", 0))))
```

El parser implementa dos defensas contra alucinaciones:

1. **Filtrado de IDs:** Si Gemini inventa un `carrierId` que no existía en el prompt (alucinación factual), el item se descarta silenciosamente. Esto usa un `set` lookup (O(1)) para eficiencia.

2. **Clamping de scores:** `max(0, min(100, score))` fuerza el score al rango [0, 100]. Sin este clamp, Gemini podría generar scores de 105 o -10 (observado empíricamente con `temperature > 0.5`).

El parser también maneja la limpieza de markdown residual que algunos modelos emiten a pesar de `response_mime_type`:

```python
cleaned = text.replace("```json\n", "").replace("```\n", "").replace("```", "").strip()
```

---

## 3.5 Procesamiento de Documentos: Gemini Flash como Motor de OCR Nativo

El `document_service.py` implementa un pipeline de extracción de información de documentos de carga (guías de despacho, órdenes de compra, facturas) **sin usar OCR tradicional** (Tesseract, Google Vision). En su lugar, envía el PDF como bytes crudos a Gemini Flash usando la API multimodal:

```python
client.models.generate_content(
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

**`types.Part.from_bytes(data=file_bytes, mime_type=mime_type)`:** Envía el PDF como contenido binario nativo. Gemini Flash entiende PDFs sin necesidad de convertirlos a imágenes — interpreta la estructura del documento (tablas, headers, texto) directamente desde el formato PDF. Esto elimina la cadena clásica de preprocesamiento: `PDF → ImageMagick render → Tesseract OCR → regex extraction`.

**`temperature=0.1`:** Aún más bajo que el matching (0.2). La extracción de datos de documentos requiere máximo determinismo: la misma guía de despacho debe producir el mismo JSON de salida siempre. Con `temperature=0.5`, el campo "cargoType" podría alternar entre "GENERAL" y "Carga General" entre invocaciones.

El prompt de extracción define 10 campos específicos:

```
- origin: string (ciudad/dirección de origen)
- destination: string (ciudad/dirección de destino)  
- cargoType: string ("GENERAL", "REFRIGERADA", "PELIGROSA", etc.)
- weightKg: number (peso en kg, null si no se indica)
- volumeM3: number (volumen en m³, null si no se indica)
- specialRequirements: string (requisitos especiales, null si no hay)
- cargoDescription: string (descripción de la mercancía)
- shipper: string (nombre del remitente/empresa)
- receiver: string (nombre del destinatario)
- rawSummary: string (resumen breve del documento en español)
```

La instrucción "Si no puedes encontrar un campo, devuelve null para ese campo" es crítica. Sin ella, Gemini intentaría inventar valores para campos faltantes (alucinación). Con la instrucción explícita de `null`, el frontend puede distinguir entre "no hay peso en el documento" (`null`) y "el peso es 0 kg" (`0`) — dos situaciones operativamente diferentes.

---

## 3.6 Servicio de Voz: Transcripción + Extracción de Intención

El `voice_service.py` implementa un asistente de voz para conductores (modo manos libres). El pipeline combina transcripción de audio y clasificación de intención en una sola llamada a Gemini:

```python
types.Part.from_bytes(data=audio_bytes, mime_type=mime_type)  # Audio crudo
types.Part.from_text(text="Analiza este audio del conductor...")
```

El `VOICE_SYSTEM_PROMPT` define 6 intenciones posibles:

| Intención | Ejemplo de Voz | Acción del Sistema |
|---|---|---|
| `start_trip` | "Voy saliendo del puerto" | Iniciar viaje en el FMS |
| `end_trip` | "Ya llegué al destino" | Finalizar viaje, generar evidencia |
| `report_issue` | "Se pinchó la rueda trasera" | Crear alerta de flota |
| `ask_route` | "¿Cuánto falta para Santiago?" | Consultar ETA estimada |
| `check_status` | "¿Qué carga llevo?" | Mostrar detalle de orden activa |
| `emergency` | "Tuve un accidente en la ruta 5" | Activar protocolo de emergencia |

La respuesta incluye un campo `confidence` (0.0-1.0) que se clampea para evitar valores fuera de rango:

```python
"confidence": min(1.0, max(0.0, float(parsed.get("confidence", 0.9))))
```

El default de `0.9` (en lugar de `0.0`) es una decisión UX: si Gemini no retorna el campo confidence, se asume alta confianza para no alarmar al conductor con un indicador de baja confianza cuando la transcripción es correcta.

---

## 3.7 Motor de Emisiones CO₂: GHG Protocol Scope 3

El `carbon_service.py` implementa el cálculo de huella de carbono usando la metodología del Greenhouse Gas Protocol (Scope 3, Categoría 4: Transporte downstream):

```python
EMISSION_FACTORS = {
    "TRUCK_FTL": 0.062,          # kg CO₂ por tonne-km
    "TRUCK_LTL": 0.080,
    "VAN": 0.120,
    "REFRIGERATED_TRUCK": 0.090,
    "DEFAULT": 0.070,
}
```

La fórmula implementada:

```
CO₂ (kg) = distancia_km × (peso_kg / 1000) × factor_emisión
```

Los factores de emisión provienen de datos publicados por el IPCC y el GHG Protocol para transporte por carretera en Sudamérica. Las diferencias entre tipos de vehículo reflejan realidades físicas:

- **VAN (0.120):** Mayor factor porque los vans tienen peor ratio carga-útil/combustible.
- **TRUCK_FTL (0.062):** Menor factor porque un camión Full Truck Load transporta más toneladas-km por litro de diésel.
- **REFRIGERATED_TRUCK (0.090):** Factor intermedio porque el compresor de frío consume ~30% adicional de combustible, pero compensa con mayor capacidad.

El servicio también calcula el ahorro por optimización de rutas:

```python
OPTIMIZATION_SAVINGS_PERCENT = 15.0
co2_saved = co2_kg * (OPTIMIZATION_SAVINGS_PERCENT / 100.0)
trees_equivalent = co2_kg / 22.0  # 1 árbol absorbe ~22 kg CO₂/año
```

El factor de 15% de ahorro por optimización de rutas es un valor conservador derivado de estudios de OR-Tools/VRP que muestran ahorros de 10-25% en rutas de distribución optimizadas vs. despacho manual en el mercado chileno.

---

## 3.8 Mapeo SQLAlchemy vs Prisma: Coexistencia sin Colisiones DDL

Esta es la decisión arquitectónica más delicada del sistema. Dos ORMs (Prisma y SQLAlchemy) escriben en la **misma base de datos PostgreSQL**, y el contrato es que **solo uno genera DDL** (migraciones).

### 3.8.1 Convention sobre Configuration: `__tablename__` en PascalCase

```python
class User(Base):
    __tablename__ = "User"           # ← PascalCase, no 'users'
    
class Vehicle(Base):
    __tablename__ = "Vehicle"        # ← PascalCase, no 'vehicles'

class CargoOffer(Base):
    __tablename__ = "CargoOffer"     # ← PascalCase
```

Prisma genera tablas con el nombre del modelo en PascalCase por defecto (sin pluralización). SQLAlchemy, por convención de la comunidad Python/Rails, típicamente usa snake_case plural (`users`, `vehicles`). Aquí, SQLAlchemy se somete a la convención de Prisma. Si un desarrollador Python agregara `__tablename__ = "users"`, SQLAlchemy intentaría leer de una tabla que no existe y el endpoint retornaría 500.

### 3.8.2 Columnas en camelCase

```python
passwordHash = Column(String, nullable=False)   # ← camelCase, no password_hash
companyName = Column(String, nullable=False)     # ← camelCase, no company_name
```

Prisma genera columnas en camelCase. SQLAlchemy las mapea 1:1 usando el mismo nombre. No se usan alias ni `column("password_hash")`. Esto viola la convención PEP-8 de Python (atributos en snake_case), pero es un tradeoff necesario para evitar el overhead de mapeos manuales y el riesgo de errores de naming.

### 3.8.3 Enums: `create_type=False`

```python
role = Column(SAEnum(Role, name="Role", create_type=False), nullable=False)
```

El parámetro `create_type=False` es esencial. Sin él, SQLAlchemy intentaría ejecutar `CREATE TYPE "Role" AS ENUM ('Admin', 'Shipper', ...)` al iniciar la aplicación. Pero este tipo ya fue creado por la migración de Prisma. El resultado sería un error `DuplicateObjectError: type "Role" already exists`. Con `create_type=False`, SQLAlchemy usa el tipo existente sin intentar recrearlo.

### 3.8.4 Transformación de DATABASE_URL

```python
# database.py — Wire Protocol Adaptation
if DATABASE_URL.startswith("postgres://"):
    DATABASE_URL = DATABASE_URL.replace("postgres://", "postgresql+psycopg://", 1)

if "?schema=" in DATABASE_URL:
    DATABASE_URL = DATABASE_URL.split("?schema=")[0]
```

La URL de base de datos requiere dos transformaciones:

1. **Esquema de protocolo:** Prisma usa `postgresql://` (estándar libpq). SQLAlchemy con psycopg3 requiere `postgresql+psycopg://` para seleccionar el driver correcto. Sin esta transformación, SQLAlchemy usaría el driver legacy `psycopg2` (sincrónico).

2. **Parámetro `?schema=public`:** Prisma añade `?schema=public` a la URL para especificar el schema de búsqueda. psycopg3 no reconoce este parámetro y lanza `ProgrammingError: invalid dsn`. El `split("?schema=")[0]` lo elimina.

### 3.8.5 Connection Pool: Pre-Ping y Overflow

```python
engine = create_engine(
    DATABASE_URL,
    pool_pre_ping=True,    # Valida la conexión antes de usarla
    pool_size=10,           # 10 conexiones persistentes
    max_overflow=20,        # Hasta 30 conexiones bajo carga
)
```

`pool_pre_ping=True` ejecuta un `SELECT 1` antes de entregar cada conexión del pool. Esto detecta conexiones TCP rotas (por ejemplo, si PostgreSQL reinició o el VPC Connector tuvo un hiccup de red). Sin pre-ping, el primer request después de un reinicio de PostgreSQL recibiría un `OperationalError: server closed the connection unexpectedly`.

El tamaño del pool (10 base + 20 overflow = 30 max) debe dimensionarse cuidadosamente: si Cloud Run escala a 10 instancias, son 300 conexiones totales a PostgreSQL. Cloud SQL en el tier usado (`db-f1-micro`) soporta hasta 25-100 conexiones según la configuración, por lo que en un escenario de producción con escalamiento agresivo, se necesitaría o reducir el `pool_size` del Python API, o interponer un PgBouncer/Cloud SQL Proxy con pooling.

### 3.8.6 Session Lifecycle: Dependency Injection

```python
def get_db():
    db = SessionLocal()
    try:
        yield db
    finally:
        db.close()
```

Este generador es un **dependency** de FastAPI. Cada endpoint que declare `db: Session = Depends(get_db)` recibe una sesión de base de datos fresca al inicio del request y la cierra automáticamente al final — incluso si el endpoint lanza una excepción. El patrón `try/yield/finally` funciona como un context manager sin necesitar `with`. La sesión se configura con `autocommit=False, autoflush=False`, lo que significa que los cambios requieren un `db.commit()` explícito — previniendo escrituras accidentales a la base de datos. 

---

## 3.9 Pipeline HTTP: Middleware de Observabilidad y CORS Multi-Portal

### 3.9.1 Structured Request Logging

```python
@app.middleware("http")
async def structured_request_logging(request: Request, call_next):
    start = time.perf_counter()
    response = await call_next(request)
    latency_s = time.perf_counter() - start

    log_extra = {
        "httpRequest": {
            "requestMethod": request.method,
            "requestUrl": str(request.url),
            "status": status_code,
            "latency": f"{latency_s:.4f}s",
        },
    }
```

El middleware emite logs en formato `httpRequest` — el esquema exacto que Google Cloud Logging reconoce para correlacionar automáticamente con el graph de traces de Cloud Run. El campo `latency` usa `time.perf_counter()` (resolución de nanosegundos, monotónico) en lugar de `time.time()` (microsegundos, no monotónico, susceptible a ajustes NTP).

### 3.9.2 CORS Whitelist: 12 Orígenes de 4 Portales

```python
allow_origins=[
    # Production: Custom Domains (4)
    "https://app.boosterchile.com",
    "https://admin.boosterchile.com",
    "https://driver.boosterchile.com",
    "https://shipper.boosterchile.com",
    # Production: Firebase Hosting (4)
    "https://booster-admin-482101.web.app",
    # Production: Cloud Run direct (5)
    "https://booster-frontend-rzadkfstga-tl.a.run.app",
    # Development (3)
    "http://localhost:5173",
]
```

12 orígenes explícitos en lugar de `allow_origins=["*"]`. Esto cumple el principio de least privilege CORS: solo los dominios que hospedan frontends de Booster pueden hacer requests cross-origin al API Python. Los 4 portales de usuario (Admin, Driver, Shipper, Fleet) tienen cada uno 3 variantes: dominio custom, Firebase Hosting y Cloud Run directo.

---

## 3.10 Catálogo de Endpoints: 25+ Rutas Agrupadas por Dominio

| Ruta | Método | Servicio | Descripción |
|---|---|---|---|
| `/health` | GET | — | Health check (`{"status": "ok"}`) |
| `/api/auth/me` | GET | `auth_service` | Validar token, retornar perfil |
| `/api/documents/process` | POST | `document_service` | Extracción multimodal PDF → JSON |
| `/api/carbon/calculate` | POST | `carbon_service` | Cálculo CO₂ GHG Protocol |
| `/api/carbon/stats` | GET | `carbon_service` | Estadísticas agregadas CO₂ |
| `/api/carbon/esg-certificate` | POST | `carbon_service` | Generar certificado ESG |
| `/api/users` | GET | — | Listar usuarios (Admin) |
| `/api/fleet/vehicles` | GET | `fleet_service` | Vehículos con GPS |
| `/api/fleet/alerts` | GET | `fleet_service` | Alertas de flota |
| `/api/fleet/maintenance` | GET | `fleet_service` | Calendario mantenimiento |
| `/api/fleet/trips` | GET | — | Viajes activos por conductor |
| `/api/voice/transcribe` | POST | `voice_service` | Audio → texto + intención |
| `/api/analytics/emissions` | GET | `analytics_service` | Resumen emisiones stakeholder |
| `/api/analytics/heatmap` | GET | `analytics_service` | Heatmap de tráfico |
| `/api/dashboard/shipper` | GET | — | Dashboard shipper con datos reales |
| `/api/dashboard/fleet` | GET | — | Dashboard fleet (placeholder) |
| `/api/dashboard/driver` | GET | — | Dashboard driver (placeholder) |
| `/api/fms/orders` | POST | `order_service` | Crear orden FMS |
| `/api/fms/orders` | GET | `order_service` | Listar órdenes por rol |
| `/api/fms/orders/{id}` | GET | `order_service` | Detalle de orden |
| `/api/fms/orders/{id}` | PUT | `order_service` | Actualizar orden (DRAFT only) |
| `/api/fms/orders/{id}/status` | PATCH | `order_service` | Transición de estado |
| `/api/fms/orders/{id}` | DELETE | `order_service` | Cancelar orden |
| `/api/fms/orders/{id}/smart-matches` | POST | `matching_service` | Smart matching Gemini AI |
| `/api/matching/empty-legs` | GET | `empty_leg_service` | Empty legs disponibles |
| `/api/matching/propose` | POST | `empty_leg_service` | Crear propuesta de match |
| `/api/matching/accept/{id}` | POST | `empty_leg_service` | Aceptar propuesta |
| `/api/matching/reject/{id}` | POST | `empty_leg_service` | Rechazar propuesta |
| `/api/matching/carbon-impact` | GET | `empty_leg_service` | Impacto CO₂ de matches |
| `/api/matching/pending` | GET | `empty_leg_service` | Matches pendientes por carrier |

---

*Archivo generado por análisis de código fuente empírico — Marzo 2026.*
*Fuentes: `backend/python_api/main.py`, `services/matching_service.py`, `services/document_service.py`, `services/voice_service.py`, `services/carbon_service.py`, `services/empty_leg_service.py`, `models.py`, `database.py`, `config.py`, `secret_manager.py`.*
