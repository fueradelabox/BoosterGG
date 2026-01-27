# ADR-001: GLEC Framework for Carbon Emissions

## Status

**Accepted** - 2026-01-27

## Context

Booster 2.0 requires a standardized methodology for calculating carbon emissions from freight transport. Multiple frameworks exist:

- **GHG Protocol** - Broad corporate accounting standard
- **ISO 14064** - International standard for quantifying GHG emissions
- **GLEC Framework** - Global Logistics Emissions Council, specifically designed for logistics

Key requirements:

1. Accuracy for road freight transport in Chile
2. Support for multiple fuel types (diesel, electric, LPG, CNG)
3. Well-to-Wheel (WTW) emission accounting for ESG compliance
4. Industry recognition for certificate validity

## Decision

We adopt the **GLEC Framework v3.0** as our primary emission calculation methodology.

### Implementation Details

**Well-to-Wheel Emission Factors (kg CO2e/liter):**

| Fuel | TTW | WTW |
|------|-----|-----|
| Diesel | 2.67 | 3.24 |
| Gasoline | 2.31 | 2.80 |
| LPG | 1.61 | 1.95 |
| CNG | 2.02 | 2.59 |

**Electric Vehicles:**

- Chile grid factor: 0.38 kg CO2e/kWh (2024)
- Updated annually from Sistema Eléctrico Nacional (SEN)

**Fuel Consumption by Vehicle Type (L/100km):**

| Type | Base Consumption |
|------|------------------|
| TRUCK_FTL | 32 |
| TRUCK_LTL | 25 |
| VAN | 12 |
| REFRIGERATED | 38 |

## Consequences

### Positive

- ✅ Industry-standard methodology recognized globally
- ✅ Enables valid ESG certification
- ✅ Supports auditing and verification
- ✅ Compatible with ISO 14083 (in development)

### Negative

- ⚠️ Requires annual updates for grid emission factor
- ⚠️ Fuel consumption estimates may vary from actual
- ⚠️ Does not account for cargo weight variations (simplified model)

### Alternatives Considered

- **EPA SmartWay**: US-focused, less applicable to Chile
- **DEFRA Factors**: UK-focused, different vehicle classifications
- **Custom Model**: Lack of industry recognition

## References

- [GLEC Framework v3.0](https://www.smartfreightcentre.org/en/glec-framework/)
- [Smart Freight Centre](https://www.smartfreightcentre.org/)
- Carbon calculation: `carbon.service.ts`
