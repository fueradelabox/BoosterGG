# ADR-003: Google Maps Platform for Routing

## Status

**Accepted** - 2026-01-27

## Context

Booster 2.0's Smart Matching Engine requires:

1. Accurate distance calculations for cargo-vehicle matching
2. Real-time traffic information
3. Route optimization considering multiple waypoints
4. Geocoding for address validation

Options evaluated:

- **Google Maps Platform** - Industry standard, comprehensive API
- **Mapbox** - Good performance, lower cost for high volume
- **HERE** - Strong logistics focus, fleet management
- **OpenStreetMap** - Free, but limited real-time data

## Decision

Adopt **Google Maps Platform** with the following APIs:

| API | Purpose |
|-----|---------|
| Distance Matrix API | Calculate distances between origin/destination pairs |
| Directions API | Detailed route information with polylines |
| Geocoding API | Address to coordinates conversion |
| Routes API (v2) | Advanced routing with traffic predictions |

### Service Architecture

```
┌─────────────────┐
│   Matching      │
│   Service       │
└────────┬────────┘
         │
         ▼
┌─────────────────┐     ┌──────────────────┐
│  googlemaps.    │────▶│  Google Maps     │
│  service.ts     │     │  Platform APIs   │
└─────────────────┘     └──────────────────┘
         │
         ▼
┌─────────────────┐
│  Fallback:      │
│  Simulation     │
└─────────────────┘
```

### Fallback Strategy

When Google Maps API is unavailable:

- Use Haversine formula for distance estimation
- Apply 1.3x multiplier for road distance approximation
- Log warning for manual review

## Consequences

### Positive

- ✅ Highly accurate distance/time calculations
- ✅ Real-time traffic integration
- ✅ Well-documented, stable API
- ✅ Good match with Gemini AI integration (same ecosystem)

### Negative

- ⚠️ Cost per request (monitor usage carefully)
- ⚠️ Rate limits require caching strategy
- ⚠️ Vendor lock-in with Google ecosystem
- ⚠️ Requires API key security

### Cost Considerations

| API | Cost per 1000 requests |
|-----|----------------------|
| Distance Matrix | $5.00 (up to 10 elements) |
| Directions | $5.00 |
| Geocoding | $5.00 |

**Mitigation:**

- Implement caching for repeated routes
- Batch Distance Matrix requests
- Use Routes API v2 for better efficiency

## Implementation

- Service: `googlemaps.service.ts`
- Controller: `maps.controller.ts`
- Routes: `maps.routes.ts`
- Config: Environment variable `GOOGLE_MAPS_API_KEY`

## References

- [Google Maps Platform Pricing](https://cloud.google.com/maps-platform/pricing)
- [Distance Matrix API](https://developers.google.com/maps/documentation/distance-matrix)
- [Routes API v2](https://developers.google.com/maps/documentation/routes)
