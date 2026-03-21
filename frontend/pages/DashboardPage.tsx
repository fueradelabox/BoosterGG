
import React, { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { CheckCircleIcon, TruckIconPhosphor, WarningCircleIcon, UsersIcon, PackageIconPhosphor, GearIcon, IdentificationBadgeIcon, ZapIcon, LeafIcon, ChartLineIcon, BrainIcon, LinkIcon } from '../components/icons';
import { useAuth } from '../contexts/AuthContext';
import { apiService } from '../services/apiService.config';
import { UserProfile, CargoOffer } from '../types';
import RoleBadge from '../components/RoleBadge';

interface KeyMetricCardProps {
  title: string;
  value: string;
  change?: string;
  changeType?: 'positive' | 'negative';
  description?: string;
}

const KeyMetricCard: React.FC<KeyMetricCardProps> = ({ title, value, change, changeType, description }) => (
  <div className="flex w-full min-w-[158px] flex-1 flex-col gap-2 rounded-xl p-4 sm:p-6 border border-[#40474f]">
    <p className="text-white text-sm sm:text-base font-medium leading-normal">{title}</p>
    <p className="text-white tracking-light text-xl sm:text-2xl font-bold leading-tight">{value}</p>
    {change && (
      <p className={`text-xs sm:text-base font-medium leading-normal ${changeType === 'positive' ? 'text-[#0bda5b]' : 'text-[#fa6238]'}`}>
        {change}
      </p>
    )}
    {description && <p className="text-xs text-[#a2abb3] mt-1">{description}</p>}
  </div>
);

interface QuickAction {
  label: string;
  path: string;
  icon: React.FC<React.SVGProps<SVGSVGElement>>;
  style: string;
  roles: Array<string>;
}

const DashboardPage: React.FC = () => {
  const navigate = useNavigate();
  const { currentUser } = useAuth();
  const [metrics, setMetrics] = useState<KeyMetricCardProps[]>([]);
  const [isLoading, setIsLoading] = useState(true);

  useEffect(() => {
    const fetchDashboardData = async () => {
      if (!currentUser) return;
      setIsLoading(true);

      try {
        let userCount = 0;
        if (currentUser.role === 'Admin') {
          const userRes = await apiService.getUsers();
          userCount = userRes.success ? (userRes.data ?? []).length : 0;
        }

        const cargoRes = await apiService.getData<CargoOffer[]>('cargo');
        const allCargo = cargoRes.success ? (cargoRes.data ?? []) : [];

        let keyMetrics: KeyMetricCardProps[] = [];

        // Generic metrics for all roles
        keyMetrics.push({ title: "Salud del Sistema", value: "Óptima", change: "99.9% Uptime", changeType: "positive" });

        if (currentUser.role === 'Admin') {
          const activeCount = allCargo.filter(o => ['Pending', 'Matched', 'In Transit'].includes(o.status ?? '')).length;
          keyMetrics.unshift(
            { title: "Total Usuarios", value: `${userCount}`, change: "+2 hoy", changeType: "positive" },
            { title: "Cargas Activas", value: `${activeCount}`, description: "Ofertas y envíos en curso" },
            { title: "Rutas Optimizadas", value: "27", description: "Mediante IA hoy" }
          );
        }

        if (currentUser.role === 'Shipper') {
          const myOffers = allCargo.filter(o => o.shipperId === currentUser.id);
          const myPending = myOffers.filter(o => o.status === 'Pending').length;
          const myInTransit = myOffers.filter(o => o.status === 'In Transit').length;
          keyMetrics.unshift(
            { title: "Mis Cargas Pendientes", value: `${myPending}` },
            { title: "Mis Envíos en Tránsito", value: `${myInTransit}` }
          );
        }

        if (currentUser.role === 'Carrier') {
          const pendingOffers = allCargo.filter(o => o.status === 'Pending').length;
          keyMetrics.unshift(
            { title: "Ofertas Disponibles", value: `${pendingOffers}`, description: "Cargas esperando transporte" },
            { title: "Mi Reputación", value: `${currentUser.rating ?? 'N/A'} ★`, change: `${currentUser.completedTrips ?? 0} viajes`, changeType: 'positive' }
          );
        }

        setMetrics(keyMetrics);
      } catch (error) {
        console.error('Error fetching dashboard data:', error);
        setMetrics([{ title: "Salud del Sistema", value: "Error", description: "No se pudieron cargar las métricas" }]);
      } finally {
        setIsLoading(false);
      }
    };

    fetchDashboardData();
  }, [currentUser]);

  const quickActions: QuickAction[] = [
    { label: "Gestionar Usuarios", path: "/settings", icon: UsersIcon, style: "bg-blue-600 hover:bg-blue-700", roles: ['Admin'] },
    { label: "Crear Oferta de Carga", path: "/create-request", icon: PackageIconPhosphor, style: "bg-green-600 hover:bg-green-700", roles: ['Shipper'] },
    { label: "Buscar Cargas", path: "/loads", icon: TruckIconPhosphor, style: "bg-blue-600 hover:bg-blue-700", roles: ['Carrier'] },
    { label: "Ir a Mi Portal", path: "/portal/driver", icon: TruckIconPhosphor, style: "bg-green-600 hover:bg-green-700", roles: ['Driver'] },
    { label: "Ver Mis Envíos", path: "/shipments", icon: TruckIconPhosphor, style: "bg-[#2c3035] hover:bg-[#40474f]", roles: ['Shipper'] },
    { label: "Ver Mis Alertas", path: "/alerts", icon: WarningCircleIcon, style: "bg-yellow-600 hover:bg-yellow-700", roles: ['Admin', 'Shipper', 'Carrier', 'Driver'] },
    { label: "Análisis de Sostenibilidad", path: "/analytics", icon: LeafIcon, style: "bg-teal-600 hover:bg-teal-700", roles: ['Admin', 'Shipper', 'Carrier'] },
    { label: "Mi Perfil", path: "/settings", icon: GearIcon, style: "bg-[#2c3035] hover:bg-[#40474f]", roles: ['Shipper', 'Carrier'] },
  ];

  const filteredQuickActions = quickActions.filter(action => currentUser && action.roles.includes(currentUser.role));

  if (isLoading) {
    return <div className="text-center p-10">Cargando panel...</div>;
  }

  return (
    <div className="space-y-6">
      {/* Personalized Welcome */}
      <div className="bg-gradient-to-r from-[#1a1d21] to-[#2c3035] rounded-xl p-6 border border-[#40474f]">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div>
            <h1 className="text-2xl sm:text-3xl font-bold text-white mb-2">
              {getGreeting()}, {currentUser?.name?.split(' ')[0] || 'Usuario'}
            </h1>
            <p className="text-[#a2abb3] text-sm sm:text-base">
              {getRoleDescription()}
            </p>
          </div>
          <div className="flex items-center gap-3">
            <RoleBadge role={currentUser?.role || 'Shipper'} size="lg" />
          </div>
        </div>
      </div>

      {/* Key Metrics */}
      <div>
        <h2 className="text-white text-xl sm:text-[22px] font-bold leading-tight tracking-[-0.015em] px-0 pb-3 pt-2">Métricas Clave</h2>
        <div className="flex flex-col sm:flex-row flex-wrap gap-3 sm:gap-4">
          {metrics.map(metric => (
            <KeyMetricCard key={metric.title} {...metric} />
          ))}
        </div>
      </div>

      {/* Quick Actions */}
      {filteredQuickActions.length > 0 && (
        <div>
          <h2 className="text-white text-xl sm:text-[22px] font-bold leading-tight tracking-[-0.015em] px-0 pb-3 pt-5">Acciones Rápidas</h2>
          <div className="flex flex-col sm:flex-row flex-wrap gap-3 justify-start">
            {filteredQuickActions.map(action => (
              <button
                key={action.label}
                onClick={() => navigate(action.path)}
                className={`w-full sm:w-auto flex min-w-[84px] max-w-[480px] cursor-pointer items-center justify-center overflow-hidden rounded-xl h-12 sm:h-10 px-4 text-white text-sm font-bold leading-normal tracking-[0.015em] mobile-tap-target ${action.style}`}
              >
                {action.icon && <action.icon className="h-4 w-4 mr-2" />}
                <span className="truncate">{action.label}</span>
              </button>
            ))}
          </div>
        </div>
      )}

      {/* Real-time Activity - Coming Soon */}
      <div>
        <h2 className="text-white text-xl sm:text-[22px] font-bold leading-tight tracking-[-0.015em] px-0 pb-3 pt-5">Actividad en Tiempo Real</h2>
        <div className="bg-[#1a1d21] rounded-xl p-6 border border-[#40474f] text-center">
          <ZapIcon className="w-12 h-12 text-yellow-500 mx-auto mb-3 opacity-50" />
          <p className="text-[#a2abb3]">
            La actividad en tiempo real se mostrará aquí cuando comiences a operar.
          </p>
          <p className="text-xs text-[#6b7280] mt-2">
            Crea tu primer requerimiento o realiza un envío para ver la actividad.
          </p>
        </div>
      </div>
    </div>
  );

  function getGreeting() {
    const hour = new Date().getHours();
    if (hour < 12) return '¡Buenos días';
    if (hour < 18) return '¡Buenas tardes';
    return '¡Buenas noches';
  }

  function getRoleDescription() {
    if (!currentUser) return '';
    switch (currentUser.role) {
      case 'Admin':
        return 'Tienes acceso completo a la plataforma. Gestiona usuarios, monitorea operaciones y analiza predicciones.';
      case 'Shipper':
        return 'Gestiona tus cargas y envíos. Crea ofertas, haz seguimiento en tiempo real y optimiza rutas.';
      case 'Carrier':
        return 'Encuentra oportunidades de carga para tu flota. Optimiza rutas y maximiza tus viajes.';
      case 'Driver':
        return 'Gestiona tus viajes en curso y revisa alertas operativas. Accede a tu portal de conductor.';
      default:
        return 'Bienvenido a Booster 2.0';
    }
  }
};

export default DashboardPage;

