"""
Tests for matching_service.py — prompt building, response parsing, Gemini mocks.

thoughtSignature: Mocking genai.Client.models.generate_content with MagicMock for
valid JSON, quota errors, and timeout errors. Patching _get_client to inject a
fake client without real API key.
"""

import sys
import os
sys.path.insert(0, os.path.join(os.path.dirname(__file__), ".."))

import json
from datetime import datetime
from unittest.mock import MagicMock, patch, AsyncMock
import pytest

from services.matching_service import (
    build_prompt,
    parse_gemini_response,
    CarrierForMatching,
    OrderForMatching,
)
from schemas import MatchResult


# ---------------------------------------------------------------------------
# Fixtures
# ---------------------------------------------------------------------------

def _make_order():
    return OrderForMatching(
        id="order-1",
        origin="Santiago",
        destination="Valparaíso",
        cargoType="GENERAL",
        weightKg=1000.0,
        volumeM3=5.0,
        pickupDate=datetime(2026, 4, 1),
        deliveryDate=datetime(2026, 4, 5),
        specialRequirements=None,
        budgetMin=None,
        budgetMax=None,
        cargoDescription=None,
    )


def _make_order_full():
    return OrderForMatching(
        id="order-2",
        origin="Antofagasta",
        destination="Temuco",
        cargoType="REFRIGERADA",
        weightKg=5000.0,
        volumeM3=20.0,
        pickupDate=datetime(2026, 5, 1),
        deliveryDate=datetime(2026, 5, 10),
        specialRequirements="Cadena de frío obligatoria",
        budgetMin=500000,
        budgetMax=1000000,
        cargoDescription="Frutas frescas de exportación",
    )


def _make_carriers():
    return [
        CarrierForMatching(
            id="carrier-1",
            company_name="TransportesSur",
            rating=4.5,
            completed_trips=60,
            vehicles=[{
                "type": "TRUCK_FTL",
                "capacityKg": 15000,
                "capacityM3": 50,
                "currentLocation": "Santiago",
                "availability": "AVAILABLE",
            }],
        ),
        CarrierForMatching(
            id="carrier-2",
            company_name="CargoNorte",
            rating=3.8,
            completed_trips=20,
            vehicles=[{
                "type": "VAN",
                "capacityKg": 2000,
                "capacityM3": 10,
                "currentLocation": "Valparaíso",
                "availability": "ON_TRIP",
            }],
        ),
    ]


# ---------------------------------------------------------------------------
# build_prompt
# ---------------------------------------------------------------------------

class TestBuildPrompt:
    def test_basic_prompt(self):
        order = _make_order()
        carriers = _make_carriers()
        prompt = build_prompt(order, carriers)
        assert "Santiago" in prompt
        assert "Valparaíso" in prompt
        assert "TransportesSur" in prompt
        assert "CargoNorte" in prompt
        assert "TRUCK_FTL" in prompt

    def test_full_prompt_with_optional_fields(self):
        order = _make_order_full()
        carriers = _make_carriers()
        prompt = build_prompt(order, carriers)
        assert "Cadena de frío" in prompt
        assert "500,000" in prompt or "500000" in prompt
        assert "Frutas frescas" in prompt

    def test_prompt_with_string_dates(self):
        order = _make_order()
        order.pickupDate = "2026-04-01"
        order.deliveryDate = "2026-04-05"
        prompt = build_prompt(order, _make_carriers())
        assert "2026-04-01" in prompt


# ---------------------------------------------------------------------------
# parse_gemini_response
# ---------------------------------------------------------------------------

class TestParseGeminiResponse:
    def test_valid_json(self):
        carriers = _make_carriers()
        response_text = json.dumps([
            {
                "carrierId": "carrier-1",
                "carrierName": "TransportesSur",
                "matchScore": 85,
                "reasoning": "Buen rating",
                "strengths": ["Experiencia"],
                "risks": ["Lejanía"],
            },
            {
                "carrierId": "carrier-2",
                "carrierName": "CargoNorte",
                "matchScore": 45,
                "reasoning": "Bajo rating",
                "strengths": [],
                "risks": ["Poca capacidad"],
            },
        ])
        results = parse_gemini_response(response_text, carriers)
        assert len(results) == 2
        assert results[0].matchScore == 85
        assert results[1].matchScore == 45

    def test_filters_hallucinated_carrier(self):
        carriers = _make_carriers()
        response_text = json.dumps([
            {"carrierId": "FAKE-ID", "carrierName": "Ghost", "matchScore": 99,
             "reasoning": "N/A", "strengths": [], "risks": []},
            {"carrierId": "carrier-1", "carrierName": "TransportesSur",
             "matchScore": 70, "reasoning": "Ok", "strengths": [], "risks": []},
        ])
        results = parse_gemini_response(response_text, carriers)
        assert len(results) == 1
        assert results[0].carrierId == "carrier-1"

    def test_score_clamping_above_100(self):
        carriers = _make_carriers()
        response_text = json.dumps([
            {"carrierId": "carrier-1", "carrierName": "X", "matchScore": 150,
             "reasoning": "", "strengths": [], "risks": []},
        ])
        results = parse_gemini_response(response_text, carriers)
        assert results[0].matchScore == 100

    def test_score_clamping_below_0(self):
        carriers = _make_carriers()
        response_text = json.dumps([
            {"carrierId": "carrier-1", "carrierName": "X", "matchScore": -30,
             "reasoning": "", "strengths": [], "risks": []},
        ])
        results = parse_gemini_response(response_text, carriers)
        assert results[0].matchScore == 0

    def test_invalid_json(self):
        carriers = _make_carriers()
        results = parse_gemini_response("not valid json at all", carriers)
        assert results == []

    def test_json_wrapped_in_code_block(self):
        carriers = _make_carriers()
        response_text = '```json\n' + json.dumps([
            {"carrierId": "carrier-1", "carrierName": "X", "matchScore": 50,
             "reasoning": "", "strengths": [], "risks": []},
        ]) + '\n```'
        results = parse_gemini_response(response_text, carriers)
        assert len(results) == 1

    def test_non_list_json(self):
        carriers = _make_carriers()
        results = parse_gemini_response('{"carrierId": "carrier-1"}', carriers)
        assert results == []

    def test_sorted_by_score_desc(self):
        carriers = _make_carriers()
        response_text = json.dumps([
            {"carrierId": "carrier-2", "carrierName": "A", "matchScore": 30,
             "reasoning": "", "strengths": [], "risks": []},
            {"carrierId": "carrier-1", "carrierName": "B", "matchScore": 90,
             "reasoning": "", "strengths": [], "risks": []},
        ])
        results = parse_gemini_response(response_text, carriers)
        assert results[0].matchScore > results[1].matchScore


# ---------------------------------------------------------------------------
# match_order_to_carriers
# ---------------------------------------------------------------------------

class TestMatchOrderToCarriers:
    @pytest.mark.asyncio
    async def test_no_client(self):
        from services.matching_service import match_order_to_carriers
        order = _make_order()
        with patch("services.matching_service._get_client", return_value=None):
            result = await match_order_to_carriers(order, _make_carriers())
        assert result.modelUsed == "none"
        assert result.matches == []

    @pytest.mark.asyncio
    async def test_no_carriers(self):
        from services.matching_service import match_order_to_carriers
        order = _make_order()
        mock_client = MagicMock()
        with patch("services.matching_service._get_client", return_value=mock_client):
            result = await match_order_to_carriers(order, [])
        assert result.matches == []

    @pytest.mark.asyncio
    async def test_gemini_quota_error(self):
        from services.matching_service import match_order_to_carriers
        order = _make_order()
        mock_client = MagicMock()
        mock_client.models.generate_content.side_effect = Exception("RESOURCE_EXHAUSTED: quota exceeded")
        with patch("services.matching_service._get_client", return_value=mock_client):
            result = await match_order_to_carriers(order, _make_carriers())
        assert result.matches == []

    @pytest.mark.asyncio
    async def test_gemini_timeout_error(self):
        from services.matching_service import match_order_to_carriers
        order = _make_order()
        mock_client = MagicMock()
        mock_client.models.generate_content.side_effect = Exception("Deadline exceeded timeout")
        with patch("services.matching_service._get_client", return_value=mock_client):
            result = await match_order_to_carriers(order, _make_carriers())
        assert result.matches == []

    @pytest.mark.asyncio
    async def test_happy_path(self):
        from services.matching_service import match_order_to_carriers
        order = _make_order()
        carriers = _make_carriers()
        mock_response = MagicMock()
        mock_response.text = json.dumps([
            {"carrierId": "carrier-1", "carrierName": "TransportesSur",
             "matchScore": 85, "reasoning": "Excelente", "strengths": ["Rating"], "risks": []},
        ])
        mock_client = MagicMock()
        mock_client.models.generate_content.return_value = mock_response
        with patch("services.matching_service._get_client", return_value=mock_client):
            result = await match_order_to_carriers(order, carriers)
        assert len(result.matches) == 1
        assert result.matches[0].matchScore == 85
