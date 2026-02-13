
// FIX: Added useMemo to React imports
import React, { useState, useCallback, useEffect, useMemo } from 'react';
import { LeafIcon, ZapIcon, PackageIconPhosphor, RouteIcon, CheckCircleIcon, BookOpenIcon } from '../components/icons';
import { BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, Legend, ResponsiveContainer } from 'recharts';
import { geminiService } from '../services/geminiService';
import { apiService } from '../services/apiService.config';
import { DEFAULT_ERROR_MESSAGE, INDUSTRY_BENCHMARKS, PLATFORM_AVERAGES } from '../constants';
import {
  CarbonFootprintAIAnalysis,
  EcoRoutesAIAnalysis,
  BackhaulAIAnalysis,
  OtherSustainabilityInitiative,
  OtherInitiativeAIAnalysis,
  EsgReport,
  Certification,
  EsgReportAIAnalysis,
  CertificationAIValidation
} from '../types';
import LoadingSpinner from '../components/LoadingSpinner';


const initialOtherInitiativesData: OtherSustainabilityInitiative[] = [
  {
    id: 'low_emission_vehicles',
    title: 'Vehículos de Bajas Emisiones en Red',
    description: 'Colaboración con transportistas que usan 25+ vehículos eléctricos y 40+ híbridos. Se priorizan en asignaciones cuando es factible.',
    dataForAI: { electricVehicles: 25, hybridVehicles: 40, priorityAssignment: 'factible' },
    aiAnalysis: null, isLoadingAI: false, errorAI: null,
  },
  {
    id: 'reverse_logistics_packaging',
    title: 'Logística Inversa y Optimización de Embalajes',
    description: 'Programas piloto para recolección y reciclaje de embalajes y fomento de uso de materiales sostenibles.',
    dataForAI: { programStatus: 'piloto activo', focusAreas: 'recolección, reciclaje, materiales sostenibles en embalajes' },
    aiAnalysis: null, isLoadingAI: false, errorAI: null,
  },
];

const mockEsgReportsData: EsgReport[] = [
  {
    id: 'ESG2023', title: 'Reporte Anual de Sostenibilidad 2023', type: 'ESG Annual Report', year: 2023, publicationDate: '2024-03-15',
    summaryDescription: 'Informe integral sobre el desempeño ambiental, social y de gobernanza de la empresa durante el año 2023, destacando avances en reducción de emisiones y programas comunitarios.',
    documentLink: 'simulated-esg-report-2023.html', aiAnalysis: null, isLoadingAI: false, errorAI: null,
  },
  {
    id: 'CDP2023', title: 'Reporte de Divulgación de Carbono (CDP) 2023', type: 'Carbon Disclosure Report', year: 2023, publicationDate: '2024-05-20',
    summaryDescription: 'Detalla las emisiones de GEI de Alcance 1, 2 y 3, así como las estrategias de mitigación y adaptación al cambio climático.',
    documentLink: 'simulated-cdp-report-2023.html', aiAnalysis: null, isLoadingAI: false, errorAI: null,
  }
];

const mockCertificationsData: Certification[] = [
  {
    id: 'ISO14001', name: 'ISO 14001:2015 - Sistema de Gestión Ambiental', issuingBody: 'SGS Global', issueDate: '2023-01-20', expiryDate: '2026-01-19',
    status: 'Active', verificationDetailsLink: '#', aiValidation: null, isLoadingAI: false, errorAI: null,
  },
  {
    id: 'BCORP', name: 'Certificación B Corporation', issuingBody: 'B Lab', issueDate: '2022-11-01', expiryDate: '2025-10-31',
    status: 'Pending AI Validation', aiValidation: null, isLoadingAI: false, errorAI: null,
  }
];

const getGenericSustainabilityData = () => ({
  totalTrips: 250,
  ecoOptimizedTrips: 180,
  fuelSavedByEcoRoutesPercent: 12,
  backhaulsFacilitated: 75,
  avgEmptyLegKmPerBackhaul: 280,
  co2ePerKmStandardKg: 0.65,
  monthlyEmissions: [
    { month: 'Ene', actualCo2eKg: 5500, baselineCo2eKg: 6000 }, { month: 'Feb', actualCo2eKg: 5200, baselineCo2eKg: 5800 },
    { month: 'Mar', actualCo2eKg: 5800, baselineCo2eKg: 6200 }, { month: 'Abr', actualCo2eKg: 5600, baselineCo2eKg: 6100 },
    { month: 'May', actualCo2eKg: 5300, baselineCo2eKg: 5900 }, { month: 'Jun', actualCo2eKg: 5000, baselineCo2eKg: 5500 },
  ],
  platform_co2PerKm_kg: PLATFORM_AVERAGES.CARRIER.co2PerKm_kg, platform_emptyRunPercentage: PLATFORM_AVERAGES.CARRIER.emptyRunPercentage,
  platform_averageLoadFactor_percent: PLATFORM_AVERAGES.CARRIER.averageLoadFactor_percent, platform_co2PerTonKm_kg: PLATFORM_AVERAGES.SHIPPER.co2PerTonKm_kg,
  platform_onTimeDelivery_percent: PLATFORM_AVERAGES.SHIPPER.onTimeDelivery_percent,
});

// --- Reusable Components ---
const cardBaseStyle = "bg-[#1a1f25] border border-[#40474f] shadow-lg rounded-xl p-4 sm:p-6 text-white";
const buttonPrimaryStyle = "w-full sm:w-auto bg-green-600 hover:bg-green-700 text-white font-semibold py-2.5 px-4 rounded-xl shadow-md transition duration-150 disabled:opacity-60 flex items-center justify-center mobile-tap-target";
const sectionTitleStyle = "text-xl sm:text-2xl font-semibold text-white mb-4 sm:mb-6";

const AIAnalysisSection: React.FC<{
  isLoading: boolean;
  error: string | null;
  analysisData: any;
  title: string;
  dataRenderer: () => React.ReactNode;
}> = ({ isLoading, error, analysisData, title, dataRenderer }) => (
  <div className="mt-3 sm:mt-4 p-3 sm:p-4 bg-green-500/5 border border-green-500/20 rounded-lg">
    <h4 className="text-sm sm:text-base font-semibold text-green-200 mb-1 sm:mb-2">{title}</h4>
    {isLoading && <div className="flex items-center text-xs sm:text-sm text-green-300"><LoadingSpinner size={4} /> Analizando...</div>}
    {error && <p className="text-red-400 text-xs sm:text-sm bg-red-900/30 p-2 rounded">{error}</p>}
    {analysisData && !isLoading && !error && dataRenderer()}
  </div>
);

// --- KPI Card Sub-component ---
const KpiCard: React.FC<{
  label: string; value: string | number; unit?: string; trend?: 'up' | 'down' | 'neutral';
  trendLabel?: string; color?: string;
}> = ({ label, value, unit, trend, trendLabel, color = 'green' }) => (
  <div className="bg-[#1f2328] border border-[#40474f] rounded-xl p-3 sm:p-4 flex flex-col">
    <span className="text-xs text-[#a2abb3] mb-1">{label}</span>
    <span className={`text-xl sm:text-2xl font-bold text-${color}-400`}>
      {value}{unit && <span className="text-sm font-normal ml-1">{unit}</span>}
    </span>
    {trendLabel && (
      <span className={`text-xs mt-1 ${trend === 'down' ? 'text-green-400' : trend === 'up' ? 'text-red-400' : 'text-blue-400'}`}>
        {trend === 'down' ? '↓' : trend === 'up' ? '↑' : '→'} {trendLabel}
      </span>
    )}
  </div>
);

// --- Progress Bar Sub-component ---
const ProgressBar: React.FC<{
  label: string; value: number; max: number; color?: string; suffix?: string;
}> = ({ label, value, max, color = '#22c55e', suffix = '%' }) => {
  const percentage = Math.min(100, (value / max) * 100);
  return (
    <div className="mb-3">
      <div className="flex justify-between text-xs text-[#a2abb3] mb-1">
        <span>{label}</span>
        <span className="text-white font-medium">{value}{suffix} / {max}{suffix}</span>
      </div>
      <div className="w-full bg-[#2a2f35] rounded-full h-2.5">
        <div className="h-2.5 rounded-full transition-all duration-700" style={{ width: `${percentage}%`, backgroundColor: color }} />
      </div>
    </div>
  );
};

// --- Main Page Component ---
const AnalyticsPage: React.FC = () => {
  const [isPageLoading, setIsPageLoading] = useState(true);
  const [otherInitiativesList, setOtherInitiativesList] = useState<OtherSustainabilityInitiative[]>([]);
  const [esgReportsList, setEsgReportsList] = useState<EsgReport[]>([]);
  const [certificationsList, setCertificationsList] = useState<Certification[]>([]);

  // AI analysis states for each section
  const [carbonAI, setCarbonAI] = useState<{ loading: boolean; error: string | null; data: CarbonFootprintAIAnalysis | null }>({ loading: false, error: null, data: null });
  const [ecoRoutesAI, setEcoRoutesAI] = useState<{ loading: boolean; error: string | null; data: EcoRoutesAIAnalysis | null }>({ loading: false, error: null, data: null });
  const [backhaulAI, setBackhaulAI] = useState<{ loading: boolean; error: string | null; data: BackhaulAIAnalysis | null }>({ loading: false, error: null, data: null });

  // Simulated data for charts and analysis
  const simulatedData = useMemo(() => getGenericSustainabilityData(), []);

  // Derived metrics
  const totalActualEmissions = useMemo(() => simulatedData.monthlyEmissions.reduce((sum, m) => sum + m.actualCo2eKg, 0), [simulatedData]);
  const totalBaselineEmissions = useMemo(() => simulatedData.monthlyEmissions.reduce((sum, m) => sum + m.baselineCo2eKg, 0), [simulatedData]);
  const emissionsSavedKg = totalBaselineEmissions - totalActualEmissions;
  const emissionsSavedPercent = ((emissionsSavedKg / totalBaselineEmissions) * 100).toFixed(1);
  const ecoRoutePercent = ((simulatedData.ecoOptimizedTrips / simulatedData.totalTrips) * 100).toFixed(0);
  const backhaulCo2SavedKg = useMemo(() => simulatedData.backhaulsFacilitated * simulatedData.avgEmptyLegKmPerBackhaul * simulatedData.co2ePerKmStandardKg, [simulatedData]);
  const emptyKmAvoided = simulatedData.backhaulsFacilitated * simulatedData.avgEmptyLegKmPerBackhaul;

  useEffect(() => {
    const loadData = async () => {
      setIsPageLoading(true);
      const [initiativesRes, reportsRes, certsRes] = await Promise.all([
        apiService.getData<OtherSustainabilityInitiative[]>('otherInitiatives'),
        apiService.getData<EsgReport[]>('esgReports'),
        apiService.getData<Certification[]>('certifications')
      ]);

      setOtherInitiativesList(initiativesRes.success && initiativesRes.data!.length > 0 ? initiativesRes.data! : initialOtherInitiativesData);
      if (initiativesRes.success && initiativesRes.data!.length === 0) apiService.initializeData('otherInitiatives', initialOtherInitiativesData);

      setEsgReportsList(reportsRes.success && reportsRes.data!.length > 0 ? reportsRes.data! : mockEsgReportsData);
      if (reportsRes.success && reportsRes.data!.length === 0) apiService.initializeData('esgReports', mockEsgReportsData);

      setCertificationsList(certsRes.success && certsRes.data!.length > 0 ? certsRes.data! : mockCertificationsData);
      if (certsRes.success && certsRes.data!.length === 0) apiService.initializeData('certifications', mockCertificationsData);

      setIsPageLoading(false);
    };
    loadData();
  }, []);

  // --- AI Analysis Handlers ---
  const handleCarbonAIAnalysis = useCallback(async () => {
    setCarbonAI({ loading: true, error: null, data: null });
    try {
      const prompt = `Analiza la huella de carbono de una plataforma logística chilena con los siguientes datos mensuales (Ene-Jun):
      Emisiones reales vs baseline: ${JSON.stringify(simulatedData.monthlyEmissions)}.
      Total ahorrado: ${emissionsSavedKg.toFixed(0)} kg CO₂e (${emissionsSavedPercent}%).
      Promedio plataforma: ${simulatedData.platform_co2PerKm_kg} kg CO₂/km.
      Benchmark industria: ${INDUSTRY_BENCHMARKS.CARRIER.co2PerKm_kg} kg CO₂/km.
      Responde estrictamente en formato JSON: {"trends_observed": "string con tendencias clave", "optimization_impact_summary": "string con resumen del impacto de optimización", "reduction_strategies": ["string con 3-4 estrategias concretas de reducción adicional"]}`;
      const result = await geminiService.generateText(prompt, { responseMimeType: "application/json" });
      const parsed = geminiService.parseJsonFromGeminiResponse<CarbonFootprintAIAnalysis>(result);
      if (!parsed) throw new Error("Formato de respuesta de IA inválido.");
      setCarbonAI({ loading: false, error: null, data: parsed });
    } catch (err) {
      setCarbonAI({ loading: false, error: err instanceof Error ? err.message : DEFAULT_ERROR_MESSAGE, data: null });
    }
  }, [simulatedData, emissionsSavedKg, emissionsSavedPercent]);

  const handleEcoRoutesAIAnalysis = useCallback(async () => {
    setEcoRoutesAI({ loading: true, error: null, data: null });
    try {
      const prompt = `Analiza el impacto de las rutas eco-eficientes en una operación logística chilena:
      Total viajes: ${simulatedData.totalTrips}. Viajes eco-optimizados: ${simulatedData.ecoOptimizedTrips} (${ecoRoutePercent}%).
      Ahorro combustible por eco-rutas: ${simulatedData.fuelSavedByEcoRoutesPercent}%.
      Factor carga promedio plataforma: ${simulatedData.platform_averageLoadFactor_percent}%.
      Benchmark industria: ${INDUSTRY_BENCHMARKS.CARRIER.averageLoadFactor_percent}%.
      Responde estrictamente en formato JSON: {"sustainability_impact_summary": "string con análisis detallado del impacto ambiental", "operational_efficiency_summary": "string con análisis de eficiencia operacional y recomendaciones"}`;
      const result = await geminiService.generateText(prompt, { responseMimeType: "application/json" });
      const parsed = geminiService.parseJsonFromGeminiResponse<EcoRoutesAIAnalysis>(result);
      if (!parsed) throw new Error("Formato de respuesta de IA inválido.");
      setEcoRoutesAI({ loading: false, error: null, data: parsed });
    } catch (err) {
      setEcoRoutesAI({ loading: false, error: err instanceof Error ? err.message : DEFAULT_ERROR_MESSAGE, data: null });
    }
  }, [simulatedData, ecoRoutePercent]);

  const handleBackhaulAIAnalysis = useCallback(async () => {
    setBackhaulAI({ loading: true, error: null, data: null });
    try {
      const prompt = `Analiza la reducción de viajes en vacío (backhauls) de una plataforma logística chilena:
      Backhauls facilitados: ${simulatedData.backhaulsFacilitated}.
      Km en vacío promedio evitados por backhaul: ${simulatedData.avgEmptyLegKmPerBackhaul} km.
      Total km vacíos evitados: ${emptyKmAvoided.toLocaleString()} km.
      CO₂e ahorrado: ${backhaulCo2SavedKg.toFixed(0)} kg (${(backhaulCo2SavedKg / 1000).toFixed(1)} toneladas).
      Porcentaje viajes vacíos plataforma: ${simulatedData.platform_emptyRunPercentage}%.
      Benchmark industria: ${INDUSTRY_BENCHMARKS.CARRIER.emptyRunPercentage}%.
      Responde estrictamente en formato JSON: {"co2e_saved_summary": "string con análisis del CO₂ ahorrado y equivalencias", "empty_km_reduced_summary": "string con análisis de km vacíos reducidos", "overall_sustainability_contribution": "string con contribución general a sostenibilidad y recomendaciones"}`;
      const result = await geminiService.generateText(prompt, { responseMimeType: "application/json" });
      const parsed = geminiService.parseJsonFromGeminiResponse<BackhaulAIAnalysis>(result);
      if (!parsed) throw new Error("Formato de respuesta de IA inválido.");
      setBackhaulAI({ loading: false, error: null, data: parsed });
    } catch (err) {
      setBackhaulAI({ loading: false, error: err instanceof Error ? err.message : DEFAULT_ERROR_MESSAGE, data: null });
    }
  }, [simulatedData, emptyKmAvoided, backhaulCo2SavedKg]);

  // SAFE STATE UPDATE HANDLER for async AI analysis
  const handleInitiativeAnalysis = useCallback(async (initiativeId: string) => {
    const initiative = otherInitiativesList.find(i => i.id === initiativeId);
    if (!initiative) return;

    setOtherInitiativesList(prev => prev.map(i => i.id === initiativeId ? { ...i, isLoadingAI: true, errorAI: null, aiAnalysis: null } : i));

    try {
      // Use real backend analysis
      const response = await apiService.analyzeSustainabilityInitiative(initiative.id);

      if (!response.success) {
        throw new Error(response.message || 'Error al analizar con IA');
      }

      const parsedData = response.data; // Backend returns the parsed JSON

      let updatedList: OtherSustainabilityInitiative[] = [];
      setOtherInitiativesList(currentList => {
        updatedList = currentList.map(i => i.id === initiativeId ? { ...i, aiAnalysis: parsedData, isLoadingAI: false } : i);
        return updatedList;
      });
      // specific update not needed as backend is source of truth, but we keep local state update for UI responsiveness
      // await apiService.updateData('otherInitiatives', updatedList); 
    } catch (err) {
      const errorMsg = err instanceof Error ? err.message : DEFAULT_ERROR_MESSAGE;
      let updatedList: OtherSustainabilityInitiative[] = [];
      setOtherInitiativesList(currentList => {
        updatedList = currentList.map(i => i.id === initiativeId ? { ...i, errorAI: errorMsg, isLoadingAI: false } : i);
        return updatedList;
      });
    }
  }, [otherInitiativesList]);

  // Similar safe handlers for ESG reports and Certifications...

  if (isPageLoading) {
    return <div className="text-center p-10 text-white"><LoadingSpinner /> Cargando análisis...</div>;
  }

  return (
    <div className="space-y-6 sm:space-y-8 text-[#a2abb3]">

      {/* =============================================
          1. HUELLA DE CARBONO (PLATAFORMA)
          ============================================= */}
      <section className={cardBaseStyle}>
        <h2 className={`${sectionTitleStyle} flex items-center`}>
          <LeafIcon className="h-6 w-6 sm:h-7 sm:w-7 mr-2 text-green-400" /> Huella de Carbono (Plataforma)
        </h2>

        {/* KPI Summary Cards */}
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 mb-5">
          <KpiCard label="Emisiones Totales" value={(totalActualEmissions / 1000).toFixed(1)} unit="ton CO₂e" color="white" />
          <KpiCard label="Ahorro vs Baseline" value={emissionsSavedPercent} unit="%" trend="down" trendLabel={`${(emissionsSavedKg / 1000).toFixed(1)} ton ahorradas`} />
          <KpiCard label="CO₂/km Plataforma" value={simulatedData.platform_co2PerKm_kg} unit="kg" trend="down" trendLabel={`Industria: ${INDUSTRY_BENCHMARKS.CARRIER.co2PerKm_kg} kg`} />
          <KpiCard label="Equiv. Árboles/Año" value={Math.round(emissionsSavedKg / 22)} trend="neutral" trendLabel="22 kg CO₂/árbol/año" color="green" />
        </div>

        {/* Monthly Emissions Chart */}
        <div className="bg-[#1f2328] border border-[#40474f] rounded-xl p-4 mb-4">
          <h3 className="text-sm font-semibold text-white mb-3">Emisiones Mensuales: Real vs Baseline (kg CO₂e)</h3>
          <ResponsiveContainer width="100%" height={260}>
            <BarChart data={simulatedData.monthlyEmissions} barCategoryGap="20%">
              <CartesianGrid strokeDasharray="3 3" stroke="#40474f" />
              <XAxis dataKey="month" stroke="#a2abb3" tick={{ fontSize: 12 }} />
              <YAxis stroke="#a2abb3" tick={{ fontSize: 12 }} />
              <Tooltip
                contentStyle={{ backgroundColor: '#1a1f25', border: '1px solid #40474f', borderRadius: '8px', color: '#fff' }}
                formatter={(value: number, name: string) => [`${value.toLocaleString()} kg`, name === 'baselineCo2eKg' ? 'Baseline' : 'Emisiones Reales']}
              />
              <Legend formatter={(value) => value === 'baselineCo2eKg' ? 'Baseline (sin optimizar)' : 'Emisiones Reales'} />
              <Bar dataKey="baselineCo2eKg" fill="#ef444480" radius={[4, 4, 0, 0]} />
              <Bar dataKey="actualCo2eKg" fill="#22c55e" radius={[4, 4, 0, 0]} />
            </BarChart>
          </ResponsiveContainer>
        </div>

        {/* AI Analysis Button */}
        <button onClick={handleCarbonAIAnalysis} disabled={carbonAI.loading} className={`${buttonPrimaryStyle} w-full text-xs sm:text-sm`}>
          {carbonAI.loading ? <LoadingSpinner size={5} /> : <ZapIcon className="h-4 w-4 sm:h-5 sm:w-5 mr-2" />}
          {carbonAI.loading ? "Analizando tendencias..." : "Analizar Huella con IA"}
        </button>
        {(carbonAI.data || carbonAI.error || carbonAI.loading) && (
          <AIAnalysisSection
            isLoading={carbonAI.loading} error={carbonAI.error}
            analysisData={carbonAI.data} title="Análisis IA: Huella de Carbono"
            dataRenderer={() => carbonAI.data && (
              <div className="text-xs sm:text-sm space-y-3 text-[#a2abb3]">
                <p><strong className="text-green-300">Tendencias:</strong> <span className="text-white">{carbonAI.data.trends_observed}</span></p>
                <p><strong className="text-green-300">Impacto Optimización:</strong> <span className="text-white">{carbonAI.data.optimization_impact_summary}</span></p>
                <div>
                  <strong className="text-green-300">Estrategias de Reducción:</strong>
                  <ul className="list-disc list-inside mt-1 space-y-1">
                    {carbonAI.data.reduction_strategies.map((s, i) => <li key={i} className="text-white">{s}</li>)}
                  </ul>
                </div>
              </div>
            )}
          />
        )}
      </section>

      {/* =============================================
          2. IMPACTO DE RUTAS ECO-EFICIENTES
          ============================================= */}
      <section className={cardBaseStyle}>
        <h2 className={`${sectionTitleStyle} flex items-center`}>
          <RouteIcon className="h-6 w-6 sm:h-7 sm:w-7 mr-2 text-blue-400" /> Impacto de Rutas Eco-Eficientes
        </h2>

        {/* KPI Summary */}
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 mb-5">
          <KpiCard label="Viajes Totales" value={simulatedData.totalTrips} color="blue" />
          <KpiCard label="Eco-Optimizados" value={simulatedData.ecoOptimizedTrips} trend="neutral" trendLabel={`${ecoRoutePercent}% del total`} color="blue" />
          <KpiCard label="Ahorro Combustible" value={simulatedData.fuelSavedByEcoRoutesPercent} unit="%" trend="down" trendLabel="vs rutas estándar" color="green" />
          <KpiCard label="Factor Carga" value={simulatedData.platform_averageLoadFactor_percent} unit="%" trend="neutral" trendLabel={`Industria: ${INDUSTRY_BENCHMARKS.CARRIER.averageLoadFactor_percent}%`} color="blue" />
        </div>

        {/* Progress Indicators */}
        <div className="bg-[#1f2328] border border-[#40474f] rounded-xl p-4 mb-4">
          <h3 className="text-sm font-semibold text-white mb-3">Métricas de Eco-Eficiencia</h3>
          <ProgressBar label="Viajes Eco-Optimizados" value={simulatedData.ecoOptimizedTrips} max={simulatedData.totalTrips} color="#3b82f6" suffix=" viajes" />
          <ProgressBar label="Factor de Carga" value={simulatedData.platform_averageLoadFactor_percent} max={100} color="#22c55e" />
          <ProgressBar label="Entrega a Tiempo" value={simulatedData.platform_onTimeDelivery_percent} max={100} color="#a855f7" />

          <div className="mt-4 grid grid-cols-2 gap-4">
            <div className="text-center p-3 bg-[#1a1f25] rounded-lg border border-blue-500/20">
              <p className="text-xs text-[#a2abb3]">CO₂/ton·km Plataforma</p>
              <p className="text-lg font-bold text-blue-400">{simulatedData.platform_co2PerTonKm_kg} <span className="text-xs font-normal">kg</span></p>
              <p className="text-xs text-green-400">↓ {((1 - simulatedData.platform_co2PerTonKm_kg / INDUSTRY_BENCHMARKS.SHIPPER.co2PerTonKm_kg) * 100).toFixed(0)}% mejor que industria</p>
            </div>
            <div className="text-center p-3 bg-[#1a1f25] rounded-lg border border-green-500/20">
              <p className="text-xs text-[#a2abb3]">Litros Combustible Ahorrados</p>
              <p className="text-lg font-bold text-green-400">~{Math.round(simulatedData.ecoOptimizedTrips * 3.5).toLocaleString()} <span className="text-xs font-normal">L</span></p>
              <p className="text-xs text-[#a2abb3]">Estimado basado en rutas optimizadas</p>
            </div>
          </div>
        </div>

        {/* AI Analysis Button */}
        <button onClick={handleEcoRoutesAIAnalysis} disabled={ecoRoutesAI.loading} className={`${buttonPrimaryStyle} bg-blue-600 hover:bg-blue-700 w-full text-xs sm:text-sm`}>
          {ecoRoutesAI.loading ? <LoadingSpinner size={5} /> : <ZapIcon className="h-4 w-4 sm:h-5 sm:w-5 mr-2" />}
          {ecoRoutesAI.loading ? "Analizando eficiencia..." : "Analizar Impacto Eco-Rutas con IA"}
        </button>
        {(ecoRoutesAI.data || ecoRoutesAI.error || ecoRoutesAI.loading) && (
          <AIAnalysisSection
            isLoading={ecoRoutesAI.loading} error={ecoRoutesAI.error}
            analysisData={ecoRoutesAI.data} title="Análisis IA: Rutas Eco-Eficientes"
            dataRenderer={() => ecoRoutesAI.data && (
              <div className="text-xs sm:text-sm space-y-3 text-[#a2abb3]">
                <p><strong className="text-blue-300">Impacto Ambiental:</strong> <span className="text-white">{ecoRoutesAI.data.sustainability_impact_summary}</span></p>
                <p><strong className="text-blue-300">Eficiencia Operacional:</strong> <span className="text-white">{ecoRoutesAI.data.operational_efficiency_summary}</span></p>
              </div>
            )}
          />
        )}
      </section>

      {/* =============================================
          3. REDUCCIÓN DE VIAJES EN VACÍO (BACKHAULS)
          ============================================= */}
      <section className={cardBaseStyle}>
        <h2 className={`${sectionTitleStyle} flex items-center`}>
          <PackageIconPhosphor className="h-6 w-6 sm:h-7 sm:w-7 mr-2 text-purple-400" /> Reducción de Viajes en Vacío (Backhauls)
        </h2>

        {/* KPI Summary */}
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 mb-5">
          <KpiCard label="Backhauls Facilitados" value={simulatedData.backhaulsFacilitated} color="purple" />
          <KpiCard label="Km Vacíos Evitados" value={emptyKmAvoided.toLocaleString()} trend="down" trendLabel={`${simulatedData.avgEmptyLegKmPerBackhaul} km/backhaul`} color="purple" />
          <KpiCard label="CO₂e Ahorrado" value={(backhaulCo2SavedKg / 1000).toFixed(1)} unit="ton" trend="down" trendLabel="Por eliminación de vacíos" color="green" />
          <KpiCard label="% Viajes Vacíos" value={simulatedData.platform_emptyRunPercentage} unit="%" trend="down" trendLabel={`Industria: ${INDUSTRY_BENCHMARKS.CARRIER.emptyRunPercentage}%`} color="purple" />
        </div>

        {/* Detailed Metrics */}
        <div className="bg-[#1f2328] border border-[#40474f] rounded-xl p-4 mb-4">
          <h3 className="text-sm font-semibold text-white mb-3">Desglose de Impacto</h3>
          <ProgressBar label="Viajes Vacíos vs Industria" value={simulatedData.platform_emptyRunPercentage} max={INDUSTRY_BENCHMARKS.CARRIER.emptyRunPercentage} color="#a855f7" />

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 mt-4">
            <div className="text-center p-3 bg-[#1a1f25] rounded-lg border border-purple-500/20">
              <p className="text-xs text-[#a2abb3] mb-1">Ahorro vs Industria</p>
              <p className="text-2xl font-bold text-purple-400">{INDUSTRY_BENCHMARKS.CARRIER.emptyRunPercentage - simulatedData.platform_emptyRunPercentage}%</p>
              <p className="text-xs text-green-400">Menos viajes vacíos</p>
            </div>
            <div className="text-center p-3 bg-[#1a1f25] rounded-lg border border-green-500/20">
              <p className="text-xs text-[#a2abb3] mb-1">Equivalencia Ecológica</p>
              <p className="text-2xl font-bold text-green-400">{Math.round(backhaulCo2SavedKg / 22)}</p>
              <p className="text-xs text-[#a2abb3]">Árboles equivalentes/año</p>
            </div>
            <div className="text-center p-3 bg-[#1a1f25] rounded-lg border border-blue-500/20">
              <p className="text-xs text-[#a2abb3] mb-1">Diesel Ahorrado</p>
              <p className="text-2xl font-bold text-blue-400">{Math.round(emptyKmAvoided * 0.35).toLocaleString()}</p>
              <p className="text-xs text-[#a2abb3]">Litros estimados</p>
            </div>
          </div>
        </div>

        {/* AI Analysis Button */}
        <button onClick={handleBackhaulAIAnalysis} disabled={backhaulAI.loading} className={`${buttonPrimaryStyle} bg-purple-600 hover:bg-purple-700 w-full text-xs sm:text-sm`}>
          {backhaulAI.loading ? <LoadingSpinner size={5} /> : <ZapIcon className="h-4 w-4 sm:h-5 sm:w-5 mr-2" />}
          {backhaulAI.loading ? "Analizando backhauls..." : "Analizar Reducción de Vacíos con IA"}
        </button>
        {(backhaulAI.data || backhaulAI.error || backhaulAI.loading) && (
          <AIAnalysisSection
            isLoading={backhaulAI.loading} error={backhaulAI.error}
            analysisData={backhaulAI.data} title="Análisis IA: Backhauls y Viajes en Vacío"
            dataRenderer={() => backhaulAI.data && (
              <div className="text-xs sm:text-sm space-y-3 text-[#a2abb3]">
                <p><strong className="text-purple-300">CO₂ Ahorrado:</strong> <span className="text-white">{backhaulAI.data.co2e_saved_summary}</span></p>
                <p><strong className="text-purple-300">Km Vacíos Reducidos:</strong> <span className="text-white">{backhaulAI.data.empty_km_reduced_summary}</span></p>
                <p><strong className="text-purple-300">Contribución Sostenibilidad:</strong> <span className="text-white">{backhaulAI.data.overall_sustainability_contribution}</span></p>
              </div>
            )}
          />
        )}
      </section>

      {/* =============================================
          4. OTRAS INICIATIVAS DE SOSTENIBILIDAD
          ============================================= */}
      <section className={cardBaseStyle}>
        <h2 className={`${sectionTitleStyle} flex items-center`}>
          <LeafIcon className="h-6 w-6 sm:h-7 sm:w-7 mr-2 text-teal-400" /> Otras Iniciativas de Sostenibilidad
        </h2>
        <div className="space-y-4 sm:space-y-6">
          {otherInitiativesList.map((initiative) => (
            <div key={initiative.id} className="p-3 sm:p-4 border border-[#40474f] rounded-xl bg-[#1f2328]">
              <h3 className="font-semibold text-white text-base sm:text-lg mb-1">{initiative.title}</h3>
              <p className="text-xs sm:text-sm text-[#a2abb3] mt-1 mb-2">{initiative.description}</p>
              <button
                onClick={() => handleInitiativeAnalysis(initiative.id)}
                disabled={initiative.isLoadingAI}
                className={`${buttonPrimaryStyle} bg-teal-600 hover:bg-teal-700 w-full text-xs sm:text-sm`}>
                {initiative.isLoadingAI ? <LoadingSpinner size={5} /> : <ZapIcon className="h-4 w-4 sm:h-5 sm:w-5 mr-2" />}
                {initiative.isLoadingAI ? "Analizando..." : "Analizar Impacto con IA"}
              </button>
              <AIAnalysisSection
                isLoading={initiative.isLoadingAI || false} error={initiative.errorAI || null}
                analysisData={initiative.aiAnalysis || null} title={`Análisis IA: ${initiative.title}`}
                dataRenderer={() => initiative.aiAnalysis && (
                  <div className="text-xs sm:text-sm space-y-2 text-[#a2abb3]">
                    <p><strong>Impacto Resumido:</strong> <span className="text-white">{initiative.aiAnalysis.impact_summary}</span></p>
                  </div>
                )}
              />
            </div>
          ))}
        </div>
      </section>

      {/* ESG and Certifications Section */}
    </div>
  );
};

export default AnalyticsPage;