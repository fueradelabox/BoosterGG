# 🔐 Guía de Seguridad - Booster 2.0

## Resumen

Este documento describe las medidas de seguridad implementadas en Booster 2.0 y los procedimientos para mantener la postura de seguridad.

---

## 1. Arquitectura de Seguridad

```
┌──────────────────────────────────────────────────────────────────┐
│                        USUARIOS                                   │
└──────────────────────────┬───────────────────────────────────────┘
                           │ HTTPS
                           ▼
┌──────────────────────────────────────────────────────────────────┐
│                    CLOUD ARMOR (WAF)                              │
│  ┌──────────┐ ┌──────────┐ ┌──────────┐ ┌──────────┐            │
│  │ SQLi     │ │ XSS      │ │ RCE      │ │ Rate     │            │
│  │ Filter   │ │ Filter   │ │ Filter   │ │ Limiter  │            │
│  └──────────┘ └──────────┘ └──────────┘ └──────────┘            │
└──────────────────────────┬───────────────────────────────────────┘
                           │
                           ▼
┌──────────────────────────────────────────────────────────────────┐
│                    CLOUD RUN (Backend)                            │
│  ┌──────────┐ ┌──────────┐ ┌──────────┐ ┌──────────┐            │
│  │ Helmet   │ │ CORS     │ │ Rate     │ │ JWT      │            │
│  │ Headers  │ │ Policy   │ │ Limit    │ │ Auth     │            │
│  └──────────┘ └──────────┘ └──────────┘ └──────────┘            │
│                                                                   │
│  ┌──────────┐ ┌──────────┐ ┌──────────┐                         │
│  │ Input    │ │ Zod      │ │ Prisma   │                         │
│  │ Sanitize │ │ Validate │ │ ORM      │                         │
│  └──────────┘ └──────────┘ └──────────┘                         │
└──────────────────────────┬───────────────────────────────────────┘
                           │ VPC Connector
                           ▼
┌──────────────────────────────────────────────────────────────────┐
│                    CLOUD SQL (Private IP)                         │
│  ┌──────────────────────────────────────────────────┐            │
│  │ Encrypted at rest │ TLS in transit │ Backups    │             │
│  └──────────────────────────────────────────────────┘            │
└──────────────────────────────────────────────────────────────────┘
```

---

## 2. Medidas de Seguridad Implementadas

### 2.1 Autenticación

| Medida | Implementación | Archivo |
|--------|---------------|---------|
| JWT Tokens | HS256, 7 días expiry | `middleware/auth.ts` |
| Password Hashing | bcrypt (10 rounds) | `services/auth.service.ts` |
| Refresh Tokens | Rotación segura | `routes/auth.routes.ts` |
| Rate Limiting (Auth) | 5 req/15min | `middleware/rateLimit.ts` |

### 2.2 Headers de Seguridad (Helmet)

```javascript
// Configuración actual en index.ts
helmet({
  contentSecurityPolicy: {
    directives: {
      defaultSrc: ["'self'"],
      scriptSrc: ["'self'"],
      styleSrc: ["'self'", "'unsafe-inline'"],
      imgSrc: ["'self'", "data:", "https:"],
    }
  },
  crossOriginEmbedderPolicy: false,
  crossOriginResourcePolicy: { policy: "cross-origin" },
})
```

### 2.3 Validación de Entrada

- **Zod schemas** para validación de todos los endpoints
- **Prisma ORM** previene SQL injection
- **Sanitización** de inputs en controllers

### 2.4 CORS

```javascript
// Origins permitidos
CORS_ORIGIN: ["https://app.booster.cl", "http://localhost:5173"]
```

### 2.5 Rate Limiting

| Endpoint | Límite | Ventana |
|----------|--------|---------|
| `/api/auth/*` | 5 req | 15 min |
| `/api/gemini/*` | 20 req | 1 min |
| `/api/routes/*` | 20 req | 1 min |
| General API | 100 req | 1 min |

---

## 3. Escaneo de Seguridad Automatizado

### 3.1 SAST (Static Analysis)

**Herramienta**: GitHub CodeQL

**Ejecuta automáticamente** en cada push a main/develop.

```bash
# Manual (local)
npx codeql database create booster-db --language=javascript
npx codeql database analyze booster-db security-extended
```

### 3.2 Dependency Scanning

**Herramientas**: npm audit, Snyk

```bash
# Ejecutar localmente
cd frontend && npm audit --audit-level=high
cd backend && npm audit --audit-level=high

# Con Snyk
snyk test --all-projects
```

### 3.3 Secret Scanning

**Herramientas**: TruffleHog, Gitleaks

```bash
# Buscar secretos en el repositorio
trufflehog git file://. --only-verified
gitleaks detect --source .
```

### 3.4 Container Scanning

**Herramienta**: Trivy

```bash
# Escanear imagen Docker
trivy image booster-backend:latest
trivy image booster-frontend:latest
```

### 3.5 DAST (Dynamic Analysis)

**Herramienta**: OWASP ZAP

```bash
# Ejecutar scan baseline
docker run -t owasp/zap2docker-stable zap-baseline.py \
  -t https://api.booster.cl \
  -r report.html
```

---

## 4. WAF (Web Application Firewall)

### Cloud Armor configurado con

- ✅ SQL Injection protection (OWASP CRS)
- ✅ XSS protection
- ✅ Local/Remote File Inclusion protection
- ✅ Remote Code Execution protection
- ✅ Scanner detection
- ✅ Protocol attack protection
- ✅ Rate limiting (100 req/min/IP)
- ✅ DDoS protection (Layer 7)

### Configuración

Ver `infrastructure/waf.tf` para detalles completos.

---

## 5. Checklist de Auditoría de Seguridad

### 5.1 Pre-Auditoría (Preparación)

- [ ] Documentación de arquitectura actualizada
- [ ] Lista de endpoints API completa
- [ ] Acceso a logs y métricas
- [ ] Ambiente de staging disponible
- [ ] Credenciales de prueba preparadas

### 5.2 Autenticación y Autorización

- [ ] Tokens JWT implementados correctamente
- [ ] Refresh tokens con rotación
- [ ] Passwords hasheados con bcrypt
- [ ] Rate limiting en endpoints de auth
- [ ] Logout invalida tokens
- [ ] Roles y permisos verificados

### 5.3 Seguridad de API

- [ ] Validación de entrada en todos los endpoints
- [ ] Sanitización de output
- [ ] CORS configurado correctamente
- [ ] Headers de seguridad presentes
- [ ] Rate limiting activo
- [ ] Errores no exponen información sensible

### 5.4 Base de Datos

- [ ] Conexiones cifradas (TLS)
- [ ] Datos en reposo cifrados
- [ ] Queries parametrizadas (ORM)
- [ ] Backups automáticos activos
- [ ] Acceso restringido (VPC)
- [ ] Logs de auditoría habilitados

### 5.5 Infraestructura

- [ ] HTTPS obligatorio
- [ ] Certificados válidos
- [ ] WAF configurado
- [ ] Secrets en Secret Manager
- [ ] Service accounts con permisos mínimos
- [ ] VPC con reglas de firewall

### 5.6 Código

- [ ] Sin secrets en código
- [ ] Dependencias sin vulnerabilidades críticas
- [ ] CodeQL sin hallazgos de alta severidad
- [ ] Docker images sin CVEs críticos

---

## 6. Respuesta a Incidentes

### Severidades

| Nivel | Descripción | Tiempo de Respuesta |
|-------|-------------|---------------------|
| **P1** - Crítico | Brecha de datos, sistema comprometido | < 15 min |
| **P2** - Alto | Vulnerabilidad explotable | < 1 hora |
| **P3** - Medio | Vulnerabilidad teórica | < 24 horas |
| **P4** - Bajo | Mejora de seguridad | < 1 semana |

### Procedimiento P1/P2

1. **Contener** (0-15 min)
   - Revocar accesos comprometidos
   - Aislar sistemas afectados

2. **Evaluar** (15-60 min)
   - Determinar alcance
   - Identificar vector de ataque

3. **Remediar** (1-4 horas)
   - Aplicar parches
   - Rotar credenciales

4. **Recuperar** (4-24 horas)
   - Restaurar servicio
   - Verificar integridad

5. **Post-mortem** (1-7 días)
   - Documentar incidente
   - Implementar mejoras

---

## 7. Contactos de Seguridad

| Rol | Responsabilidad |
|-----|-----------------|
| Security Lead | Coordinación general |
| DevOps | Infraestructura y WAF |
| Backend Lead | Código y API |
| DBA | Base de datos |

Para reportar vulnerabilidades: <security@booster.cl>

---

## 8. Auditorías Programadas

| Tipo | Frecuencia | Próxima |
|------|------------|---------|
| SAST automatizado | Cada push | Continuo |
| Dependency scan | Semanal | Domingo 2AM |
| Penetration test | Trimestral | Próximo Q |
| Auditoría externa | Anual | TBD |
