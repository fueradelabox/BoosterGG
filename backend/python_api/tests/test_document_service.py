"""
Tests for document_service.py — PDF processing, no-key, parse errors.

thoughtSignature: Mocking _get_client returning None for no-API-key edge case.
MagicMock with valid JSON response for happy path.
Making _call_gemini raise Exception("quota exceeded") for Circuit Breaker test.
"""

import sys
import os
sys.path.insert(0, os.path.join(os.path.dirname(__file__), ".."))

import json
from unittest.mock import MagicMock, patch
import pytest

from schemas import DocumentExtraction


class TestProcessPdf:
    @pytest.mark.asyncio
    async def test_no_api_key(self):
        from services.document_service import process_pdf
        with patch("services.document_service._get_client", return_value=None):
            result = await process_pdf(b"fake-pdf", "test.pdf")
        assert result["success"] is False
        assert result["modelUsed"] == "none"

    @pytest.mark.asyncio
    async def test_happy_path(self):
        from services.document_service import process_pdf
        mock_response = MagicMock()
        mock_response.text = json.dumps({
            "origin": "Santiago",
            "destination": "Valparaíso",
            "cargoType": "GENERAL",
            "weightKg": 1500,
            "volumeM3": 8,
            "rawSummary": "Guía de despacho de carga general",
        })
        mock_client = MagicMock()
        mock_client.models.generate_content.return_value = mock_response
        with patch("services.document_service._get_client", return_value=mock_client):
            result = await process_pdf(b"fake-pdf", "guia.pdf")
        assert result["success"] is True
        assert result["extraction"].origin == "Santiago"
        assert result["confidence"] == 0.85

    @pytest.mark.asyncio
    async def test_json_parse_error(self):
        from services.document_service import process_pdf
        mock_response = MagicMock()
        mock_response.text = "not valid json"
        mock_client = MagicMock()
        mock_client.models.generate_content.return_value = mock_response
        with patch("services.document_service._get_client", return_value=mock_client):
            result = await process_pdf(b"fake-pdf", "bad.pdf")
        assert result["success"] is False
        assert result["confidence"] == 0.0

    @pytest.mark.asyncio
    async def test_gemini_exception(self):
        from services.document_service import process_pdf
        mock_client = MagicMock()
        mock_client.models.generate_content.side_effect = Exception("quota exceeded")
        with patch("services.document_service._get_client", return_value=mock_client):
            result = await process_pdf(b"fake-pdf", "err.pdf")
        assert result["success"] is False

    @pytest.mark.asyncio
    async def test_image_mime_type(self):
        from services.document_service import process_pdf
        mock_response = MagicMock()
        mock_response.text = json.dumps({"rawSummary": "Image doc"})
        mock_client = MagicMock()
        mock_client.models.generate_content.return_value = mock_response
        with patch("services.document_service._get_client", return_value=mock_client):
            result = await process_pdf(b"fake-png", "photo.jpg")
        assert result["success"] is True
