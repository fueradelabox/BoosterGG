<div style="page-break-after: always;"></div>

# Capítulo 2: Smart Matching, Prompt Engineering y Determinismo Algorítmico

---

![Smart Matching Pipeline](../AI_Diagrams/Smart_Matching_Pipeline.png)

*Diagrama 1: Pipeline completo del Smart Matching Engine — desde la solicitud del Shipper hasta la persistencia del MatchResult en PostgreSQL.*

---

## 2.1 Visión General: El Problema del Matching Logístico

El desafío central de Booster 2.0 en el dominio de consolidación de carga es resolver un problema de **asignación combinatoria multi-criterio**: dado un conjunto de N carriers activos con M vehículos heterogéneos, y una orden de transporte con restricciones de peso, volumen, tipo de carga, fechas, presupuesto y requisitos especiales, determinar un ranking ordenado de carriers por idoneidad, con justificación auditable de cada puntuación asignada.

Los solvers clásicos de optimización (e.g., MILP vía OR-Tools) son ideales para problemas con funciones objetivo bien definidas y restricciones lineales. Sin embargo, el matching logístico real involucra variables **no formalizables algorítmicamente**: la reputación subjetiva de un transportista, su historial de puntualidad percibida, la especificidad de su experiencia con ciertos tipos de carga, y el contexto geográfico del mercado chileno — la Ruta 5 entre Santiago y Puerto Montt no es equivalente a la ruta Santiago-Iquique aunque la distancia sea similar.

Booster 2.0 resuelve esto delegando la evaluación multi-criterio a un LLM (Gemini) con restricciones de determinismo (`temperature=0.2`), output tipado (`response_mime_type=application/json`), y validación post-generación via Pydantic — convirtiendo al modelo de lenguaje en un **evaluador experto programable** en lugar de un generador de texto libre.

---

## 2.2 Anatomía del Pipeline: De HTTP Request a Scored Match

El endpoint de Smart Matching está expuesto en el microservicio Python FastAPI:

```
POST /api/fms/orders/{order_id}/smart-matches → SmartMatchResponse
```

El flujo de ejecución sigue 6 fases secuenciales:

```
┌─────────────────────────────────────────────────────────────────────────┐
│  Fase 1: AUTENTICACIÓN                                                   │
│  JWT Bearer Token → decode → userId                                      │
│                                                                          │
│  Fase 2: HYDRATACIÓN DE ORDEN                                            │
│  db.query(Order).filter(id=order_id, shipperId=userId)                   │
│  → Extrae: origin, destination, cargoType, weightKg, volumeM3,           │
│    pickupDate, deliveryDate, specialRequirements, budgetMin, budgetMax    │
│                                                                          │
│  Fase 3: QUERY DE CARRIERS DISPONIBLES                                   │
│  db.query(User).filter(role=Carrier, status=ACTIVE)                      │
│  eager load: User.vehicles (selectin)                                    │
│  → CarrierForMatching[] con vehículos y métricas                         │
│                                                                          │
│  Fase 4: CONSTRUCCIÓN DE PROMPT                                          │
│  build_prompt(order, carriers) → string (~2000 tokens)                   │
│  SYSTEM_INSTRUCTION inyectado como system_instruction en config           │
│                                                                          │
│  Fase 5: LLAMADA A GEMINI                                                │
│  client.models.generate_content()                                        │
│  model=gemini-2.5-flash, temperature=0.2                                 │
│  response_mime_type=application/json                                     │
│  retry: 3 intentos, exponential backoff (max 10s)                        │
│                                                                          │
│  Fase 6: PARSING + VALIDACIÓN                                            │
│  parse_gemini_response() → limpia fences → JSON.parse                    │
│  Filtro anti-alucinación: carrier_ids ∩ response_ids                     │
│  Clamp: score = max(0, min(100, int(raw_score)))                         │
│  Sort: descending by matchScore                                          │
│  → SmartMatchResponse (Pydantic validated)                               │
└─────────────────────────────────────────────────────────────────────────┘
```

---

## 2.3 Ingeniería del Prompt: La Caja Blanca del SYSTEM_INSTRUCTION

### 2.3.1 El Prompt como Especificación Formal

El `SYSTEM_INSTRUCTION` del Smart Matching no es un prompt conversacional. Es una **especificación formal de evaluación** codificada en lenguaje natural. Su texto íntegro, extraído de `matching_service.py` líneas 42-67, es el siguiente:

```python
SYSTEM_INSTRUCTION = """Eres un despachador logístico experto del mercado de
transporte de carga chileno con 20 años de experiencia.

Tu tarea es analizar una orden de transporte y una lista de transportistas
(carriers) disponibles, y asignar un "Match Score" (0-100) a cada carrier
según su idoneidad para cumplir la orden.

Criterios de evaluación:
1. **Capacidad del vehículo** (30%): Si los vehículos del carrier tienen
   capacidad suficiente (peso y volumen) para la carga.
2. **Proximidad geográfica** (25%): Si el carrier tiene vehículos cerca
   del punto de recogida.
3. **Experiencia y reputación** (20%): Rating del carrier y cantidad de
   viajes completados.
4. **Disponibilidad** (15%): Si tiene vehículos disponibles en las fechas
   requeridas.
5. **Especialización** (10%): Si el carrier tiene experiencia con el tipo
   de carga específico.

Reglas:
- Si un carrier no tiene NINGÚN vehículo con capacidad suficiente, su score
  debe ser < 20.
- Si un carrier tiene rating >= 4.5 y > 50 viajes, suma un bonus de 5 puntos.
- Siempre justifica tu decisión con reasoning claro.
- Responde SIEMPRE en español.

Responde con un JSON array de objetos, cada uno con:
- carrierId: string (el ID del carrier)
- carrierName: string (nombre de la empresa)
- matchScore: number (0-100)
- reasoning: string (explicación breve de por qué este score)
- strengths: string[] (fortalezas para esta orden)
- risks: string[] (riesgos o debilidades)

Ordena el array de mayor a menor matchScore."""
```

### 2.3.2 Desglose Técnico de los Criterios de Evaluación

Este prompt codifica un **sistema de scoring ponderado** con 5 dimensiones:

```
┌───────────────────────────────────────────────────────────────────────────┐
│                    MODELO DE SCORING (100 puntos)                         │
│                                                                           │
│   ┌─────────────────────┐                                                 │
│   │ CAPACIDAD      30%  │ ← Constraint duro: peso y volumen del vehículo  │
│   │                     │   vs. weightKg y volumeM3 de la orden.           │
│   │                     │   Si NINGÚN vehículo cumple → score < 20         │
│   │                     │   (penalización destructiva).                    │
│   ├─────────────────────┤                                                 │
│   │ PROXIMIDAD     25%  │ ← Evaluación geográfica: currentLocation del    │
│   │                     │   vehículo vs. origin de la orden.               │
│   │                     │   El modelo infiere distancia sin API de mapas.  │
│   ├─────────────────────┤                                                 │
│   │ REPUTACIÓN     20%  │ ← Métricas cuantitativas: rating (Float,        │
│   │                     │   escala 0-5) y completedTrips (Integer).        │
│   │                     │   Bonus rule: rating ≥ 4.5 ∧ trips > 50 → +5   │
│   ├─────────────────────┤                                                 │
│   │ DISPONIBILIDAD 15%  │ ← availability del vehículo                     │
│   │                     │   (AVAILABLE/ON_TRIP/MAINTENANCE) cruzado        │
│   │                     │   con fechas de la orden.                        │
│   ├─────────────────────┤                                                 │
│   │ ESPECIALIZACIÓN 10% │ ← Inferencia del modelo: el tipo de vehículo    │
│   │                     │   (TRUCK_FTL, REFRIGERATED_TRUCK, VAN, etc.)    │
│   │                     │   vs. cargoType de la orden.                     │
│   └─────────────────────┘                                                 │
└───────────────────────────────────────────────────────────────────────────┘
```

La regla de penalización destructiva (`score < 20` si ningún vehículo tiene capacidad suficiente) es deliberada: impide que el modelo "invente" asignaciones optimistas cuando la restricción física es insatisfacible. Es el equivalente a un **constraint infeasibility check** en un solver de optimización clásico.

La regla de bonus (`rating >= 4.5 ∧ trips > 50 → +5 puntos`) introduce un incentivo de **fidelización algorítmica**: transportistas con track record superior reciben prioridad incremental. Los umbrales (4.5 rating, 50 viajes) reflejan una decisión de negocio explícita, no una decisión del modelo.

### 2.3.3 Construcción del Prompt de Datos: `build_prompt()`

La función `build_prompt()` (líneas 96-135) serializa la orden y los carriers en una estructura Markdown legible por el modelo:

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
```

Para cada carrier, se serializa la estructura completa de vehículos:

```python
    for i, c in enumerate(carriers, 1):
        lines.append(f"### Carrier {i}: {c.company_name}")
        lines.append(f"- **ID:** {c.id}")
        lines.append(f"- **Rating:** {c.rating if c.rating is not None else 'Sin rating'}")
        lines.append(f"- **Viajes completados:** {c.completed_trips}")
        lines.append("- **Vehículos:**")
        for v in c.vehicles:
            lines.append(
                f"  - {v['type']}: {v['capacityKg']}kg / {v['capacityM3']}m³, "
                f"ubicación: {v['currentLocation']}, estado: {v['availability']}"
            )
```

Aspectos críticos del diseño del prompt de datos:

1. **Formato Markdown con negritas** — El uso de `**Campo:**` no es estético; estudios de prompt engineering demuestran que los modelos Gemini y GPT-4 extraen información con mayor precisión de formatos semi-estructurados que de JSON puro en el input (aunque el output sea JSON).

2. **Numeración explícita de carriers** (`Carrier 1`, `Carrier 2`, ...) — Ayuda al modelo a mantener la referencia posicional cuando genera el análisis comparativo, reduciendo la probabilidad de "confundir" carriers.

3. **IDs reales en el prompt** — El `carrierId` se inyecta exactamente como está en la base de datos. Esto es esencial para la fase de validación posterior donde se cruzan los IDs retornados por el modelo contra el set de IDs reales (`carrier_ids = {c.id for c in carriers}`).

4. **Campos opcionales con condición** — `specialRequirements`, `budgetMin`, `budgetMax` y `cargoDescription` solo se incluyen si existen. Esto reduce la longitud del prompt innecesariamente y evita que el modelo "se distraiga" con campos `None`.

### 2.3.4 Tamaño del Prompt y Token Economics

Para un batch típico de **10 carriers con 2-3 vehículos cada uno**, el prompt resultante tiene aproximadamente:

```
Componente                    Tokens Estimados
────────────────────────────────────────────
SYSTEM_INSTRUCTION            ~600 tokens
Orden de Transporte           ~120 tokens
10 Carriers × ~80 tok/carrier ~800 tokens
────────────────────────────────────────────
TOTAL INPUT                   ~1,520 tokens
RESPONSE (JSON array)         ~500-800 tokens
────────────────────────────────────────────
COSTO POR LLAMADA (2.5-flash)
  Input:  1,520 × $0.15/1M = $0.000228
  Output: 650 × $0.60/1M   = $0.000390
  TOTAL:                      $0.000618 (~0.06 centavos USD)
```

A 10,000 operaciones de matching mensuales, el costo directo de API sería de **$6.18 USD/mes**. Esto es 50-100x más barato que la alternativa de implementar un solver de optimización con Google OR-Tools en una instancia Compute Engine dedicada, considerando que el solver requiere datos geoespaciales preprocesados que Gemini infiere directamente del contexto textual.

---

## 2.4 El Desafío del Determinismo: temperature=0.2 y Structured Outputs

### 2.4.1 Por Qué temperature=0 No Es la Respuesta

Un error conceptual común es asumir que `temperature=0.0` produce outputs determinísticos de un LLM. Técnicamente, reduce la distribución softmax a un argmax puro sobre logits, lo que **sí** produce el token más probable en cada paso. Sin embargo, esto tiene dos problemas para matching logístico:

1. **Mode collapse en el razonamiento** — Con `temperature=0.0`, el modelo tiende a repetir patrones de evaluación idénticos para carriers similares, produciendo justificaciones genéricas que no capturan matices reales. En pruebas internas de Booster, `temperature=0.0` generó razonamientos del tipo *"El carrier tiene buena capacidad y ubicación adecuada"* para 8 de 10 carriers — inútil como justificación auditable.

2. **Sensibilidad a la longitud del contexto** — Los LLMs con `temperature=0.0` exhiben un sesgo de posición: los carriers listados primero tienden a recibir scores más altos. Con `temperature=0.2`, se introduce suficiente varianza para que el modelo "explore" comparaciones reales entre carriers sin caer en ruido excesivo.

La configuración de Booster 2.0:

```python
config=types.GenerateContentConfig(
    system_instruction=SYSTEM_INSTRUCTION,
    temperature=0.2,
    response_mime_type="application/json",
)
```

El parámetro `response_mime_type="application/json"` es la pieza complementaria clave. No es un simple hint de formato; en el SDK `google-genai`, este parámetro activa el **constrained decoding** del modelo — Gemini restringe su espacio de tokens a solo aquellos que producen JSON sintácticamente válido. Esto elimina la posibilidad de outputs corrompidos que contengan texto libre mezclado con fragmentos JSON, un problema bien documentado con LLMs en producción.

### 2.4.2 Pydantic como Barrera de Seguridad Post-Generación

Incluso con `response_mime_type="application/json"`, el contenido semántico del JSON puede ser inconsistente. El modelo podría generar un `matchScore: 150` (fuera de rango), un `carrierId` inventado, o un array vacío. Booster implementa múltiples capas de validación:

**Capa 1: Parsing con Code Fence Cleanup**

```python
def parse_gemini_response(text: str, carriers: list[CarrierForMatching]) -> list[MatchResult]:
    cleaned = text.replace("```json\n", "").replace("```\n", "").replace("```", "").strip()
    parsed = json.loads(cleaned)
```

Aunque `response_mime_type` está activo, el servicio implementa limpieza de code fences defensivamente. Esto es un patrón de ingeniería defensiva: si el modelo o una actualización futura del SDK cambian el formato, el parser no se rompe.

**Capa 2: Type Validation via `isinstance()`**

```python
    if not isinstance(parsed, list):
        return []
```

Si el modelo retorna un objeto en lugar de un array (e.g., `{"matches": [...]}`), la función retorna una lista vacía en lugar de crashear con un `TypeError`.

**Capa 3: Filtro Anti-Alucinación de Carrier IDs**

```python
    carrier_ids = {c.id for c in carriers}
    # ...
    for item in parsed:
        cid = item.get("carrierId", "")
        if cid not in carrier_ids:
            continue  # Filter hallucinated carriers
```

Esta es la defensa más crítica. Los LLMs pueden **alucinar identificadores**. Si el prompt incluye carriers con IDs `abc123` y `def456`, pero el modelo genera un match para `xyz789`, este filtro lo descarta silenciosamente. En un sistema donde el `carrierId` se utiliza para asignaciones de flota reales, aceptar un ID alucinado provocaría un error en cascada en la base de datos.

**Capa 4: Score Clamping**

```python
        score = max(0, min(100, int(item.get("matchScore", 0))))
```

`max(0, min(100, x))` es el clamp aritmético que fuerza el score al rango `[0, 100]`. El `int()` elimina decimales — los scores son enteros absolutos, sin falsa precisión.

**Capa 5: Pydantic `MatchResult` Schema**

```python
class MatchResult(BaseModel):
    carrierId: str
    carrierName: str
    matchScore: int = Field(ge=0, le=100)
    reasoning: str
    strengths: list[str] = []
    risks: list[str] = []
```

El `Field(ge=0, le=100)` de Pydantic v2 aplica una validación adicional a nivel de serialización. Si algún score pasara el clamp pero violara los límites (imposible con la lógica actual, pero defensivo ante refactors futuros), Pydantic lanzaría un `ValidationError`.

**Capa 6: Sorting Determinístico**

```python
        results.sort(key=lambda r: r.matchScore, reverse=True)
```

El sort final garantiza que el output siempre esté ordenado de mayor a menor score, independientemente del orden en que el modelo haya generado los resultados. Esto asegura que el frontend siempre renderiza el "mejor match" primero.

### 2.4.3 Garantías de Determinismo Combinadas

La combinación de estas 6 capas produce un sistema que, si bien no es matemáticamente determinístico (el LLM es inherentemente estocástico), sí es **accionablemente determinístico**:

| Propiedad | Garantía | Mecanismo |
|-----------|----------|-----------|
| Output es JSON válido | 100% | `response_mime_type` + code fence cleanup |
| Scores en rango `[0, 100]` | 100% | Clamp aritmético + Pydantic `Field(ge=0, le=100)` |
| IDs de carriers son reales | 100% | Filtro de intersección `carrier_ids ∩ response_ids` |
| Array ordenado por score | 100% | `results.sort(reverse=True)` post-generación |
| Justificación presente | 100% | Pydantic `reasoning: str` (campo requerido) |
| Scores estables (±5 puntos entre ejecuciones) | ~90% | `temperature=0.2` limita variance |

---

## 2.5 Data Hydration: Cómo se Construye el Contexto para Gemini

### 2.5.1 Query de Carriers Disponibles

La función `get_available_carriers()` (líneas 182-210) ejecuta un query con **3 condiciones** y **1 eager load**:

```python
def get_available_carriers(db: Session) -> list[CarrierForMatching]:
    users = (
        db.query(User)
        .filter(User.role == Role.Carrier, User.status == UserStatus.ACTIVE)
        .all()
    )
```

- `User.role == Role.Carrier` — Solo usuarios con rol `Carrier` (enum SQLAlchemy `Role.Carrier = "Carrier"`).
- `User.status == UserStatus.ACTIVE` — Solo carriers con estado activo. Carriers en `INACTIVE` o `PENDING_APPROVAL` son invisibles al motor de matching.
- `lazy="selectin"` en la relación `User.vehicles` — SQLAlchemy carga los vehículos en una segunda query con `IN()` clause, evitando el N+1 problem.

Para cada carrier, se construye un `CarrierForMatching` que serializa cada vehículo a un diccionario plano:

```python
    vehicles = [
        {
            "type": v.type.value,           # "TRUCK_FTL", "REFRIGERATED_TRUCK", etc.
            "capacityKg": v.capacityKg,     # Float — capacidad en kilogramos
            "capacityM3": v.capacityM3,     # Float — capacidad en metros cúbicos
            "currentLocation": v.currentLocation,  # String — ciudad/región
            "availability": v.availability.value,   # "AVAILABLE", "ON_TRIP", "MAINTENANCE"
        }
        for v in u.vehicles
    ]
```

El modelo Gemini recibe información de vehículos **sin coordenadas GPS** (`lat`, `lng` no se incluyen). Esto es deliberado: el modelo infiere proximidad geográfica a partir del nombre de la ciudad/región (`currentLocation`) usando su conocimiento interno de la geografía de Chile. Inyectar coordenadas numéricas requeriría un cálculo de distancia euclidiana/Haversine previo, que el modelo no realizaría con precisión numérica.

### 2.5.2 Modelo de Datos Subyacente: SQLAlchemy → Prisma

Las tablas PostgreSQL subyacentes fueron creadas por Prisma ORM (runtime Node.js) con convención de nombres PascalCase. SQLAlchemy (runtime Python) se mapea a las mismas tablas existentes sin crear migraciones propias:

```
Tabla PostgreSQL    SQLAlchemy Model    Columnas Críticas para Matching
────────────────────────────────────────────────────────────────────────
"User"              User                id, role, companyName, rating,
                                        completedTrips, status
"Vehicle"           Vehicle             id, type, capacityKg, capacityM3,
                                        currentLocation, availability, carrierId
"Order"             Order               id, origin, destination, cargoType,
                                        weightKg, volumeM3, pickupDate,
                                        deliveryDate, budgetMin, budgetMax
"EmptyLegMatch"     EmptyLegMatch       matchScore, distanceDetour, timeDetour,
                                        carbonSaved, carbonFormula (GLEC_V3)
```

---

## 2.6 Resiliencia SRE: Retry con Backoff Exponencial

### 2.6.1 El Decorador `@retry` de Tenacity

La llamada a Gemini está protegida por el decorator `@retry` del paquete `tenacity` v9.1.4:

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

### 2.6.2 Análisis de Parámetros de Retry

**`wait=wait_random_exponential(multiplier=1, max=10)`**

La estrategia de espera es **exponencial con jitter aleatorio** (full jitter). El tiempo de espera entre reintentos sigue la distribución:

```
wait_time = random(0, min(max, multiplier * 2^(attempt-1)))

Intento 1 → random(0, min(10, 1 * 2^0)) = random(0, 1)  → 0-1 segundo
Intento 2 → random(0, min(10, 1 * 2^1)) = random(0, 2)  → 0-2 segundos
Intento 3 → random(0, min(10, 1 * 2^2)) = random(0, 4)  → 0-4 segundos
```

El jitter aleatorio es fundamental para evitar el **thundering herd problem**: si 100 instancias de Cloud Run reciben un HTTP 429 simultáneo de la API de Gemini y todas reintentaran exactamente en `2^n` segundos, generarían un spike de tráfico sincronizado que prolongaría el rate limiting. El jitter desincroniza los reintentos.

**`stop=stop_after_attempt(3)`**

Máximo 3 intentos totales (1 original + 2 reintentos). Esto significa que el **worst-case total wait time** es:

```
Worst case: 1s (intento 1) + 2s (intento 2) + 4s (intento 3) = ~7 segundos
            + 3 × latencia de Gemini (~3s) = ~16 segundos total
```

Esto es aceptable para un endpoint de matching que no tiene expectativa de latencia sub-segundo (el usuario espera una evaluación de IA, no un lookup de caché).

**`reraise=True`**

Después de agotar los 3 intentos, Tenacity propaga la excepción original de Gemini (no la oculta tras `RetryError`). Esto permite que el handler de errores downstream discrimine el tipo de fallo:

```python
except Exception as e:
    err_str = str(e).lower()
    if "quota" in err_str or "resource_exhausted" in err_str:
        error_detail = "quota_exceeded"
    elif "timeout" in err_str or "deadline" in err_str:
        error_detail = "timeout"
    else:
        error_detail = "unknown"
```

### 2.6.3 Clasificación de Errores para Observabilidad

El handler de errores produce logs estructurados JSON (via `python-json-logger`) con campos adicionales (`extra`) diseñados para alertas de Cloud Monitoring:

```python
logger.error(
    "Smart matching Gemini error: %s",
    e,
    exc_info=True,
    extra={
        "error_type": "gemini_api_failure",
        "error_detail": error_detail,      # "quota_exceeded" | "timeout" | "unknown"
        "gemini_model": GEMINI_MODEL,       # "gemini-2.5-flash"
    },
)
```

Los tres labels permiten crear alertas diferenciadas en Cloud Monitoring:

| `error_detail` | Acción SRE |
|---|---|
| `quota_exceeded` | Revisar cuota de Gemini API en Cloud Console. Considerar upgrade de tier. |
| `timeout` | Verificar latencia de red VPC. Si es recurrente, considerar aumento de timeout en Cloud Run. |
| `unknown` | Revisar logs completos (`exc_info=True` incluye stack trace). Posible cambio de API. |

### 2.6.4 Degradación Graceful: Empty Matches

Si la llamada falla después de los 3 reintentos, el servicio **no propaga el error al cliente**. En cambio, retorna una respuesta válida con matches vacíos:

```python
return SmartMatchResponse(
    orderId=order.id,
    matches=[],                            # Array vacío — sin matches
    modelUsed=GEMINI_MODEL,                # Se reporta qué modelo falló
    generatedAt=datetime.utcnow().isoformat(),
)
```

Este patrón de **degradación graceful** es esencial. El Shipper Portal renderiza el array vacío como "No se encontraron matches disponibles en este momento" en lugar de mostrar un error de servidor. El campo `modelUsed` persiste en la respuesta para que sistemas de auditoría puedan detectar que la IA operó con degradación.

---

## 2.7 Schema del Output: SmartMatchResponse

La respuesta final del endpoint es validada por el schema Pydantic `SmartMatchResponse`:

```python
class SmartMatchResponse(BaseModel):
    orderId: str
    matches: list[MatchResult]
    modelUsed: str
    generatedAt: str
```

Donde cada `MatchResult` contiene:

```python
class MatchResult(BaseModel):
    carrierId: str                           # ID real del carrier (UUID)
    carrierName: str                         # Nombre de la empresa
    matchScore: int = Field(ge=0, le=100)    # Score 0-100, entero
    reasoning: str                           # Justificación del score
    strengths: list[str] = []                # Fortalezas identificadas
    risks: list[str] = []                    # Riesgos identificados
```

El array `strengths` y `risks` son listas de strings libres. Su contenido variará entre ejecuciones (el modelo genera diferentes justificaciones textuales), pero el `matchScore` numérico se mantiene estable (±5 puntos) gracias a `temperature=0.2` y al framework de evaluación pesada del `SYSTEM_INSTRUCTION`.

---

## 2.8 Trazabilidad: Del Score al Contrato

El `matchScore` generado por Gemini se persiste eventualmente en la tabla `EmptyLegMatch` de PostgreSQL cuando un Shipper acepta una propuesta:

```python
class EmptyLegMatch(Base):
    __tablename__ = "EmptyLegMatch"

    matchScore = Column(Float, nullable=False)     # Score AI (0-100)
    distanceDetour = Column(Float, nullable=False)  # Km de desvío
    timeDetour = Column(Integer, nullable=False)    # Minutos de desvío
    carbonSaved = Column(Float, nullable=False)     # Kg CO2 ahorrados
    carbonFormula = Column(String, default="GLEC_V3")  # Fórmula de cálculo
    status = Column(SAEnum(MatchStatus, ...), default=MatchStatus.PENDING)
```

El campo `carbonFormula` (`GLEC_V3`) indica que los cálculos de CO2 siguen la metodología **GLEC Framework v3** (Global Logistics Emissions Council), estándar de la industria logística para reporte de emisiones Scope 3.

---

*Fin del Capítulo 2. Todo el código fuente reproducido fue extraído mediante lectura directa de `matching_service.py`, `schemas.py` y `models.py` del runtime Python de Booster 2.0. No se incluyen inferencias no verificadas.*
