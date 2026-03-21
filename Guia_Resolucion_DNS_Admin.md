# Guía de Resolución DNS — Portal Admin (`admin.boosterchile.com`)

> **Fecha**: 2026-03-19  
> **Problema**: `DNS_PROBE_FINISHED_NXDOMAIN` al acceder a `admin.boosterchile.com`  
> **Causa Raíz**: El dominio no tiene registros DNS configurados apuntando a Firebase Hosting.

---

## 1. Diagnóstico

### Evidencia
- **Screenshot**: `Captura_Admin_Portal_DNS_Error.png` — Error DNS capturado por Browser Subagent.
- **firebase.json**: El site `booster-admin-482101` está configurado con rewrites a Cloud Run services (`booster-frontend-admin` y `booster-fms-python`).
- **Otros dominios**: `shipper.boosterchile.com` y `driver.boosterchile.com` funcionan correctamente, lo que confirma que el problema es exclusivo del subdominio `admin`.

### Portales Firebase Hosting del Proyecto

| Site ID | Dominio Esperado | Estado |
|---|---|---|
| `booster-admin-482101` | `admin.boosterchile.com` | ❌ DNS no configurado |
| `booster-driver-482101` | `driver.boosterchile.com` | ✅ Funcional |
| `booster-shipper-482101` | `shipper.boosterchile.com` | ✅ Funcional |
| `booster-fleet-482101` | `fleet.boosterchile.com` | ⚠️ No verificado |
| `booster-api-482101` | `api.boosterchile.com` | ⚠️ No verificado |

---

## 2. Procedimiento de Resolución

### Paso 1: Verificar el estado del Custom Domain en Firebase

```bash
firebase hosting:sites:list --project big-cabinet-482101-s3
```

Si `booster-admin-482101` no tiene dominio custom asociado:

```bash
firebase hosting:channel:open --site booster-admin-482101 --project big-cabinet-482101-s3
```

### Paso 2: Agregar el Custom Domain en Firebase Console

1. Ir a **Firebase Console** → Proyecto `big-cabinet-482101-s3` → **Hosting**
2. Seleccionar el site `booster-admin-482101`
3. Click en **"Add custom domain"**
4. Ingresar: `admin.boosterchile.com`
5. Firebase mostrará los **registros DNS requeridos** (ver paso 3)

### Paso 3: Configurar Registros DNS en el Proveedor de Dominio

En el panel de administración DNS de `boosterchile.com`, crear los siguientes registros:

#### Opción A: Registro A (Recomendado por Firebase)

| Tipo | Host | Valor | TTL |
|---|---|---|---|
| `A` | `admin` | `151.101.1.195` | 3600 |
| `A` | `admin` | `151.101.65.195` | 3600 |

> [!NOTE]
> Las IPs exactas las proporciona Firebase al agregar el custom domain. Las IPs de arriba son las IPs estándar de Firebase Hosting — verificar en la consola.

#### Verificación de Propiedad (TXT)

Firebase puede solicitar un registro TXT para verificar la propiedad del dominio:

| Tipo | Host | Valor | TTL |
|---|---|---|---|
| `TXT` | `admin` | `hosting-site=booster-admin-482101` | 3600 |

> [!IMPORTANT]
> Este registro TXT es **temporal** — solo se necesita durante la verificación inicial. Firebase lo indicará explícitamente.

### Paso 4: Verificar la Propagación DNS

```bash
# Verificar registros A
dig admin.boosterchile.com A +short

# Verificar registro TXT
dig admin.boosterchile.com TXT +short

# Verificar desde DNS público (Google)
nslookup admin.boosterchile.com 8.8.8.8
```

### Paso 5: Confirmar SSL y Funcionamiento

Firebase Hosting provisiona automáticamente un certificado SSL (Let's Encrypt) una vez que los registros DNS estén propagados. Esto puede tomar **hasta 24 horas**.

```bash
# Verificar SSL
curl -I https://admin.boosterchile.com
```

---

## 3. Verificación de Otros Subdominios

Repetir el mismo procedimiento para cualquier subdominio que no esté configurado:

| Subdominio | Site ID Firebase | Registro A |
|---|---|---|
| `fleet.boosterchile.com` | `booster-fleet-482101` | Verificar |
| `api.boosterchile.com` | `booster-api-482101` | Verificar |

---

## 4. Referencia: Configuración Existente de firebase.json

```json
{
    "site": "booster-admin-482101",
    "rewrites": [
        { "source": "/api/**", "run": { "serviceId": "booster-fms-python", "region": "southamerica-west1" } },
        { "source": "**", "run": { "serviceId": "booster-frontend-admin", "region": "southamerica-west1" } }
    ]
}
```

La configuración de rewrites está correcta. El único problema es la **falta de registros DNS** que apunten `admin.boosterchile.com` al site de Firebase Hosting.
