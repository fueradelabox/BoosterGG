---
name: websocket_telemetry_engineer
description: "Implementa un EventBus interno, inicializa Socket.io en Express, conecta telemetría a WebSockets y crea un script radar para validar la emisión Push."
---

# Skill: WebSocket Telemetry Engineer

## Responsabilidades

1. Mantener el `eventBus.service.ts` como puente desacoplado entre ingesta y WebSockets
2. Emitir eventos `NEW_TELEMETRY` desde los motores de ingesta (TCP / HTTP)
3. Conectar el EventBus al `SocketService` existente para broadcast real-time
4. Crear scripts de prueba (Radar) para validar emisión Push E2E

## Restricciones

- **NO** importar `socket.io` dentro de controladores o gateway TCP — usar **solo** EventBus
- **NO** modificar la inicialización de `SocketService` (ya tiene JWT auth + Redis Pub/Sub)
- **NO** cambiar `server.listen()` por `app.listen()` — Socket.io requiere el httpServer nativo
- **NO** alterar el parser binario ni la lógica de Prisma de los motores de ingesta

## Archivos Clave

| Archivo | Propósito |
|---------|-----------|
| `src/services/eventBus.service.ts` | EventEmitter centralizado |
| `src/services/socket.service.ts` | Socket.io singleton (existente) |
| `src/iot/teltonikaGateway.ts` | Emisor TCP (Codec 8) |
| `src/controllers/mobile-telemetry.controller.ts` | Emisor HTTP (Mobile) |
| `src/iot/live-radar.ts` | Script de prueba WebSocket |
