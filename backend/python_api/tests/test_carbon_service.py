"""
Tests for carbon_service.py — emissions calc, stats, ESG certificates.
"""

import sys
import os
sys.path.insert(0, os.path.join(os.path.dirname(__file__), ".."))

import pytest
from services.carbon_service import (
    calculate_emissions,
    get_carbon_stats,
    generate_esg_certificate,
    EMISSION_FACTORS,
)


class TestCalculateEmissions:
    def test_truck_ftl(self):
        result = calculate_emissions(100.0, "TRUCK_FTL", 2000.0)
        expected_co2 = round(100.0 * 2.0 * EMISSION_FACTORS["TRUCK_FTL"], 2)
        assert result["co2Kg"] == expected_co2
        assert result["methodology"] == "GHG Protocol Scope 3"

    def test_truck_ltl(self):
        result = calculate_emissions(50.0, "TRUCK_LTL", 500.0)
        expected = round(50.0 * 0.5 * EMISSION_FACTORS["TRUCK_LTL"], 2)
        assert result["co2Kg"] == expected

    def test_van(self):
        result = calculate_emissions(200.0, "VAN", 1000.0)
        expected = round(200.0 * 1.0 * EMISSION_FACTORS["VAN"], 2)
        assert result["co2Kg"] == expected

    def test_refrigerated_truck(self):
        result = calculate_emissions(300.0, "REFRIGERATED_TRUCK", 3000.0)
        expected = round(300.0 * 3.0 * EMISSION_FACTORS["REFRIGERATED_TRUCK"], 2)
        assert result["co2Kg"] == expected

    def test_default_vehicle_type(self):
        result = calculate_emissions(100.0, "UNKNOWN_TYPE", 1000.0)
        expected = round(100.0 * 1.0 * EMISSION_FACTORS["DEFAULT"], 2)
        assert result["co2Kg"] == expected

    def test_co2_saved_is_15_percent(self):
        result = calculate_emissions(100.0, "TRUCK_FTL", 1000.0)
        assert result["co2Saved"] == round(result["co2Kg"] * 0.15, 2)

    def test_trees_equivalent(self):
        result = calculate_emissions(100.0, "TRUCK_FTL", 1000.0)
        assert result["treesEquivalent"] == round(result["co2Kg"] / 22.0, 1)

    def test_zero_distance(self):
        result = calculate_emissions(0.0, "TRUCK_FTL", 1000.0)
        assert result["co2Kg"] == 0.0

    def test_zero_weight(self):
        result = calculate_emissions(100.0, "TRUCK_FTL", 0.0)
        assert result["co2Kg"] == 0.0


class TestGetCarbonStats:
    def test_structure(self):
        result = get_carbon_stats()
        assert "totalEmissionsKg" in result
        assert "totalSavedKg" in result
        assert "tripsAnalyzed" in result
        assert "avgEmissionsPerTrip" in result
        assert "monthlyTrend" in result
        assert len(result["monthlyTrend"]) == 6

    def test_total_is_sum(self):
        result = get_carbon_stats()
        expected_total = sum(m["emissionsKg"] for m in result["monthlyTrend"])
        assert result["totalEmissionsKg"] == expected_total

    def test_saved_is_15_percent(self):
        result = get_carbon_stats()
        assert result["totalSavedKg"] == round(result["totalEmissionsKg"] * 0.15, 2)


class TestGenerateEsgCertificate:
    def test_rating_a_plus(self):
        data = {"totalEmissionsKg": 100, "totalSavedKg": 25}
        cert = generate_esg_certificate(data)
        assert cert["rating"] == "A+"
        assert cert["certificateId"].startswith("ESG-")

    def test_rating_a(self):
        data = {"totalEmissionsKg": 100, "totalSavedKg": 18}
        cert = generate_esg_certificate(data)
        assert cert["rating"] == "A"

    def test_rating_b(self):
        data = {"totalEmissionsKg": 100, "totalSavedKg": 12}
        cert = generate_esg_certificate(data)
        assert cert["rating"] == "B"

    def test_rating_c(self):
        data = {"totalEmissionsKg": 100, "totalSavedKg": 5}
        cert = generate_esg_certificate(data)
        assert cert["rating"] == "C"

    def test_zero_emissions(self):
        data = {"totalEmissionsKg": 0, "totalSavedKg": 0}
        cert = generate_esg_certificate(data)
        assert cert["rating"] == "C"

    def test_company_name_default(self):
        data = {"totalEmissionsKg": 100, "totalSavedKg": 25}
        cert = generate_esg_certificate(data)
        assert cert["companyName"] == "N/A"

    def test_company_name_provided(self):
        data = {"totalEmissionsKg": 100, "totalSavedKg": 25, "companyName": "Booster Inc."}
        cert = generate_esg_certificate(data)
        assert cert["companyName"] == "Booster Inc."
