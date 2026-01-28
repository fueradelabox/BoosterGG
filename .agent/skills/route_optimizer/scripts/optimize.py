import math

def calculate_logistics(distancia_km, peso_kg, tipo_combustible, tipo_vehiculo):
    # Especificaciones de Flota (Source: .agent/knowledge/fleet_specs.md)
    FLEET_SPECS = {
        "Furgón / Van": {"max_load": 1500, "base_consumption": 0.12},
        "Camión ¾": {"max_load": 3500, "base_consumption": 0.18},
        "Camión Plano": {"max_load": 10000, "base_consumption": 0.28},
        "Camión Refrigerado": {"max_load": 18000, "base_consumption": 0.35, "refrigerated": True},
        "Tractocamión (Articulado)": {"max_load": 28000, "base_consumption": 0.45}
    }

    # Normalizar entrada
    spec = FLEET_SPECS.get(tipo_vehiculo)
    if not spec:
        return {"error": f"Tipo de vehículo '{tipo_vehiculo}' no reconocido."}

    # 1. Validación de Carga
    load_status = "OK"
    if peso_kg > spec["max_load"]:
        return {"error": f"Sobrecarga: {peso_kg}kg excede la capacidad de {spec['max_load']}kg para {tipo_vehiculo}"}
    elif peso_kg > (spec["max_load"] * 0.95):
        load_status = "WARNING (Carga > 95%)"

    # 2. Cálculo de Consumo
    # Consumo base según specs
    base_consumption = spec["base_consumption"]
    
    # Factor de carga: 0.01 extra por cada 1000kg
    load_factor = (peso_kg / 1000) * 0.01
    
    # Incremento por sistema de refrigeración (automático si el vehículo lo requiere)
    es_refrigerado = spec.get("refrigerated", False)
    frigo_factor = 1.15 if es_refrigerado else 1.0
    
    total_consumo = (base_consumption + load_factor) * distancia_km * frigo_factor
    
    # Factores de emisión (kg CO2 por litro/unidad)
    emission_factors = {
        "Gasolina": 2.31,
        "Diesel": 2.68,
        "Híbrido": 1.5,
        "Eléctrico": 0.0 # Emisión directa 0
    }
    
    # Manejo especial para Eléctrico
    costo_unitario = 1100 # CLP Diesel/Gasolina Ref
    if tipo_combustible == "Eléctrico":
         # Conversión aprox: 1L equiv consumo energético ~ 10kWh? 
         # En specs dice: "Para vehículos eléctricos, el `Consumo Base` se calcula en kWh/km"
         # Asumiremos la entrada base_consumption ya es kWh/km si es eléctrico nativo, 
         # pero el dict tiene L/km. 
         # Simplificación: Mantenemos lógica de L/km equivalente para costo, pero CO2 = 0.
         co2_total = 0
    else:
        co2_total = total_consumo * emission_factors.get(tipo_combustible, 2.68)

    return {
        "litros_o_kwh_consumidos": round(total_consumo, 2),
        "co2_emitido_kg": round(co2_total, 2),
        "costo_estimado_clp": round(total_consumo * costo_unitario, 0),
        "validacion_carga": load_status,
        "meta": {
            "vehiculo": tipo_vehiculo,
            "capacidad_max": spec["max_load"]
        }
    }

# Ejemplo de ejecución con datos actualizados
# Distancia Ñuñoa -> San Antonio aprox 110km
# Carga: 14989 kg
# Vehiculo: Camión Refrigerado (Capacidad 18000)
resultado = calculate_logistics(110, 14989, "Diesel", "Camión Refrigerado")
print(resultado)