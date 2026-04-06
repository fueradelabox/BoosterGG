
import { MockUserCredentials } from "./types";

export const APP_NAME = "Booster 2.0";
export const APP_SUBTITLE = "Transporta más, impacta menos";

// Environment variables with validation
// Note: GEMINI_API_KEY has been moved to backend for security
export const GOOGLE_MAPS_API_KEY = import.meta.env.VITE_GOOGLE_MAPS_API_KEY || "";
export const API_BASE_URL = import.meta.env.VITE_API_BASE_URL || "https://booster-backend-rzadkfstga-tl.a.run.app";
export const FMS_API_URL = import.meta.env.VITE_FMS_API_URL || API_BASE_URL;

if (!GOOGLE_MAPS_API_KEY) {
  console.warn("⚠️ WARNING: VITE_GOOGLE_MAPS_API_KEY is not configured. Map functionalities will not work correctly.");
  console.info("Please set a valid Google Maps API key in .env.local file.");
}


export const NAV_ITEMS = [
  // Todos los usuarios autenticados
  { name: 'Inicio', path: '/', icon: 'HouseIcon', description: 'Página principal.', allowedRoles: ['Admin', 'Shipper', 'Carrier', 'Driver', 'Guest'] },
  { name: 'Panel', path: '/dashboard', icon: 'DashboardIcon', description: 'Métricas y actividades recientes.', allowedRoles: ['Admin', 'Shipper', 'Carrier', 'Driver'] },

  // ===== Portales SaaS (acceso directo desde sidebar) =====
  { name: 'Mi Portal', path: '/portal/driver', icon: 'TruckIconPhosphor', description: 'Portal del conductor.', allowedRoles: ['Driver'] },
  { name: 'Mi Portal', path: '/portal/shipper', icon: 'PackageIconPhosphor', description: 'Portal del generador de carga.', allowedRoles: ['Shipper'] },
  { name: 'Centro Comando', path: '/portal/fleet', icon: 'RouteIcon', description: 'Centro de comando de flota.', allowedRoles: ['Carrier'] },
  { name: 'Portal Admin', path: '/portal/admin', icon: 'GearIcon', description: 'Panel analítico de administración.', allowedRoles: ['Admin'] },

  // Shipper: Flujo completo de transporte
  { name: 'Nuevo Envío', path: '/create-request', icon: 'PackageIconPhosphor', description: 'Crea un requerimiento de transporte.', allowedRoles: ['Admin', 'Shipper'], isNew: true },
  { name: 'Mis Requerimientos', path: '/my-requests', icon: 'TruckIconPhosphor', description: 'Gestiona requerimientos y ofertas.', allowedRoles: ['Admin', 'Shipper'], isNew: true },
  { name: 'Seguimiento', path: '/shipments', icon: 'RouteIcon', description: 'Seguimiento de envíos en tiempo real.', allowedRoles: ['Admin', 'Shipper'] },

  // Carrier: Flujo completo de transporte
  { name: 'Oportunidades', path: '/opportunities', icon: 'ZapIcon', description: 'Encuentra cargas disponibles.', allowedRoles: ['Admin', 'Carrier'], isNew: true },
  { name: 'Mi Flota', path: '/fleet', icon: 'TruckIconPhosphor', description: 'Gestiona tus vehículos.', allowedRoles: ['Admin', 'Carrier'] },
  { name: 'Mis Servicios', path: '/loads', icon: 'PackageIconPhosphor', description: 'Servicios activos y completados.', allowedRoles: ['Admin', 'Carrier'] },

  // Booster 2.0 Features
  { name: 'Smart Matching', path: '/matching', icon: 'LinkIcon', description: 'Matching inteligente de carga.', allowedRoles: ['Admin', 'Shipper', 'Carrier'], isNew: true },
  { name: 'Huella Carbono', path: '/carbon', icon: 'LeafIcon', description: 'Dashboard de sostenibilidad.', allowedRoles: ['Admin', 'Shipper', 'Carrier'], isNew: true },
  { name: 'Rutas IA', path: '/routes', icon: 'RouteIcon', description: 'Optimización de rutas con IA.', allowedRoles: ['Admin', 'Shipper', 'Carrier'], isNew: true },
  { name: 'Predicciones', path: '/predictions', icon: 'BrainIcon', description: 'Analytics predictivo ML.', allowedRoles: ['Admin'], isNew: true },
  { name: 'Asistente IA', path: '/analytics-assistant', icon: 'BrainIcon', description: 'Consulta tus datos con lenguaje natural.', allowedRoles: ['Admin', 'Shipper', 'Carrier'], isNew: true },
  { name: 'Contratos', path: '/contracts', icon: 'ClipboardTextIcon', description: 'Copiloto de gestión contractual IA.', allowedRoles: ['Admin', 'Shipper', 'Carrier'], isNew: true },
  { name: 'Documentos IA', path: '/documents-ai', icon: 'FilePdfIcon', description: 'Extracción automática de documentos.', allowedRoles: ['Admin', 'Shipper', 'Carrier'], isNew: true },
  { name: 'CarbonVault', path: '/carbon-vault', icon: 'LockIcon', description: 'Certificación inmutable de carbono.', allowedRoles: ['Admin', 'Shipper', 'Carrier'], isNew: true },
  { name: 'Integraciones', path: '/integrations', icon: 'LinkIcon', description: 'Conecta con AIM, Rubik y Starlink.', allowedRoles: ['Admin'], isNew: true },
  { name: 'Simulador', path: '/simulator', icon: 'LightningIcon', description: 'What-if: rutas, flota, demanda.', allowedRoles: ['Admin', 'Shipper'], isNew: true },

  // Fase 7.1: Visual Frontier
  { name: 'Radar en Vivo', path: '/live-radar', icon: 'ChartLineIcon', description: 'Telemetría de flota en tiempo real.', allowedRoles: ['Admin', 'Carrier'], isNew: true },
  { name: 'Huella ESG', path: '/esg-dashboard', icon: 'LeafIcon', description: 'Certificados de emisiones Scope 3.', allowedRoles: ['Admin', 'Shipper', 'Carrier'], isNew: true },

  // Comunes
  { name: 'Alertas', path: '/alerts', icon: 'BellIcon', description: 'Alertas operativas.', allowedRoles: ['Admin', 'Shipper', 'Carrier', 'Driver'] },
  { name: 'Análisis', path: '/analytics', icon: 'ChartLineIcon', description: 'Métricas de rendimiento.', allowedRoles: ['Admin', 'Shipper', 'Carrier'] },

  // Configuración
  { name: 'Usuarios', path: '/settings', icon: 'GearIcon', description: 'Administra usuarios.', allowedRoles: ['Admin'] },
  { name: 'Configuración', path: '/settings', icon: 'GearIcon', description: 'Mi perfil.', allowedRoles: ['Shipper', 'Carrier'] },
];

export const DEFAULT_ERROR_MESSAGE = "Ocurrió un error inesperado. Por favor, inténtelo de nuevo más tarde.";
export const GEMINI_THINKING_BUDGET_LOW_LATENCY = 0;

// Mock user credentials — ONLY available in development builds.
// Tree-shaken from production bundle via import.meta.env.DEV guard.
export const MOCK_USERS_CREDENTIALS: MockUserCredentials[] = import.meta.env.DEV ? [
  {
    username: "admin",
    password: "password123",
    name: "Admin User",
    role: "Admin",
    companyName: "Booster 1.0 Platform"
  },
  {
    username: "shipper",
    password: "password123",
    name: "Shipper Example Co.",
    role: "Shipper",
    companyName: "Shipper Example Co."
  },
  {
    username: "carrier",
    password: "password123",
    name: "Carrier Express Services",
    role: "Carrier",
    companyName: "Carrier Express Services",
    certifications: ["RUTC Vigente", "Seguro Carga Total"],
    carrierProfileDetails: {
      fleet: [
        { id: "fleet1", vehicleType: 'Camión FTL', quantity: 5, capacityKg: 25000, capacityM3: 80, specialFeatures: ["GPS", "Rampa Hidráulica"] },
        { id: "fleet2", vehicleType: 'Camión Refrigerado', quantity: 2, capacityKg: 10000, capacityM3: 40, specialFeatures: ["GPS", "Control de Temperatura Avanzado"] }
      ],
      serviceAreas: "Región Metropolitana, V Región, VI Región",
      serviceTypesOffered: ["Carga General", "Carga Refrigerada", "Transporte Interurbano"],
      insurancePolicyNumber: "POL-CES-98765",
      operatingPermitIDs: "MTT-CES-001, SEREMI-SALUD-CES-002"
    }
  },
] : [];


// For SustainabilityPage Benchmarking
export const INDUSTRY_BENCHMARKS = {
  CARRIER: { co2PerKm_kg: 0.75, emptyRunPercentage: 25, averageLoadFactor_percent: 70 },
  SHIPPER: { co2PerTonKm_kg: 0.15, onTimeDelivery_percent: 92 }
};
export const PLATFORM_AVERAGES = { // Simulated average of other users on platform
  CARRIER: { co2PerKm_kg: 0.68, emptyRunPercentage: 20, averageLoadFactor_percent: 75 },
  SHIPPER: { co2PerTonKm_kg: 0.13, onTimeDelivery_percent: 95 }
};

// LocalStorage Keys (renamed from smartCargoApp to booster prefix)
export const LOCALSTORAGE_KEYS = {
  AUTH_TOKEN: 'booster_authToken',
  // Data keys below are now managed by apiService and can be deprecated for frontend use
  CARGO_OFFERS: 'booster_cargoOffers',
  VEHICLES: 'booster_vehicles',
  SHIPMENTS: 'booster_shipments',
  ALERTS: 'booster_alerts',
  USER_PROFILES: 'booster_userProfiles',
  PLATFORM_SETTINGS: 'booster_platformSettings',
  BLOCKCHAIN_LOG: 'booster_blockchainLog',
  OTHER_SUSTAINABILITY_INITIATIVES: 'booster_otherSustainabilityInitiatives',
  ESG_REPORTS: 'booster_esgReports',
  CERTIFICATIONS: 'booster_certifications',
};

// One-time migration from old 'smartCargoApp' prefix to 'booster'
(function migrateLocalStorageKeys() {
  if (typeof localStorage === 'undefined') return;
  try {
    Object.values(LOCALSTORAGE_KEYS).forEach(newKey => {
      const oldKey = newKey.replace('booster_', 'smartCargoApp_');
      const oldValue = localStorage.getItem(oldKey);
      if (oldValue && !localStorage.getItem(newKey)) {
        localStorage.setItem(newKey, oldValue);
        localStorage.removeItem(oldKey);
      }
    });
  } catch { /* ignore in SSR/test environments */ }
})();
