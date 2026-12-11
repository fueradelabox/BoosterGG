@AGENTS.md

# CLAUDE.md — BoosterGG (Booster 2.0)

Plataforma de carga sostenible: conecta generadores de carga con transportistas, prioriza retornos vacíos y traza la huella de carbono (según `README.md`). Decide Felipe Vicencio.

## Comandos

No hay `package.json` en la raíz: cada comando se corre dentro de `backend/` o de `frontend/`.

```bash
npm ci                                      # en backend/ y en frontend/; también en cada worktree nuevo
npx prisma generate --schema=prisma/schema  # backend/, antes del typecheck (así lo hace CI)
# lint: no hay (ningún script ni configuración de linter en backend/ ni en frontend/)
npx tsc --noEmit                            # typecheck, en backend/ y en frontend/
npm test -- --run                           # vitest, en backend/ y en frontend/
npm test -- --run <archivo>                 # un solo archivo de test (por confirmar: no está documentado en el repo)
npm run test:e2e -- --project=chromium      # frontend/, Playwright
npm run build                               # backend/ (tsup) y frontend/ (vite)
```

CI (`.github/workflows/ci.yml`) corre en push y en pull request a `main` y `develop`: typecheck, tests unitarios y build de frontend y backend, `npm audit` y E2E con Playwright. `security.yml` corre en push a `main` y `develop`, en pull request a `main` y cada semana: CodeQL, auditoría de dependencias, búsqueda de secretos, escaneo de imágenes y ZAP. Antes de dar algo por terminado, estos comandos terminan sin errores y su salida va en el PR.

## Trampas y decisiones

- En `ci.yml` varios pasos llevan `continue-on-error: true`: el typecheck del frontend, los tests unitarios de frontend y backend, `npm audit` y los E2E. Un CI en verde no prueba que esos pasos pasaron: córrelos localmente y lee su salida.
- `npm test` sin `-- --run` deja vitest en modo observador y no termina.
- `backend/package.json` declara `test:integration` con `vitest.integration.config.ts`, y ese archivo no está en `backend/`. No lo des por funcional.
- Un push a `main` despliega: `.github/workflows/deploy.yml` construye y despliega frontend y backend en cada push a `main`. Un push a `develop` despliega a staging (`deploy-staging.yml`). `deploy-prod.yml` corre al publicar un release o a mano, y pasa por el Environment `production`.
- `quick-push.sh` y `auto-update.sh` hacen `git add .`, commit y `git push origin main`. No los ejecutes.
- Hay más de una vía de despliegue en el repo (`deploy.sh`, `cloudbuild.yaml`, `backend/deploy-cloudrun.sh`, `infra/`, `scripts/deploy-canary.sh`, los workflows). Cuál es la vigente: por confirmar.
- Runtime: CI usa Node 20.x (`NODE_VERSION` en los workflows); el `README.md` dice Node 18 o superior. No hay `.nvmrc` ni `engines`.
- Las insignias y cifras del `README.md` (tests, vulnerabilidades) son texto fijo, no una medición.
- Hay carpetas `node_modules/` y `landing-page/node_modules/` versionadas, además de resultados de pruebas y reportes. No las edites ni las tomes como fuente; `.gitignore` solo excluye dos patrones.
- Los valores de entorno (`frontend/.env.production` y similares) no se copian a otros archivos ni a la documentación.
- El esquema de Prisma es una carpeta (`backend/prisma/schema`), por eso los scripts pasan `--schema=prisma/schema`.
- `.agent/` y `.agents/` contienen reglas y flujos escritos para otra herramienta de agentes, con rutas absolutas de otra máquina. Si se siguen aplicando: por confirmar. Varios de esos flujos incluyen `git push`; lo que dice este archivo manda.

## Fuente de verdad

Decisiones de arquitectura en `docs/adr/`. En la raíz y en `docs/` hay muchos informes y resúmenes con fecha: son fotos de un momento, no una especificación. Cuál documento es la referencia vigente: por confirmar. Nada de eso se reabre desde código; si una implementación lo contradice, detente y escala.

## Alcance y autonomía en este repo

- Sin preguntar: leer, editar, ramas (prefijos: por confirmar), commits, push de la rama de trabajo, PR en borrador, verificaciones.
- Requiere aprobación de Felipe Vicencio: fusionar a `main` o a `develop` (ambas despliegan), despliegues, migraciones de Prisma que tocan datos, secretos y proveedores externos, cambios en `infrastructure/` y en los workflows de despliegue.
- Nunca: push a `main` ni a `develop`, force-push, `--admin`, saltar checks o hooks, ejecutar los scripts de despliegue, de secretos o de push automático del repo.

## Qué se impone solo (y qué no)

- CI: los jobs de `ci.yml` y `security.yml` descritos arriba. Cuáles son obligatorios para fusionar: por confirmar.
- Protección de la rama principal: por confirmar. El archivo `protection.json` de la raíz describe una configuración (una aprobación, sin checks obligatorios), pero no prueba qué está aplicado en GitHub.
- Permisos del repo (`.claude/settings.json`): no hay.
- Hooks locales: ninguno versionado (no hay husky ni configuración de hooks en el repo).
- Solo texto (depende del agente): alcance, verificar antes de usar, nivel de terminado y cierre.

## Reglas comunes

Copia de las reglas generales (`~/.claude/CLAUDE.md` en los Mac de Felipe), porque las sesiones en la nube solo leen este archivo. Lo específico de este repo, arriba, manda sobre esta sección.

- Al empezar: `git fetch` y una rama creada desde la rama principal actualizada. Repite el pedido en una línea: qué harás y qué no, y con qué motivo si harás algo distinto.
- Alcance: haz exactamente lo pedido; lo no pedido se propone en una línea al cierre. Una sesión, un frente, una rama. Una decisión de producto abierta se pregunta una vez, con tu opción recomendada, antes de escribir código.
- Verificar antes de usar: toda función, ruta, columna, variable de entorno, flag o recurso se abre en su fuente antes de usarlo; lo que no abriste no lo escribas. «No lo encontré» no es «no existe»: busca por tres vías y di dónde. Ningún recurso se da por existente en otro entorno. Comentarios y documentación describen lo que el código hace hoy. Las cifras salen de un comando que muestras; lo estimado se dice.
- Antes de codificar: un cambio no trivial lleva plan con criterios de aceptación comprobables; la lógica crítica, test primero con rojo mostrado y referencia independiente de la implementación. Si el plan no sirve, detente y dilo.
- Autonomía: sin preguntar, leer, editar, ramas, commits, push de tu rama, PR en borrador y poner la rama al día con un merge de la principal. Pregunta una vez, con tu opción recomendada, por contratos públicos, migraciones que tocan datos, dependencias nuevas y deuda deliberada. Nunca, salvo que este archivo lo autorice: push a la rama principal, force-push, `--admin`, `--no-verify` u otra forma de saltar checks, fusionar, desplegar a producción, aplicar infraestructura o escribir en bases de producción, leer o escribir secretos. Lo que `.claude/settings.json` bloquea no se intenta por otra vía (`git -C`, `sh -c`, la API de GitHub).
- Bloqueo: unos 4 intentos con enfoques distintos; después detente y escala con qué probaste y qué falló. No cierres un turno con una pregunta si puedes seguir con lo que no depende de la respuesta.
- Trabajo en paralelo: una sesión por worktree (`claude -w <nombre>`); en un checkout nuevo corre primero el comando de instalación.
- Terminado: declara el nivel con evidencia (código: los comandos de verificación de arriba corridos en el momento; main: fusionado con los checks en verde; staging, si existe; prod: criterio comprobado con un dato real). Antes de declarar código, pide una revisión independiente (`/code-review` o un subagente que no escribió el cambio), contrastada con la spec si existe. Sin placeholders, `TODO` ni `catch` que traguen errores; un test que no puede fallar no es evidencia.
- Comunicación: en español; evidencia antes que narrativa; lo inferido se marca como inferido; una violación de estas reglas se declara.
- Cierre: cada entrega termina con este bloque y nada después:

      ## Cierre
      - Pedido: <una línea>
      - Hecho: <qué quedó, con PR o commit>
      - Nivel: código | main | staging | prod verificado
      - Evidencia: <comando y resultado, o enlace>
      - Sin verificar: <lista, o «nada»>
      - Te toca: <una decisión con mi opción recomendada, o «nada»>
