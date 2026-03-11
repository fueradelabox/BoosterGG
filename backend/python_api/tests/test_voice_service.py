"""
Tests for voice_service.py — transcription, no-client, errors.
"""

import sys
import os
sys.path.insert(0, os.path.join(os.path.dirname(__file__), ".."))

import json
from unittest.mock import MagicMock, patch
import pytest


class TestTranscribeAudio:
    @pytest.mark.asyncio
    async def test_no_client(self):
        from services.voice_service import transcribe_audio
        with patch("services.voice_service._get_client", return_value=None):
            result = await transcribe_audio(b"fake-audio")
        assert result["modelUsed"] == "none"
        assert result["confidence"] == 0.0

    @pytest.mark.asyncio
    async def test_happy_path(self):
        from services.voice_service import transcribe_audio
        mock_response = MagicMock()
        mock_response.text = json.dumps({
            "text": "Quiero iniciar el viaje",
            "intent": "start_trip",
            "confidence": 0.95,
            "suggestedAction": "Confirmar inicio de viaje",
        })
        mock_client = MagicMock()
        mock_client.models.generate_content.return_value = mock_response
        with patch("services.voice_service._get_client", return_value=mock_client):
            result = await transcribe_audio(b"audio-bytes", "audio/webm")
        assert result["intent"] == "start_trip"
        assert result["confidence"] == 0.95
        assert result["text"] == "Quiero iniciar el viaje"

    @pytest.mark.asyncio
    async def test_json_parse_error(self):
        from services.voice_service import transcribe_audio
        mock_response = MagicMock()
        mock_response.text = "not json"
        mock_client = MagicMock()
        mock_client.models.generate_content.return_value = mock_response
        with patch("services.voice_service._get_client", return_value=mock_client):
            result = await transcribe_audio(b"audio")
        assert result["confidence"] == 0.0
        assert result["intent"] is None

    @pytest.mark.asyncio
    async def test_generic_exception(self):
        from services.voice_service import transcribe_audio
        mock_client = MagicMock()
        mock_client.models.generate_content.side_effect = Exception("network error")
        with patch("services.voice_service._get_client", return_value=mock_client):
            result = await transcribe_audio(b"audio")
        assert result["confidence"] == 0.0
        assert "Error" in result["text"]

    @pytest.mark.asyncio
    async def test_confidence_clamping(self):
        from services.voice_service import transcribe_audio
        mock_response = MagicMock()
        mock_response.text = json.dumps({
            "text": "Test",
            "intent": "check_status",
            "confidence": 1.5,
            "suggestedAction": "Check",
        })
        mock_client = MagicMock()
        mock_client.models.generate_content.return_value = mock_response
        with patch("services.voice_service._get_client", return_value=mock_client):
            result = await transcribe_audio(b"audio")
        assert result["confidence"] <= 1.0
