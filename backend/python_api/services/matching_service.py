"""
Smart Matching Service — Gemini AI-powered carrier recommendations.
Direct port of backend/src/services/smart-matching.service.ts

Uses the official google-genai package (NOT the legacy google-generativeai).
"""

import json
from datetime import datetime

from google import genai
from google.genai import types
from sqlalchemy.orm import Session
from tenacity import retry, stop_after_attempt, wait_random_exponential

from config import GEMINI_API_KEY, GEMINI_MODEL
from logging_config import get_logger
from models import User, Vehicle, Role, UserStatus
from schemas import MatchResult, SmartMatchResponse

logger = get_logger("booster-api.matching")

# ============================================
# Gemini Client (lazy init)
# ============================================

_client: genai.Client | None = None


def _get_client() -> genai.Client | None:
    """Lazy init — only create client when needed."""
    global _client
    if _client is None and GEMINI_API_KEY:
        _client = genai.Client(api_key=GEMINI_API_KEY)
    return _client


# ============================================
# System Prompt
# ============================================

SYSTEM_INSTRUCTION = """Eres un despachador logístico experto del mercado de transporte de carga chileno con 20 años de experiencia.

Tu tarea es analizar una orden de transporte y una lista de transportistas (carriers) disponibles, y asignar un "Match Score" (0-100) a cada carrier según su idoneidad para cumplir la orden.

Criterios de evaluación:
1. **Capacidad del vehículo** (30%): Si los vehículos del carrier tienen capacidad suficiente (peso y volumen) para la carga.
2. **Proximidad geográfica** (25%): Si el carrier tiene vehículos cerca del punto de recogida.
3. **Experiencia y reputación** (20%): Rating del carrier y cantidad de viajes completados.
4. **Disponibilidad** (15%): Si tiene vehículos disponibles en las fechas requeridas.
5. **Especialización** (10%): Si el carrier tiene experiencia con el tipo de carga específico.

Reglas:
- Si un carrier no tiene NINGÚN vehículo con capacidad suficiente, su score debe ser < 20.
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


# ============================================
# Data Structures for Gemini
# ============================================

class CarrierForMatching:
    """Carrier data structured for the Gemini prompt."""
    def __init__(self, id: str, company_name: str, rating: float | None,
                 completed_trips: int, vehicles: list[dict]):
        self.id = id
        self.company_name = company_name
        self.rating = rating
        self.completed_trips = completed_trips
        self.vehicles = vehicles


class OrderForMatching:
    """Order data structured for the Gemini prompt."""
    def __init__(self, **kwargs):
        for k, v in kwargs.items():
            setattr(self, k, v)


# ============================================
# Core Functions
# ============================================

def build_prompt(order, carriers: list[CarrierForMatching]) -> str:
    """Build the structured prompt for Gemini."""
    pickup_str = order.pickupDate.strftime("%Y-%m-%d") if hasattr(order.pickupDate, 'strftime') else str(order.pickupDate)
    delivery_str = order.deliveryDate.strftime("%Y-%m-%d") if hasattr(order.deliveryDate, 'strftime') else str(order.deliveryDate)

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
    if order.specialRequirements:
        lines.append(f"- **Requisitos especiales:** {order.specialRequirements}")
    if order.budgetMin is not None:
        lines.append(f"- **Presupuesto mínimo:** ${order.budgetMin:,.0f} CLP")
    if order.budgetMax is not None:
        lines.append(f"- **Presupuesto máximo:** ${order.budgetMax:,.0f} CLP")
    if order.cargoDescription:
        lines.append(f"- **Descripción carga:** {order.cargoDescription}")

    lines.append("\n## Carriers Disponibles\n")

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
        lines.append("")

    return "\n".join(lines)


def parse_gemini_response(text: str, carriers: list[CarrierForMatching]) -> list[MatchResult]:
    """Parse Gemini JSON output, validate carrier IDs, clamp scores."""
    try:
        cleaned = text.replace("```json\n", "").replace("```\n", "").replace("```", "").strip()
        parsed = json.loads(cleaned)

        if not isinstance(parsed, list):
            return []

        carrier_ids = {c.id for c in carriers}
        results: list[MatchResult] = []

        for item in parsed:
            cid = item.get("carrierId", "")
            if cid not in carrier_ids:
                continue  # Filter hallucinated carriers

            score = max(0, min(100, int(item.get("matchScore", 0))))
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

    except (json.JSONDecodeError, KeyError, TypeError) as e:
        logger.error(
            "Failed to parse Gemini smart match response: %s",
            e,
            exc_info=True,
            extra={
                "error_type": "gemini_api_failure",
                "error_detail": "response_parse_error",
                "gemini_model": GEMINI_MODEL,
            },
        )
        return []


def get_available_carriers(db: Session) -> list[CarrierForMatching]:
    """Fetch active carriers with their vehicles from the database."""
    users = (
        db.query(User)
        .filter(User.role == Role.Carrier, User.status == UserStatus.ACTIVE)
        .all()
    )

    carriers = []
    for u in users:
        vehicles = [
            {
                "type": v.type.value if hasattr(v.type, 'value') else str(v.type),
                "capacityKg": v.capacityKg,
                "capacityM3": v.capacityM3,
                "currentLocation": v.currentLocation,
                "availability": v.availability.value if hasattr(v.availability, 'value') else str(v.availability),
            }
            for v in u.vehicles
        ]
        carriers.append(CarrierForMatching(
            id=u.id,
            company_name=u.companyName or "Sin nombre",
            rating=u.rating,
            completed_trips=u.completedTrips or 0,
            vehicles=vehicles,
        ))

    return carriers


async def match_order_to_carriers(order, carriers: list[CarrierForMatching]) -> SmartMatchResponse:
    """Main matching function — calls Gemini and returns structured results."""
    client = _get_client()

    if not client:
        return SmartMatchResponse(
            orderId=order.id,
            matches=[],
            modelUsed="none",
            generatedAt=datetime.utcnow().isoformat(),
        )

    if not carriers:
        return SmartMatchResponse(
            orderId=order.id,
            matches=[],
            modelUsed=GEMINI_MODEL,
            generatedAt=datetime.utcnow().isoformat(),
        )

    prompt = build_prompt(order, carriers)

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

    try:
        response = _call_gemini()
        text = response.text or ""
        matches = parse_gemini_response(text, carriers)

        return SmartMatchResponse(
            orderId=order.id,
            matches=matches,
            modelUsed=GEMINI_MODEL,
            generatedAt=datetime.utcnow().isoformat(),
        )

    except Exception as e:
        # Detect quota / timeout errors for the gemini_api_failures metric
        err_str = str(e).lower()
        if "quota" in err_str or "resource_exhausted" in err_str:
            error_detail = "quota_exceeded"
        elif "timeout" in err_str or "deadline" in err_str:
            error_detail = "timeout"
        else:
            error_detail = "unknown"

        logger.error(
            "Smart matching Gemini error: %s",
            e,
            exc_info=True,
            extra={
                "error_type": "gemini_api_failure",
                "error_detail": error_detail,
                "gemini_model": GEMINI_MODEL,
            },
        )
        return SmartMatchResponse(
            orderId=order.id,
            matches=[],
            modelUsed=GEMINI_MODEL,
            generatedAt=datetime.utcnow().isoformat(),
        )
