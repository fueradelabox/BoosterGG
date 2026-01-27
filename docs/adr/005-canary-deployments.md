# ADR-005: Canary Deployments with Cloud Run

## Status

**Accepted** - 2026-01-27

## Context

Booster 2.0 needs a deployment strategy that:

1. Minimizes risk of introducing bugs to production
2. Allows quick rollback if issues are detected
3. Enables gradual traffic migration
4. Works with Google Cloud Run infrastructure

Options evaluated:

- **Blue-Green Deployment** - Full traffic switch
- **Canary Deployment** - Gradual traffic split
- **Rolling Update** - Incremental pod replacement
- **Feature Flags** - Code-level control

## Decision

Implement **Canary Deployments** using Cloud Run's native traffic splitting:

### Deployment Flow

```mermaid
graph LR
    A[Build] --> B[Deploy No Traffic]
    B --> C[10% Canary]
    C --> D{Healthy?}
    D -->|Yes| E[25% Traffic]
    E --> F[50% Traffic]
    F --> G[100% Promote]
    D -->|No| H[Rollback]
```

### Traffic Split Strategy

| Stage | Stable | Canary | Duration |
|-------|--------|--------|----------|
| Initial Deploy | 100% | 0% | - |
| Canary Start | 90% | 10% | 15-30 min |
| Validation | 75% | 25% | 30 min |
| Confidence | 50% | 50% | 30 min |
| Promotion | 0% | 100% | - |

### Implementation

Script: `scripts/deploy-canary.sh`

- `./deploy-canary.sh canary` - Deploy with 10% traffic
- `./deploy-canary.sh set-traffic 25` - Increase to 25%
- `./deploy-canary.sh promote` - Full promotion
- `./deploy-canary.sh rollback` - Emergency rollback

## Consequences

### Positive

- ✅ Gradual risk exposure
- ✅ Real traffic validation
- ✅ Instant rollback capability
- ✅ Native Cloud Run support
- ✅ No additional infrastructure needed

### Negative

- ⚠️ Requires monitoring during rollout
- ⚠️ Database migrations need careful handling
- ⚠️ Longer deployment process

### Monitoring Requirements

During canary:

1. Error rate should stay < 1%
2. Latency p99 within 20% of baseline
3. No critical alerts triggered

## Integration with CI/CD

```yaml
# cloudbuild.yaml snippet
- name: 'bash'
  args: ['./scripts/deploy-canary.sh', 'canary']
  env:
    - 'GCP_PROJECT_ID=$PROJECT_ID'
    - 'IMAGE_TAG=$SHORT_SHA'
```

## References

- [Cloud Run Traffic Splitting](https://cloud.google.com/run/docs/rollouts-rollbacks-traffic-migration)
- [Canary Analysis](https://cloud.google.com/deploy/docs/deployment-strategies/canary)
