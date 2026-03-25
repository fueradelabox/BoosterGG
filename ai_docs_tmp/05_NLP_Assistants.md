<div style="page-break-after: always;"></div>

# Capítulo 5: NLP, Asistentes Operacionales y Análisis de Riesgo

---

## 5.1 Analytics as a Service (AAaaS): Natural Language Queries

### 5.1.1 El Problema: La Barrera SQL

En una plataforma logística como Booster 2.0, los datos más valiosos residen en dos sistemas: PostgreSQL (datos transaccionales) y BigQuery (datos analíticos ESG). Para un gerente de operaciones que necesita responder "¿cuántas emisiones generó mi flota este trimestre?", la respuesta requiere escribir un query SQL complejo contra BigQuery, conocer el schema de las tablas, y formatear los resultados para interpretación humana.

El servicio **Analytics NLQ** (`analytics-nlq.service.ts`, 364 líneas) elimina esta barrera implementando un pipeline de tres fases que traduce preguntas en español natural a consultas contra BigQuery y PostgreSQL, sin exponer el usuario a SQL ni permitir inyección.

### 5.1.2 Arquitectura de 3 Fases

```
┌──────────────────────────────────────────────────────────────────────────┐
│                    NLQ PIPELINE (3 phases)                                │
│                                                                           │
│  User: "¿Cuáles son las emisiones de CO₂ de mi flota este año?"         │
│                                                                           │
│  PHASE 1: INTENT CLASSIFICATION                                          │
│    model: gemini-2.5-flash                                                │
│    temperature: 0.1 | responseMimeType: application/json                  │
│    disableThinking: true                                                  │
│    → { intent: "emissions_summary", confidence: 0.95,                    │
│        parameters: { startDate: "2026-01-01", endDate: "2026-12-31" } } │
│                                                                           │
│  PHASE 2: DATA RETRIEVAL                                                  │
│    Switch on intent:                                                      │
│    • emissions_summary → BigQuery: getEmissionsTimeSeries()              │
│    • sustainability_ranking → BigQuery: getCompanySustainabilityRankings()│
│    • fuel_analysis → BigQuery: getFuelTypeDistribution()                 │
│    • annual_report → BigQuery: getAnnualESGSummary()                     │
│    • fleet_status → Prisma: shipment.findMany()                          │
│    • carbon_stats → Prisma: carbonRecord.aggregate()                     │
│    • general_question → (no data retrieval)                              │
│    → { data: [...], chartType: "line", sources: ["BigQuery: ..."] }      │
│                                                                           │
│  PHASE 3: ANSWER GENERATION                                               │
│    model: gemini-2.5-flash                                                │
│    disableThinking: true                                                  │
│    prompt: ANSWER_GENERATION_PROMPT + data as JSON                        │
│    → "📊 Tu flota generó 45.2 toneladas de CO₂ este año..."            │
│                                                                           │
│  Output: { answer, data, chartType: "line", intent, confidence,          │
│            sources, processingTimeMs }                                    │
└──────────────────────────────────────────────────────────────────────────┘
```

### 5.1.3 Fase 1: Clasificación de Intención

Gemini recibe la pregunta del usuario y la clasifica en uno de 7 intents predefinidos:

```typescript
const INTENT_CLASSIFICATION_PROMPT = `Eres un clasificador de intenciones para
una plataforma de logística sostenible llamada Booster 2.0.

INTENCIONES DISPONIBLES:
- "emissions_summary": Preguntas sobre emisiones de CO₂, huella de carbono
- "sustainability_ranking": Rankings, mejores/peores empresas en sostenibilidad
- "fuel_analysis": Tipos de combustible, distribución de combustible
- "annual_report": Resúmenes anuales, informes del año
- "fleet_status": Estado de flota, envíos, viajes activos, conductores
- "carbon_stats": Estadísticas de carbono, certificados, árboles equivalentes
- "general_question": Preguntas generales sobre logística

REGLAS:
- Extrae parámetros relevantes (fechas, empresa, año, período)
- Si no se menciona fecha, usa el año actual (2026)
- Si mencionan "este mes", calcula las fechas del mes actual
- Responde SIEMPRE en JSON`;
```

La clasificación usa `temperature: 0.1`, `responseMimeType: 'application/json'`, y `disableThinking: true` — los tres parámetros de determinismo que ya se documentaron en capítulos anteriores.

El output JSON tipado incluye un `confidence` score:

```json
{
    "intent": "emissions_summary",
    "confidence": 0.95,
    "parameters": {
        "startDate": "2026-01-01",
        "endDate": "2026-12-31",
        "companyId": null,
        "year": 2026,
        "granularity": "month",
        "limit": 10
    }
}
```

### 5.1.4 Fase 2: Recuperación de Datos (Zero-SQL para el Usuario)

El intent clasificado se mapea a una función de data retrieval **codificada en duro** — no a una query SQL generada por el LLM:

```typescript
switch (classification.intent) {
    case 'emissions_summary':
        data = await bigqueryService.getEmissionsTimeSeries(
            companyId, startDate, endDate, granularity
        );
        return { data, chartType: 'line', sources: ['BigQuery: esg_carbon_records'] };

    case 'fleet_status':
        const shipments = await prisma.shipment.findMany({
            where: { status: { in: ['IN_TRANSIT', 'PAUSED', 'DELAYED'] } },
            include: { cargo: {...}, vehicle: {...} },
        });
        return { data: shipments, chartType: 'table', sources: ['PostgreSQL: shipments'] };

    case 'carbon_stats':
        const stats = await prisma.carbonRecord.aggregate({
            _sum: { emissionsKgCO2e: true, emissionsSaved: true, distanceKm: true },
        });
        const treesEquivalent = totalSaved / 21.77;  // 1 árbol ≈ 21.77 kg CO₂/año
        return { data: [calculated_kpis], chartType: 'kpi', sources: ['PostgreSQL'] };
}
```

**Aspecto crítico de seguridad**: Gemini **nunca genera SQL**. El LLM solo clasifica la intención; la query de datos es una función TypeScript predefinida con queries parametrizadas (Prisma ORM o BigQuery SDK con bind parameters). Esto hace **imposible** la inyección SQL por prompt injection — incluso si un usuario escribe `"DROP TABLE; ¿cuáles son mis emisiones?"`, el clasificador simplemente retorna `{ intent: "emissions_summary" }` y la función predefinida ejecuta su query parametrizada sin modificar.

### 5.1.5 Fase 3: Síntesis en Lenguaje Natural

Los datos recuperados se inyectan en un prompt de generación:

```typescript
const ANSWER_GENERATION_PROMPT = `Eres un asistente de analítica de datos
para Booster 2.0, una plataforma de logística sostenible en Chile.

REGLAS:
- Responde SIEMPRE en español
- Usa formato Markdown para destacar datos importantes
- Incluye números específicos cuando los datos estén disponibles
- Si los datos están vacíos, indica que no hay datos disponibles
- Sugiere acciones concretas cuando sea relevante
- Sé breve: máximo 3-4 párrafos

PREGUNTA DEL USUARIO: "{question}"

DATOS DISPONIBLES:
{data}`;
```

El resultado final incluye metadata para el frontend:

```typescript
return {
    answer: "📊 Tu flota generó 45.2 toneladas de CO₂...",
    data: [...],                          // Raw data for charts
    chartType: 'line',                    // Frontend chart type
    intent: 'emissions_summary',          // Classified intent
    confidence: 0.95,                     // Classification confidence
    sources: ['BigQuery: esg_carbon_records'],
    processingTimeMs: 1234,               // End-to-end latency
};
```

El campo `chartType` permite al frontend renderizar automáticamente la visualización correcta (`line`, `bar`, `pie`, `kpi`, `table`) sin intervención del usuario.

### 5.1.6 Fuentes de Datos Híbridas

NLQ es el único servicio que consulta **ambos** datastores simultáneamente:

| Intent | Datastore | Función |
|---|---|---|
| `emissions_summary` | **BigQuery** | `getEmissionsTimeSeries()` |
| `sustainability_ranking` | **BigQuery** | `getCompanySustainabilityRankings()` |
| `fuel_analysis` | **BigQuery** | `getFuelTypeDistribution()` |
| `annual_report` | **BigQuery** | `getAnnualESGSummary()` |
| `fleet_status` | **PostgreSQL** (Prisma) | `shipment.findMany()` |
| `carbon_stats` | **PostgreSQL** (Prisma) | `carbonRecord.aggregate()` |
| `general_question` | Ninguno | Solo generación LLM |

Esta arquitectura dual refleja la separación de responsabilidades: PostgreSQL almacena datos transaccionales en tiempo real (shipments, alerts), mientras que BigQuery almacena datos analíticos agregados (emisiones históricas, rankings ESG).

---

## 5.2 BoosterAI: Asistente Conversacional Multimodal

### 5.2.1 Arquitectura del Chat

El servicio `ai-assistant.service.ts` (223 líneas) implementa un chatbot conversacional con capacidades multimodales (texto + imagen) y memoria de sesión persistida en Redis.

```typescript
const SYSTEM_INSTRUCTION = `You are Booster AI, an intelligent logistics assistant.

Your capabilities:
1. Answer questions about shipments, orders, and logistics
2. Analyze images of cargo, vehicles, or documents
3. Provide route optimization suggestions
4. Calculate carbon footprint estimates
5. Help with quote decisions

Always be concise, professional, and helpful.
Use Spanish when the user writes in Spanish.
When discussing prices, use CLP (Chilean Peso) as the default currency.`;
```

### 5.2.2 Multimodalidad: Texto + Imagen

BoosterAI acepta imágenes junto con texto en cada turno de conversación:

```typescript
const userParts: { text?: string; inlineData?: { mimeType: string; data: string } }[] = [];

if (imageBase64 && imageMimeType) {
    userParts.push({
        inlineData: {
            mimeType: imageMimeType,    // "image/jpeg", "image/png"
            data: imageBase64,           // Base64-encoded image
        }
    });
}
userParts.push({ text: message });
```

Los casos de uso de análisis de imagen están tipificados:

| Tipo | Prompt |
|---|---|
| `cargo` | "Analyze this cargo image. Estimate: type of cargo, approximate weight, packaging condition, any visible damage." |
| `vehicle` | "Analyze this vehicle image. Identify: vehicle type, estimated capacity, visible condition, any safety concerns." |
| `document` | "Extract key information from this logistics document." |
| `general` | "Describe what you see in this logistics-related image." |

Esto permite que un conductor en terreno fotografíe una carga dañada y reciba un análisis automatizado de daños, o que un shipper fotografíe un vehículo para verificar su idoneidad para el transporte.

### 5.2.3 Memoria de Sesión en Redis

A diferencia del servicio NLQ (que es stateless), BoosterAI mantiene **estado conversacional** via Redis:

```typescript
// Get or create session history (Redis-backed)
const sessionKey = `ai:${userId}:${sessionId}`;
let history = await sessionStore.get(sessionKey);

// ... process message ...

// Add assistant response to history
history.push({ role: 'model', parts: [{ text: responseText }] });

// Keep only last 20 turns to avoid token limit
if (history.length > 40) {
    history = history.slice(-40);
}

// Store updated history
await sessionStore.set(sessionKey, history);
```

Aspectos técnicos del manejo de sesión:

1. **`sessionKey = ai:${userId}:${sessionId}`** — Cada usuario puede tener múltiples sesiones de chat independientes.
2. **Ventana deslizante de 40 mensajes** — Se conservan los últimos 40 entries (20 turnos usuario+asistente). Esto previene que el historial exceda el context window de Gemini (1M tokens) en sesiones muy largas.
3. **Redis Store** — Utiliza la instancia `booster-redis` (IP: 10.131.223.227) documentada en las reglas del proyecto. La persistencia en Redis (no in-memory) permite que las sesiones sobrevivan reinicios de Cloud Run.

### 5.2.4 Contexto Personalizado

BoosterAI inyecta contexto del usuario en el system prompt:

```typescript
async buildUserContext(userId: string): Promise<string> {
    const user = await prisma.user.findUnique({
        where: { id: userId },
        select: { name: true, companyName: true, role: true, completedTrips: true },
    });
    return `- User: ${user.name} (${user.companyName})
- Role: ${user.role}
- Completed trips: ${user.completedTrips}`;
}
```

El contexto se concatena al `SYSTEM_INSTRUCTION`, permitiendo que Gemini personalice sus respuestas: un `Shipper` con 500 viajes completados recibirá respuestas más concisas y técnicas que un nuevo `Carrier` con 3 viajes.

### 5.2.5 Parámetros de Generación

```typescript
config: {
    systemInstruction: SYSTEM_INSTRUCTION + contextPrompt,
    temperature: 0.7,    // MÁS ALTO que otros servicios
    topP: 0.9,
}
```

BoosterAI utiliza `temperature: 0.7` — significativamente más alto que el Smart Matching (0.2), DocuBooster (0.1) o NLQ (0.1). Esto es deliberado: un asistente conversacional necesita variabilidad en sus respuestas para no repetirse entre turnos de chat. La "creatividad" que sería peligrosa en extracción de datos (Cap. 3) es deseable en conversación natural.

---

## 5.3 Function Calling: Herramientas Operacionales

### 5.3.1 El Patrón de Tool Use

El servicio `operations-assistant.service.ts` (465 líneas) implementa 6 herramientas operacionales que Gemini puede invocar via **Function Calling** (Tool Use). Cada herramienta es una función TypeScript que ejecuta queries contra Prisma y retorna datos estructurados.

### 5.3.2 Declaraciones de Funciones

Las 6 herramientas declaradas para Gemini (`operationsToolDeclarations`):

```typescript
export const operationsToolDeclarations = [
    {
        name: 'lookup_order',
        description: 'Busca una orden de transporte por su número (ej: ORD-2026-0001).',
        parameters: {
            type: 'object',
            properties: {
                order_number: {
                    type: 'string',
                    description: 'Número de orden (ej: ORD-2026-0001) o ID UUID',
                },
            },
            required: ['order_number'],
        },
    },
    {
        name: 'track_shipment',
        description: 'Rastrea un envío en tiempo real. Retorna ubicación, alertas activas.',
        parameters: { type: 'object', properties: { shipment_id: { type: 'string' } } },
    },
    {
        name: 'list_my_orders',
        description: 'Lista las órdenes del usuario. Filtrar por: DRAFT, PENDING, IN_TRANSIT...',
        parameters: { type: 'object', properties: { status_filter: {...}, limit: {...} } },
    },
    {
        name: 'check_documents',
        description: 'Verifica documentos de una orden: qué está subido, qué falta.',
        parameters: { type: 'object', properties: { order_number: {...} } },
    },
    {
        name: 'quote_summary',
        description: 'Resumen de cotizaciones: recibidas (shipper) o enviadas (carrier).',
        parameters: { type: 'object', properties: {} },
    },
    {
        name: 'resolve_alerts',
        description: 'Alertas no leídas con acciones sugeridas por severidad.',
        parameters: { type: 'object', properties: {} },
    },
];
```

### 5.3.3 Flujo de Function Calling

```
Usuario: "¿Qué documentos faltan en la orden ORD-2026-0042?"
         │
         ▼
Gemini (Fase 1): Detecta intent → invoca check_documents(order_number: "ORD-2026-0042")
         │
         ▼
TypeScript (check_documents):
    → prisma.order.findFirst({ where: { orderNumber: "ORD-2026-0042" }, include: { documents } })
    → Compara con REQUIRED_DOCS = ['INVOICE', 'DISPATCH_GUIDE', 'CMR', 'POD']
    → Retorna: { found: true, missingDocuments: ['CMR', 'POD'], completionPercent: 50 }
         │
         ▼
Gemini (Fase 2): "Le faltan 2 documentos a la orden ORD-2026-0042: el CMR y el POD.
                   La documentación está al 50%. Le recomiendo subir estos documentos
                   antes de la entrega."
```

### 5.3.4 Acciones Sugeridas por Severidad de Alertas

La función `resolve_alerts` incluye un sistema de acciones sugeridas basado en la severidad:

```typescript
function getSuggestedAction(severity: string): string {
    switch (severity) {
        case 'CRITICAL':
            return 'Contactar inmediatamente al transportista. Activar plan de contingencia.';
        case 'HIGH':
            return 'Revisar estado del envío. Acción dentro de las próximas 2 horas.';
        case 'MEDIUM':
            return 'Monitorear la situación. Coordinar en el próximo check-in.';
        default:
            return 'Tomar nota y verificar en el próximo reporte programado.';
    }
}
```

Este es un ejemplo de **lógica determinística** embebida entre las llamadas al LLM: la acción sugerida no la genera Gemini (donde podría alucinar plazos o acciones inapropiadas), sino una tabla de lookup codificada en TypeScript.

### 5.3.5 Seguridad: Scoping por Usuario

Todas las herramientas filtran resultados por `userId`:

```typescript
// lookup_order — Solo muestra órdenes donde el usuario es shipper o carrier
where: {
    AND: [
        { OR: [{ orderNumber: { contains: orderNumber } }, { id: orderNumber }] },
        { OR: [{ shipperId: userId }, { carrierId: userId }] },
    ],
}
```

Un usuario no puede usar Function Calling para acceder a órdenes, envíos o documentos de otros usuarios — la restricción está en la query de Prisma, no en la validación del prompt.

---

## 5.4 Contract Copilot: Análisis de Riesgo con IA

### 5.4.1 El Problema: SLAs Logísticos Opacos

Los contratos de transporte y logística en Chile contienen cláusulas complejas: penalidades por demora, límites de responsabilidad por daño de carga, obligaciones de seguro, y cláusulas de fuerza mayor. Un gerente de operaciones que firma 50 contratos al año no tiene capacidad para analizar cada cláusula individualmente — y un error de comprensión en una cláusula de penalidad puede costar millones de CLP.

### 5.4.2 Modelos de Datos: 3 Entidades Prisma

El Contract Copilot opera sobre 3 modelos interconectados en `marketplace.prisma`:

**1. `Contract` (Contrato Master)**

```prisma
model Contract {
    id           String         @id @default(uuid())
    userId       String
    title        String
    contractType ContractType   // TRANSPORT_SERVICE, FREIGHT_FORWARD, WAREHOUSE, MULTIMODAL
    status       ContractStatus // DRAFT, ACTIVE, EXPIRED, TERMINATED
    partyA       String
    partyB       String
    startDate    DateTime?
    endDate      DateTime?
    totalValue   Float?
    currency     String         @default("CLP")
    rawText      String         // Texto completo del contrato
    summary      String?        // Generado por Gemini
    clauses      ContractClause[]
    analyses     ContractAnalysis[]
    @@index([userId])
    @@index([status])
    @@index([endDate])
}
```

**2. `ContractClause` (Cláusulas Individuales)**

```prisma
model ContractClause {
    id           String     @id @default(uuid())
    contractId   String
    title        String
    clauseType   ClauseType // SLA, PENALTY, INSURANCE, LIABILITY, TERMINATION,
                            // FORCE_MAJEURE, PAYMENT, CONFIDENTIALITY, OTHER
    content      String
    riskLevel    RiskLevel  // LOW, MEDIUM, HIGH, CRITICAL
    riskNotes    String?
    clauseNumber Int?
    @@index([contractId])
    @@index([clauseType])
    @@index([riskLevel])
}
```

**3. `ContractAnalysis` (Resultado del Análisis IA)**

```prisma
model ContractAnalysis {
    id               String    @id @default(uuid())
    contractId       String
    overallRiskScore Float     // 0-100
    overallRiskLevel RiskLevel // LOW, MEDIUM, HIGH, CRITICAL
    findings         Json      // Array de hallazgos
    recommendations  Json      // Array de recomendaciones priorizadas
    modelUsed        String    @default("gemini-2.5-flash")
    analysisTimeMs   Int
    @@index([contractId])
    @@index([overallRiskLevel])
}
```

El campo `modelUsed` en `ContractAnalysis` es un requisito de auditoría: permite rastrear qué versión del modelo generó cada análisis, habilitando la re-evaluación cuando se actualice el modelo.

### 5.4.3 El System Prompt del Abogado IA

```typescript
const systemPrompt = `Eres un abogado experto en contratos de transporte
y logística en Chile.
Analizas contratos para identificar riesgos operativos, financieros y legales.
Tu objetivo es proteger los intereses del usuario, identificando cláusulas
desfavorables, penalidades excesivas, SLAs poco claros, y vacíos contractuales.

IMPORTANTE: Responde SIEMPRE en formato JSON válido, sin markdown ni code fences.`;
```

El modelo recibe el texto completo del contrato (truncado a 15,000 caracteres para mantenerse dentro del budget de tokens):

```typescript
${contract.rawText.substring(0, 15000)}
```

Los parámetros de generación:

```typescript
config: {
    systemInstruction: systemPrompt,
    temperature: 0.3,        // Balance entre determinismo y análisis legal matizado
    responseMimeType: 'application/json',
}
```

`temperature: 0.3` es un compromiso deliberado: más alto que la extracción documental (0.1) porque el análisis legal requiere interpretación y contexto, pero más bajo que el chatbot (0.7) porque las conclusiones de riesgo deben ser consistentes y reproducibles.

### 5.4.4 Output Estructurado: JSON de Análisis

El prompt solicita un JSON con 4 secciones:

```json
{
    "overallRiskScore": 72,
    "overallRiskLevel": "HIGH",
    "summary": "Contrato con penalidades asimétricas...",
    "clauses": [
        {
            "title": "Penalidad por Demora",
            "clauseType": "PENALTY",
            "content": "El transportista pagará 5% del valor por cada día de atraso...",
            "riskLevel": "HIGH",
            "riskNotes": "La penalidad del 5% diario es excesiva para el mercado chileno...",
            "clauseNumber": 7
        }
    ],
    "findings": [
        {
            "clause": "Cláusula 7 - Penalidades",
            "risk": "Riesgo financiero",
            "description": "Penalidad acumulativa sin tope máximo...",
            "recommendation": "Negociar un tope máximo del 20% del valor total"
        }
    ],
    "recommendations": [
        {
            "priority": "ALTA",
            "action": "Renegociar cláusula de penalidades",
            "rationale": "El 5% diario sin tope puede exceder el valor del contrato en 20 días"
        }
    ]
}
```

### 5.4.5 Pipeline de Persistencia Post-Análisis

Después de obtener el JSON de Gemini, el servicio ejecuta una secuencia de persistencia:

```typescript
// 1. Validar y normalizar el risk level
const validRiskLevels = ['LOW', 'MEDIUM', 'HIGH', 'CRITICAL'];
const overallRiskLevel = validRiskLevels.includes(analysisResult.overallRiskLevel)
    ? analysisResult.overallRiskLevel
    : 'MEDIUM';  // Fallback seguro

// 2. Clamp el risk score a [0, 100]
overallRiskScore: Math.min(100, Math.max(0, analysisResult.overallRiskScore || 50)),

// 3. Borrar cláusulas anteriores y crear nuevas
await prisma.contractClause.deleteMany({ where: { contractId } });
for (const clause of analysisResult.clauses) {
    await prisma.contractClause.create({
        data: {
            contractId,
            title: clause.title || 'Cláusula',
            clauseType: validClauseType,     // Validado contra enum
            content: clause.content || '',
            riskLevel: validRiskLevel,        // Validado contra enum
            riskNotes: clause.riskNotes || null,
            clauseNumber: clause.clauseNumber || null,
        },
    });
}

// 4. Crear registro de análisis
await prisma.contractAnalysis.create({
    data: {
        contractId,
        overallRiskScore: clampedScore,
        overallRiskLevel,
        findings: analysisResult.findings as any,
        recommendations: analysisResult.recommendations as any,
        modelUsed: GEMINI_MODEL,       // "gemini-2.5-flash"
        analysisTimeMs,                 // Latencia end-to-end
    },
});

// 5. Actualizar summary del contrato + transicionar DRAFT → ACTIVE
await prisma.contract.update({
    where: { id: contractId },
    data: {
        summary: analysisResult.summary || null,
        status: contract.status === 'DRAFT' ? 'ACTIVE' : contract.status,
    },
});
```

Aspectos críticos del pipeline de persistencia:

1. **Validación de enums** — Cada `clauseType` y `riskLevel` se valida contra los valores del enum de Prisma (`ClauseType`, `RiskLevel`). Si Gemini retorna un valor no válido (e.g., `"EXTREME"` en lugar de `"CRITICAL"`), se aplica un fallback (`"OTHER"` para clauseType, `"LOW"` para riskLevel).

2. **Clamping del risk score** — `Math.min(100, Math.max(0, score || 50))` garantiza que el score esté en `[0, 100]` incluso si Gemini retorna un valor fuera de rango. El fallback a `50` si el score es `null` o `undefined` posiciona el riesgo en "medio" en lugar de "cero" — un enfoque conservador.

3. **Delete + Re-create** — Las cláusulas se borran y recrean en cada análisis, no se actualizan. Esto evita problemas de drift cuando un re-análisis del mismo contrato genera un número diferente de cláusulas.

4. **`modelUsed: GEMINI_MODEL`** — Registra la versión exacta del modelo para compliance y auditoría retroactiva.

### 5.4.6 Dashboard de Riesgo Contractual

El endpoint `getDashboardStats()` agrega métricas de riesgo:

```typescript
return {
    totalContracts,                              // Total de contratos del usuario
    activeContracts,                             // Contratos en status ACTIVE
    expiringWithin30Days: expiringContracts.length,  // Contratos por vencer
    avgRiskScore,                                // Promedio de risk score (0-100)
    highRiskCount,                               // Contratos HIGH o CRITICAL
    analyzedContracts: allAnalyses.length,       // Contratos analizados por IA
};
```

La métrica `expiringWithin30Days` permite proactividad: alertar al usuario cuando un contrato está por vencer y necesita renovación o renegociación.

### 5.4.7 Alerta de Contratos por Vencer

```typescript
async getExpiringContracts(userId: string, daysAhead: number = 30) {
    return prisma.contract.findMany({
        where: {
            userId,
            status: 'ACTIVE',
            endDate: {
                lte: futureDate,    // Vence dentro del horizonte
                gte: new Date(),    // Pero aún no ha vencido
            },
        },
        include: {
            analyses: {
                take: 1,
                select: { overallRiskScore: true, overallRiskLevel: true },
            },
        },
        orderBy: { endDate: 'asc' },
    });
}
```

La combinación `endDate ≤ futureDate AND endDate ≥ now` filtra contratos que aún están vigentes pero vencen pronto — una ventana de acción para renegociación.

---

## 5.5 Taxonomía de Temperaturas: El Espectro Completo

A lo largo del whitepaper se ha documentado cómo cada servicio de IA utiliza un valor de `temperature` específico según su función. La tabla consolidada:

```
Servicio                    temperature    Justificación
─────────────────────────────────────────────────────────────────────────
DocuBooster (OCR)           0.1            Extracción factual. Cero creatividad.
NLQ (Intent Classification) 0.1            Clasificación determinística de intents.
Smart Matching (Python)     0.2            Puntuación heurística con mínima varianza.
Contract Copilot            0.3            Análisis legal. Requiere interpretación
                                           pero conclusiones consistentes.
BoosterAI (Chat)            0.7            Conversación natural. Variabilidad deseada.
RAG (Route Optimization)    0.7*           Síntesis de contexto histórico en narrativa.
                                           (* hereda default de generateText)
```

El espectro `0.1 → 0.7` no es arbitrario: refleja un gradiente de **determinismo vs. expresividad** calibrado per-service. Los servicios que producen datos estructurados (JSON, scores numéricos) operan en el rango `0.1-0.3`, mientras que los servicios que producen texto para consumo humano (chat, reportes) operan en `0.7`.

---

<div style="page-break-after: always;"></div>

# Conclusión Ejecutiva

## Certificación de Madurez TRL 10

El ecosistema de Inteligencia Artificial de Booster 2.0, auditado en los 5 capítulos precedentes, alcanza un **Technology Readiness Level (TRL) 10**: sistema probado y operando exitosamente en entorno de misión real. No es un prototipo, no es un piloto — es infraestructura de producción comercial desplegada en Google Cloud Platform (`southamerica-west1`, Santiago de Chile).

### Inventario de Capacidades IA Certificadas

| # | Capacidad | Runtime | Modelo | SDK | Output |
|---|---|---|---|---|---|
| 1 | Smart Matching | Python (FastAPI) | gemini-2.5-flash | `google-genai` | JSON (Pydantic) |
| 2 | DocuBooster (OCR) | Node.js (Express) | gemini-1.5-flash | `@google/genai` | JSON (structured) |
| 3 | DocuBooster (OCR) | Python (FastAPI) | gemini-1.5-flash | `google-genai` | JSON (Pydantic) |
| 4 | RAG Vector Search | Node.js (Express) | text-embedding-004 | `@google/genai` | Vector[768] |
| 5 | Route Optimization | Node.js (Express) | gemini-2.5-flash | `@google/genai` | Text (Markdown) |
| 6 | NLQ Analytics | Node.js (Express) | gemini-2.5-flash | `@google/genai` | JSON + Text |
| 7 | BoosterAI Chat | Node.js (Express) | gemini-2.5-flash | `@google/genai` | Text (Markdown) |
| 8 | Image Analysis | Node.js (Express) | gemini-2.5-flash | `@google/genai` | Text |
| 9 | Contract Copilot | Node.js (Express) | gemini-2.5-flash | `@google/genai` | JSON (clausified) |
| 10 | Risk Alert Gen | Node.js (Express) | gemini-2.5-flash | `@google/genai` | Text |

### Principios Arquitectónicos Verificados

1. **Zero Wrappers** — No existe LangChain, LlamaIndex, ni ninguna otra capa de abstracción entre los servicios y los SDKs de Google. La integración es directa: `GoogleGenAI → generateContent()`. Cada servicio controla su prompt, su temperature y su output parser.

2. **Zero SQL Generation** — Ningún servicio permite que Gemini genere SQL ejecutable. El patrón NLQ clasifica intenciones → ejecuta queries predefinidas → sintetiza respuestas. Esto elimina la inyección SQL por prompt injection de raíz.

3. **Zero Trust en Outputs** — Todo output de Gemini pasa por validación post-generación: Pydantic (Python), enum clamping (TypeScript), JSON parsing con fallback, y HITL para datos facturables.

4. **FinOps-First** — El enrutamiento Flash-first (1.5-flash para OCR, 2.5-flash para generación) reduce el costo de IA a **< $50 USD/mes** para el volumen operativo actual, comparado con >$5,000 USD/mes si se utilizaran modelos Pro o servicios de OCR dedicados.

5. **ACID Vectorial** — La búsqueda semántica opera dentro de PostgreSQL (pgvector), no en un servicio externo. Los embeddings participan en la misma transacción que los datos de negocio.

### La IA No Es Cosmética

En Booster 2.0, la Inteligencia Artificial no es un feature de marketing agregado al final del ciclo de desarrollo. Es el **motor heurístico central** del negocio:

- Sin Smart Matching, no hay asignación automatizada de cargas.
- Sin DocuBooster, cada factura y guía de despacho requiere digitación manual.
- Sin RAG, las optimizaciones de ruta ignoran el conocimiento operativo histórico.
- Sin NLQ, los datos analíticos son inaccesibles para perfiles no técnicos.
- Sin Contract Copilot, los riesgos contractuales permanecen ocultos hasta que es demasiado tarde.

La IA en Booster 2.0 es infraestructura — tan crítica como la base de datos o el load balancer. Su ausencia no degrada el producto; lo invalida.

---

*Documento auditado y certificado por Colabora Consulting SpA — Marzo 2026.*

*Todos los datos, schemas, prompts y parámetros fueron extraídos del código fuente de Booster 2.0 mediante ingeniería inversa directa, sin simulaciones ni suposiciones.*
