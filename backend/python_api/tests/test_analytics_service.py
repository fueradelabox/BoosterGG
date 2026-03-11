"""
Tests for analytics_service.py — emissions summary and traffic heatmap.
"""

import sys
import os
sys.path.insert(0, os.path.join(os.path.dirname(__file__), ".."))

from services.analytics_service import get_emissions_summary, get_traffic_heatmap


class TestGetEmissionsSummary:
    def test_structure(self):
        result = get_emissions_summary()
        assert "totalEmissionsKg" in result
        assert "totalTrips" in result
        assert "periods" in result
        assert len(result["periods"]) == 9

    def test_totals_are_sums(self):
        result = get_emissions_summary()
        expected_emissions = sum(p["emissionsKg"] for p in result["periods"])
        expected_trips = sum(p["tripsCount"] for p in result["periods"])
        assert result["totalEmissionsKg"] == expected_emissions
        assert result["totalTrips"] == expected_trips


class TestGetTrafficHeatmap:
    def test_default_quadrant(self):
        result = get_traffic_heatmap()
        assert result["quadrant"] == "Puerto de Coquimbo"
        assert len(result["cells"]) == 5
        assert "criticalMoments" in result
        assert "analysisDate" in result

    def test_santiago_quadrant(self):
        result = get_traffic_heatmap("Santiago Centro")
        assert result["quadrant"] == "Santiago Centro"
        assert len(result["cells"]) == 3

    def test_valparaiso_quadrant(self):
        result = get_traffic_heatmap("Valparaíso Puerto")
        assert result["quadrant"] == "Valparaíso Puerto"
        assert len(result["cells"]) == 2

    def test_unknown_quadrant_falls_to_default(self):
        result = get_traffic_heatmap("Arica Norte")
        # Falls back to Puerto de Coquimbo data
        assert len(result["cells"]) == 5
