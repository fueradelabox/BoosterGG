
import React, { Suspense, lazy } from 'react';
import { Routes, Route, Navigate, useLocation } from 'react-router-dom';
import Layout from './components/Layout';
import { AuthProvider } from './contexts/AuthContext';
import { ToastProvider } from './contexts/ToastContext';
import ProtectedRoute from './components/ProtectedRoute';
import RoleGuard from './components/RoleGuard';
import ErrorBoundary from './components/errors/ErrorBoundary';
import LoadingSpinner from './components/LoadingSpinner';
import { APIProvider } from '@vis.gl/react-google-maps';
import { GOOGLE_MAPS_API_KEY } from './config/maps.config';
import ToastContainer from './components/ToastContainer';
import { QueryProvider } from './providers/QueryProvider';
import MapsErrorHandler from './components/MapsErrorHandler';
import { I18nProvider } from './contexts/I18nContext';
import { IOSInstallPrompt } from './components/pwa/IOSInstallPrompt';

// Lazy load all pages for code splitting
const HomePage = lazy(() => import('./pages/HomePage'));
const DashboardPage = lazy(() => import('./pages/DashboardPage'));
const LoadOrchestrationPage = lazy(() => import('./pages/LoadOrchestrationPage'));
const VisibilitySecurityPage = lazy(() => import('./pages/VisibilitySecurityPage'));
const AnalyticsPage = lazy(() => import('./pages/SustainabilityPage'));
const SettingsPage = lazy(() => import('./pages/CollaborationPage'));
const AlertsPage = lazy(() => import('./pages/AlertsPage'));
const LoginPage = lazy(() => import('./pages/LoginPage'));
const RegisterPage = lazy(() => import('./pages/RegisterPage'));
const SmartMatchingPage = lazy(() => import('./pages/SmartMatchingPage')); // Booster 2.0
const CarbonDashboardPage = lazy(() => import('./pages/CarbonDashboardPage')); // Booster 2.0
const EcoRoutingPage = lazy(() => import('./pages/EcoRoutingPage')); // Booster 2.0 Eco-Routing
const PredictiveAnalyticsPage = lazy(() => import('./pages/PredictiveAnalyticsPage')); // Booster 2.0
const AnalyticsAssistantPage = lazy(() => import('./pages/AnalyticsAssistantPage')); // AAaaS
const ContractCopilotPage = lazy(() => import('./pages/ContractCopilotPage')); // Contract Copilot
const DocuBoosterPage = lazy(() => import('./pages/DocuBoosterPage')); // DocuBooster
const CarbonVaultPage = lazy(() => import('./pages/CarbonVaultPage')); // CarbonVault
const IntegrationsPage = lazy(() => import('./pages/IntegrationsPage')); // Integrations
const SimulatorPage = lazy(() => import('./pages/SimulatorPage')); // Digital Twin Simulator
const FleetPage = lazy(() => import('./pages/FleetPage')); // Carrier-specific
// Shipper workflow
const CreateShipmentRequestPage = lazy(() => import('./pages/CreateShipmentRequestPage'));
const MyRequestsPage = lazy(() => import('./pages/MyRequestsPage'));
// Carrier workflow
const AvailableRequestsPage = lazy(() => import('./pages/AvailableRequestsPage'));
const CarrierDashboard = lazy(() => import('./pages/CarrierDashboard'));
const CarrierCompanyDashboard = lazy(() => import('./pages/CarrierCompanyDashboard'));
const CarrierIndependentDashboard = lazy(() => import('./pages/CarrierIndependentDashboard'));
// Driver / Owner workflow
const DriverDashboard = lazy(() => import('./pages/DriverDashboard'));
const OwnerDriverDashboard = lazy(() => import('./pages/OwnerDriverDashboard'));
// ESG Certifier
const ESGCertifierDashboard = lazy(() => import('./pages/ESGCertifierDashboard'));
// Transport Observatory (public)
const TransportObservatoryPage = lazy(() => import('./pages/TransportObservatoryPage'));
// Booster Operator (internal)
const BoosterOperatorDashboard = lazy(() => import('./pages/BoosterOperatorDashboard'));
// Strategic Initiatives
const GreenFinancePage = lazy(() => import('./pages/GreenFinancePage'));
const DataLakeDashboard = lazy(() => import('./pages/DataLakeDashboard'));
// Phase 3: Differentiation & Scale
const ApiMarketplacePage = lazy(() => import('./pages/ApiMarketplacePage'));
const FleetGamificationPage = lazy(() => import('./pages/FleetGamificationPage'));
// Fase 7.1: Live Radar & ESG Dashboard
const LiveCommandCenter = lazy(() => import('./pages/LiveCommandCenter'));
const EsgDashboard = lazy(() => import('./pages/EsgDashboard'));
// SaaS Transport Portals
const DriverPortal = lazy(() => import('./pages/portals/DriverPortal'));
const ShipperPortal = lazy(() => import('./pages/portals/ShipperPortal'));
const FleetCommandPortal = lazy(() => import('./pages/portals/FleetCommandPortal'));
const AdminPortal = lazy(() => import('./pages/portals/AdminPortal'));


const App: React.FC = () => {
  const location = useLocation();
  return (
    <ErrorBoundary>
      <QueryProvider>
        <APIProvider apiKey={GOOGLE_MAPS_API_KEY}>
          <I18nProvider>
            <AuthProvider>
              <ToastProvider>
                <ToastContainer />
                <MapsErrorHandler />
                <IOSInstallPrompt />
                <Suspense fallback={<LoadingSpinner />}>
                  <Routes location={location} key={location.pathname}>
                    {/* Public routes that don't use the main layout */}
                    <Route path="/login" element={<LoginPage />} />
                    <Route path="/register" element={<RegisterPage />} />

                    {/* Routes that use the main layout */}
                    <Route element={<Layout />}>
                      {/* Publicly accessible route within the layout */}
                      <Route path="/" element={<HomePage />} />

                      {/* Protected routes within the layout */}
                      <Route element={<ProtectedRoute />}>
                        {/* ===== Universal (all authenticated users) ===== */}
                        <Route path="/dashboard" element={<DashboardPage />} />
                        <Route path="/alerts" element={<AlertsPage />} />
                        <Route path="/settings" element={<SettingsPage />} />
                        <Route path="/observatorio" element={<TransportObservatoryPage />} />

                        {/* ===== Shared: Admin + Shipper + Carrier ===== */}
                        <Route element={<RoleGuard allowedRoles={['Admin', 'Shipper', 'Carrier']} />}>
                          <Route path="/matching" element={<SmartMatchingPage />} />
                          <Route path="/carbon" element={<CarbonDashboardPage />} />
                          <Route path="/routes" element={<EcoRoutingPage />} />
                          <Route path="/analytics-assistant" element={<AnalyticsAssistantPage />} />
                          <Route path="/contracts" element={<ContractCopilotPage />} />
                          <Route path="/documents-ai" element={<DocuBoosterPage />} />
                          <Route path="/carbon-vault" element={<CarbonVaultPage />} />
                          <Route path="/analytics" element={<AnalyticsPage />} />
                          <Route path="/green-finance" element={<GreenFinancePage />} />
                          <Route path="/gamification" element={<FleetGamificationPage />} />
                        </Route>

                        {/* ===== Admin + Shipper ===== */}
                        <Route element={<RoleGuard allowedRoles={['Admin', 'Shipper']} />}>
                          <Route path="/create-request" element={<CreateShipmentRequestPage />} />
                          <Route path="/my-requests" element={<MyRequestsPage />} />
                          <Route path="/shipments" element={<VisibilitySecurityPage />} />
                          <Route path="/simulator" element={<SimulatorPage />} />
                        </Route>

                        {/* ===== Admin + Carrier ===== */}
                        <Route element={<RoleGuard allowedRoles={['Admin', 'Carrier']} />}>
                          <Route path="/opportunities" element={<AvailableRequestsPage />} />
                          <Route path="/carrier-dashboard" element={<CarrierDashboard />} />
                          <Route path="/carrier-company" element={<CarrierCompanyDashboard />} />
                          <Route path="/carrier-independent" element={<CarrierIndependentDashboard />} />
                          <Route path="/fleet" element={<FleetPage />} />
                          <Route path="/loads" element={<LoadOrchestrationPage />} />
                        </Route>

                        {/* ===== Admin + Driver ===== */}
                        <Route element={<RoleGuard allowedRoles={['Admin', 'Driver']} />}>
                          <Route path="/driver-dashboard" element={<DriverDashboard />} />
                          <Route path="/owner-driver-dashboard" element={<OwnerDriverDashboard />} />
                        </Route>

                        {/* ===== Admin-Only ===== */}
                        <Route element={<RoleGuard allowedRoles={['Admin']} />}>
                          <Route path="/predictions" element={<PredictiveAnalyticsPage />} />
                          <Route path="/integrations" element={<IntegrationsPage />} />
                          <Route path="/datalake" element={<DataLakeDashboard />} />
                          <Route path="/api-marketplace" element={<ApiMarketplacePage />} />
                        </Route>

                        {/* ===== Fase 7.1: Live Radar & ESG Dashboard ===== */}
                        <Route element={<RoleGuard allowedRoles={['Admin', 'Carrier']} />}>
                          <Route path="/live-radar" element={<LiveCommandCenter />} />
                        </Route>
                        <Route element={<RoleGuard allowedRoles={['Admin', 'Shipper', 'Carrier']} />}>
                          <Route path="/esg-dashboard" element={<EsgDashboard />} />
                        </Route>

                        {/* ===== ESG Certifier ===== */}
                        <Route element={<RoleGuard allowedRoles={['Admin', 'ESGCertifier']} />}>
                          <Route path="/esg-certifier" element={<ESGCertifierDashboard />} />
                        </Route>

                        {/* ===== RBAC-Protected SaaS Portals ===== */}
                        <Route element={<RoleGuard allowedRoles={['Driver']} />}>
                          <Route path="/portal/driver" element={<DriverPortal />} />
                        </Route>
                        <Route element={<RoleGuard allowedRoles={['Shipper']} />}>
                          <Route path="/portal/shipper" element={<ShipperPortal />} />
                        </Route>
                        <Route element={<RoleGuard allowedRoles={['Carrier']} />}>
                          <Route path="/portal/fleet" element={<FleetCommandPortal />} />
                        </Route>
                        <Route element={<RoleGuard allowedRoles={['Admin', 'Stakeholder', 'ESGCertifier', 'BoosterOperator']} />}>
                          <Route path="/portal/admin" element={<AdminPortal />} />
                          <Route path="/operator" element={<BoosterOperatorDashboard />} />
                        </Route>

                        {/* Old path redirects */}
                        <Route path="load-orchestration" element={<Navigate to="/loads" replace />} />
                        <Route path="visibility-security" element={<Navigate to="/shipments" replace />} />
                        <Route path="sustainability" element={<Navigate to="/analytics" replace />} />
                        <Route path="collaboration" element={<Navigate to="/settings" replace />} />
                      </Route>
                    </Route>

                    <Route path="*" element={<Navigate to="/" replace />} />
                  </Routes>
                </Suspense>
              </ToastProvider>
            </AuthProvider>
          </I18nProvider>
        </APIProvider>
      </QueryProvider>
    </ErrorBoundary>
  );
};

export default App;
