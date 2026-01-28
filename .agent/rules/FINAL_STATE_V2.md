---
trigger: always_on
---

# PROJECT FINAL STATE V2 (Booster 2.0)

## ✅ Estado de Despliegue (Enero 2026) -> TRL 10

- **Backend API**: Desplegado en Cloud Run (`southamerica-west1`).
  - URL: `https://booster-backend-rzadkfstga-tl.a.run.app`
  - Health: `services.redis: "connected"`
- **Frontend**: Desplegado en Cloud Storage + CDN.
- **Worker**: Desplegado en Cloud Run.

## 🏗 Infraestructura Crítica

- **Redis**: Instancia `booster-redis` (Tier: Basic, IP: `10.131.223.227`).
- **Networking**: VPC Connector `booster-final` (Rango: `192.168.10.0/28`).
  - **NOTA**: Los conectores anteriores (`booster-connector`, `booster-conn-2`, `booster-conn-3`) fueron eliminados por fallos.
- **Seguridad**:
  - Rate Limiting: Habilitado (Redis Store).
  - Token Blacklist: Habilitado (Redis Set).

## 🛠 Configuración

- **Service Account**: `booster-agent`
- **Llave JSON**: `booster-agent-key.json` (Validado en MCP).

## 📜 Reglas de Mantenimiento

1. **NO TOCAR** la configuración de VPC Connector sin verificar conflictos de IP en `southamerica-west1`.
2. Mantener la cobertura de tests en `routing.service.ts` > 96%.
3. Cualquier cambio de infraestructura requiere actualización en `cloudbuild.yaml`.
