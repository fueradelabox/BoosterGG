---
description: Auditoría de seguridad completa del proyecto
---

# 🔒 Auditoría de Seguridad

## Prerrequisitos

- [ ] Acceso al repositorio
- [ ] npm/pnpm instalado
- [ ] Git instalado

## Pasos

// turbo

1. **Navegar al proyecto**

   ```bash
   cd ~/Desktop/Booster-2.0
   ```

2. **Auditar dependencias del backend**

   ```bash
   cd backend
   npm audit
   ```

   > ⚠️ Revisar vulnerabilidades HIGH y CRITICAL

3. **Intentar fix automático del backend**

   ```bash
   npm audit fix
   ```

   > Solo aplica fixes seguros (sin breaking changes)

4. **Auditar dependencias del frontend**

   ```bash
   cd ../frontend
   npm audit
   ```

5. **Intentar fix automático del frontend**

   ```bash
   npm audit fix
   ```

6. **Buscar secretos expuestos en el código**

   ```bash
   cd ~/Desktop/Booster-2.0
   grep -r "password\|secret\|api_key\|token" --include="*.ts" --include="*.tsx" --include="*.js" | grep -v "node_modules" | grep -v ".env" | head -20
   ```

   > 🚨 DETENER si encuentra credenciales hardcodeadas

7. **Buscar secretos en historial de Git**

   ```bash
   git log -p --all -S 'password' -- '*.ts' '*.json' | head -50
   ```

8. **Verificar .env.example no tiene valores reales**

   ```bash
   cat backend/.env.example
   cat frontend/.env.example 2>/dev/null || echo "No frontend .env.example"
   ```

   > Los valores deben ser placeholders, no reales

9. **Verificar headers de seguridad en backend**

   ```bash
   grep -r "helmet" backend/src/ | head -5
   ```

   > Debe estar importado y usado

10. **Verificar rate limiting**

    ```bash
    grep -r "rateLimit\|rate-limit" backend/src/ | head -5
    ```

11. **Verificar validación de inputs**

    ```bash
    grep -r "zod\|Joi\|yup" backend/src/ | head -10
    ```

12. **Verificar CORS configurado**

    ```bash
    grep -r "cors" backend/src/ | head -5
    ```

## Checklist de Revisión Manual

### Autenticación

- [ ] Passwords hasheados con bcrypt (cost >= 12)
- [ ] JWT con expiración corta (15-30 min)
- [ ] Refresh tokens implementados
- [ ] Logout invalida tokens

### Autorización

- [ ] Verificación de permisos en cada endpoint
- [ ] No hay IDOR vulnerabilities
- [ ] Admin routes protegidas

### Datos

- [ ] Queries parametrizadas (no SQL injection)
- [ ] XSS prevenido (escape de outputs)
- [ ] Datos sensibles no en logs

### Infraestructura

- [ ] HTTPS enforced
- [ ] Headers de seguridad configurados
- [ ] CORS restrictivo en producción

## Reporte

Generar reporte de auditoría:

```bash
echo "# Security Audit Report - $(date)" > security-report.md
echo "" >> security-report.md
echo "## npm audit - Backend" >> security-report.md
cd backend && npm audit --json >> ../security-report.md 2>&1
echo "" >> ../security-report.md
echo "## npm audit - Frontend" >> ../security-report.md
cd ../frontend && npm audit --json >> ../security-report.md 2>&1
```

## Resultado Esperado

```
✓ npm audit: 0 vulnerabilities (o solo low)
✓ No secretos en código fuente
✓ Helmet configurado
✓ Rate limiting activo
✓ Validación Zod en endpoints
✓ CORS restrictivo
```
