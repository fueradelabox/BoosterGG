"""
Document Processing Service — Extract cargo info from PDFs via Gemini Flash.

This service sends native PDF files to Gemini Flash for multimodal extraction.
NO external OCR is used — Gemini handles document understanding natively.
"""

import json
import base64

from google import genai
from google.genai import types
from tenacity import retry, stop_after_attempt, wait_random_exponential

from config import GEMINI_API_KEY, GEMINI_FLASH_MODEL
from logging_config import get_logger
from schemas import DocumentExtraction

logger = get_logger("booster-api.documents")

# Lazy-init client
_client: genai.Client | None = None


def _get_client() -> genai.Client | None:
    global _client
    if _client is None and GEMINI_API_KEY:
        _client = genai.Client(api_key=GEMINI_API_KEY)
    return _client


EXTRACTION_PROMPT = """Eres un experto en logística de transporte de carga chileno.

Analiza el documento adjunto (guía de despacho, orden de compra, factura, etc.) y extrae la siguiente información de carga:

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


async def process_pdf(file_bytes: bytes, filename: str = "document.pdf") -> dict:
    """
    Send a PDF to Gemini Flash and extract structured cargo information.
    
    Args:
        file_bytes: Raw PDF bytes
        filename: Original filename for logging
    
    Returns:
        dict with extraction results and metadata
    """
    client = _get_client()
    if not client:
        logger.warning("Gemini client not available — no API key configured")
        return {
            "success": False,
            "extraction": DocumentExtraction(rawSummary="Error: Gemini API key not configured"),
            "modelUsed": "none",
            "confidence": 0.0,
        }

    try:
        # Determine MIME type
        mime_type = "application/pdf"
        if filename.lower().endswith((".png", ".jpg", ".jpeg")):
            ext = filename.rsplit(".", 1)[-1].lower()
            mime_type = f"image/{'jpeg' if ext in ('jpg', 'jpeg') else ext}"

        @retry(
            wait=wait_random_exponential(multiplier=1, max=10),
            stop=stop_after_attempt(3),
            reraise=True
        )
        def _call_gemini():
            # Build multimodal content: PDF + text prompt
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

        response = _call_gemini()

        text = response.text or ""
        cleaned = text.replace("```json\n", "").replace("```\n", "").replace("```", "").strip()
        parsed = json.loads(cleaned)

        extraction = DocumentExtraction(**{
            k: v for k, v in parsed.items()
            if k in DocumentExtraction.model_fields
        })

        logger.info("Document processed: %s — origin=%s, dest=%s",
                     filename, extraction.origin, extraction.destination)

        return {
            "success": True,
            "extraction": extraction,
            "modelUsed": GEMINI_FLASH_MODEL,
            "confidence": 0.85,
        }

    except json.JSONDecodeError as e:
        logger.error("Failed to parse Gemini document response: %s", e)
        return {
            "success": False,
            "extraction": DocumentExtraction(rawSummary=f"Error parsing response: {e}"),
            "modelUsed": GEMINI_FLASH_MODEL,
            "confidence": 0.0,
        }
    except Exception as e:
        logger.error("Document processing error: %s", e, exc_info=True,
                     extra={"error_type": "gemini_api_failure", "error_detail": "document_processing"})
        return {
            "success": False,
            "extraction": DocumentExtraction(rawSummary=f"Error: {e}"),
            "modelUsed": GEMINI_FLASH_MODEL,
            "confidence": 0.0,
        }
