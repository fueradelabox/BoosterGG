# ADR-008: Observability & Performance Standards

## Context

Booster 2.0 requires commercial-grade observability to guarantee SLAs for the logistics fleet.

## Decision

1. **Dashboards**: Implement "Booster SRE V1" in Cloud Monitoring.
    * **Latency p99**: Threshold < 500ms.
    * **Error Rate**: Threshold < 0.1% (5xx).
    * **Redis**: Connection count & Memory usage.
2. **Alerting**:
    * **Budget**: Alert at 50%, 80%, 90% and 100% of monthly budget ($50 USD).
    * **Availability**: Alert if `/health` fails for > 1 min.
3. **Performance Gating**:
    * CI/CD must fail if load tests show p95 latency > 500ms under 50 VU load.
    * Tool: k6.

## Status

Accepted
