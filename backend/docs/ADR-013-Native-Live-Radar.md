# ADR 013: Booster Native Live Radar Pivot (Redis Geospatial + WebSockets)

## Context
Google has officially denied Booster 2.0 commercial whitelisting for Fleet Engine due to insufficient ride volume. As a response to the CPO's mandate, we must pivot to an architecture that guarantees technological sovereignty and prevents platform disruption, while avoiding the exorbitant initial setup and variable costs of external fleet routing engines.

## Decision
We will completely amputate Google Fleet Engine from the codebase and implement **Booster Native Live Radar**:
1. **Redis Geospatial (Live Indexing)**: Utilize the `IOREDIS` singleton connection to manage the active fleet geometry with `GEOADD`.
2. **Metadata Aggregation**: Use `HSET` to persist the immediate state of vehicles (speed, ignition, cargo load) side-by-side with geospatial keys.
3. **RAM Cost Strategy**: Every metadata key pushed to Redis in the Radar system will feature an absolute 24-hour Time-To-Live (TTL) using `EXPIRE` to auto-clean up inactive devices and prevent connection sprawl or container OOM errors.
4. **Broadcast Architecture**: Employ the established Socket.io internal EventBus to push telemetry `vehicle:moved` to the frontend Control Tower seamlessly.

## Consequences
### Positive
- **Cost Reduction**: Replaces the variable cost of Fleet Engine usage with a near-zero marginal cost (we already pay for the Redis instance on GCP).
- **Data Sovereignty**: Eliminates vendor lock-in for critical fleet tracking capabilities.
- **Latency**: Sub-millisecond operations via Redis Pipelines replacing HTTPS API calls to Google.

### Negative
- **Routing Engine Deprecation**: We have to recalculate ETAs using Maps Distance Matrix manually since we lost the inherent ETA system of Fleet Engine.
- **Maintenance**: We now own the complete geospatial tracking infrastructure stack, making our team responsible for any memory leaks inside Redis.

## Status
**Accepted** - March 2026

## References
1. CPO Commercial Strategic Pivot Mandate
2. Booster 2.0 State Matrix V2
