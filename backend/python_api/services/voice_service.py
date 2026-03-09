"""
Voice Service — Voice-to-Text + intent extraction via Gemini Flash.

Sends audio bytes to Gemini Flash for transcription and intent analysis.
Used by the Driver portal for hands-free assistant interaction.
"""

import json

from google import genai
from google.genai import types

from config import GEMINI_API_KEY, GEMINI_FLASH_MODEL
from logging_config import get_logger

logger = get_logger("booster-api.voice")

_client: genai.Client | None = None


def _get_client() -> genai.Client | None:
    global _client
    if _client is None and GEMINI_API_KEY:
        _client = genai.Client(api_key=GEMINI_API_KEY)
    return _client


VOICE_SYSTEM_PROMPT = """Eres el asistente virtual de Booster, una plataforma de transporte de carga sustentable en Chile.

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

Responde con JSON:
{
  "text": "transcripción del audio",
  "intent": "una de las intenciones arriba",
  "confidence": 0.0-1.0,
  "suggestedAction": "acción sugerida en español"
}"""


async def transcribe_audio(audio_bytes: bytes, mime_type: str = "audio/webm") -> dict:
    """
    Send audio to Gemini Flash for transcription + intent extraction.
    
    Args:
        audio_bytes: Raw audio bytes (webm, mp3, wav, etc.)
        mime_type: MIME type of the audio
    
    Returns:
        dict with text, intent, confidence, suggestedAction
    """
    client = _get_client()
    if not client:
        logger.warning("Gemini client not available for voice transcription")
        return {
            "text": "Error: Servicio de voz no disponible",
            "intent": None,
            "confidence": 0.0,
            "suggestedAction": None,
            "modelUsed": "none",
        }

    try:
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

        text = response.text or ""
        cleaned = text.replace("```json\n", "").replace("```\n", "").replace("```", "").strip()
        parsed = json.loads(cleaned)

        result = {
            "text": parsed.get("text", ""),
            "intent": parsed.get("intent"),
            "confidence": min(1.0, max(0.0, float(parsed.get("confidence", 0.9)))),
            "suggestedAction": parsed.get("suggestedAction"),
            "modelUsed": GEMINI_FLASH_MODEL,
        }

        logger.info("Voice transcribed: intent=%s, confidence=%.2f",
                     result["intent"], result["confidence"])
        return result

    except json.JSONDecodeError as e:
        logger.error("Failed to parse Gemini voice response: %s", e)
        return {
            "text": "Error al procesar audio",
            "intent": None,
            "confidence": 0.0,
            "suggestedAction": "Intente nuevamente",
            "modelUsed": GEMINI_FLASH_MODEL,
        }
    except Exception as e:
        logger.error("Voice transcription error: %s", e, exc_info=True,
                     extra={"error_type": "gemini_api_failure", "error_detail": "voice_transcription"})
        return {
            "text": f"Error: {e}",
            "intent": None,
            "confidence": 0.0,
            "suggestedAction": None,
            "modelUsed": GEMINI_FLASH_MODEL,
        }
