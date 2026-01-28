# Especificaciones Técnicas de Flota - Booster 2.0

Esta tabla define los límites operativos y factores de eficiencia para el motor de optimización de Rutas IA.

| Tipo de Vehículo                    | Capacidad Máxima (kg) | Consumo Base (L/km) | Combustible Sugerido  | Sistema Frío        | Factor de Emisión CO2 |
| :----------------------------------- | :--------------------- | :------------------ | :-------------------- | :------------------- | :--------------------- |
| **Furgón / Van**              | 1,500                  | 0.12                | Gasolina / Eléctrico | No                   | Bajo                   |
| **Camión ¾**                 | 3,500                  | 0.18                | Diesel                | Opcional             | Medio                  |
| **Camión Plano**              | 10,000                 | 0.28                | Diesel                | No                   | Alto                   |
| **Camión Refrigerado**        | 18,000                 | 0.35                | Diesel                | **Sí (+15%)** | Muy Alto               |
| **Tractocamión (Articulado)** | 28,000                 | 0.45                | Diesel                | Opcional             | Crítico               |

## Notas de Validación

1. **Sobrecarga:** El Agente debe emitir un "Warning" si el `Peso Carga` ingresado supera el 95% de la `Capacidad Máxima`.
2. **Eficiencia Eléctrica:** Para vehículos eléctricos, el `Consumo Base` se calcula en kWh/km (Factor de conversión: 1L Diesel ≈ 10 kWh para fines de costo).
