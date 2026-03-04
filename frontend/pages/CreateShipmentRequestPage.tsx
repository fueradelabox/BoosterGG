/**
 * Booster 2.0 - Crear Requerimiento de Transporte
 * 
 * Página para que el Generador de Carga (Shipper) cree
 * un nuevo requerimiento de transporte
 */

import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useQueryClient } from '@tanstack/react-query';
import { useAuth } from '../contexts/AuthContext';
import { apiService } from '../services/apiService.config';
import { PackageIconPhosphor, RouteIcon, CalendarIcon, TruckIconPhosphor, CheckCircleIcon } from '../components/icons';
import RoleBadge from '../components/RoleBadge';
import { PaymentTerms, CreateServiceRequestInput } from '../types';
import { ORDERS_KEY } from '../hooks/queries/useOrders';
import { Map } from '@vis.gl/react-google-maps';
import PlaceAutocomplete from '../components/PlaceAutocomplete';
import Directions from '../components/Directions';

const CARGO_TYPES = [
    { value: 'general', label: 'Carga General' },
    { value: 'refrigerado', label: 'Refrigerado' },
    { value: 'fragil', label: 'Frágil' },
    { value: 'peligroso', label: 'Materiales Peligrosos' },
    { value: 'granel', label: 'Granel' },
    { value: 'contenedor', label: 'Contenedor' },
    { value: 'maquinaria', label: 'Maquinaria' },
    { value: 'vehiculos', label: 'Vehículos' },
];

const SPECIAL_REQUIREMENTS = [
    { value: 'refrigerado', label: 'Transporte Refrigerado' },
    { value: 'fragil', label: 'Manejo Especial (Frágil)' },
    { value: 'peligroso', label: 'Materiales Peligrosos' },
    { value: 'seguro', label: 'Seguro de Carga' },
    { value: 'aduanas', label: 'Trámites Aduaneros' },
    { value: 'urgente', label: 'Entrega Urgente' },
    { value: 'nocturno', label: 'Transporte Nocturno' },
    { value: 'rastreo', label: 'Rastreo GPS en Tiempo Real' },
];

const PAYMENT_TERMS_OPTIONS: { value: PaymentTerms; label: string }[] = [
    { value: 'IMMEDIATE', label: 'Pago Inmediato' },
    { value: 'ON_DELIVERY', label: 'Pago Contra Entrega' },
    { value: 'PAYMENT_15_DAYS', label: 'Pago a 15 días' },
    { value: 'PAYMENT_30_DAYS', label: 'Pago a 30 días' },
    { value: 'PAYMENT_45_DAYS', label: 'Pago a 45 días' },
    { value: 'PAYMENT_60_DAYS', label: 'Pago a 60 días' },
];

const CreateShipmentRequestPage: React.FC = () => {
    const navigate = useNavigate();
    const queryClient = useQueryClient();
    const { currentUser } = useAuth();
    const [step, setStep] = useState(1);
    const [isSubmitting, setIsSubmitting] = useState(false);
    const [error, setError] = useState<string | null>(null);
    const [formData, setFormData] = useState<Partial<CreateServiceRequestInput>>({
        origin: '',
        destination: '',
        cargoType: 'general',
        weightKg: 0,
        volumeM3: 0,
        specialRequirements: [],
        pickupDate: '',
        pickupTimeWindow: '08:00-12:00',
        deliveryDate: '',
        deliveryTimeWindow: '08:00-18:00',
        paymentTerms: 'PAYMENT_30_DAYS',
    });

    const [createdOrderId, setCreatedOrderId] = useState<string | null>(null);

    // Maps State
    const [originPlace, setOriginPlace] = useState<google.maps.places.PlaceResult | null>(null);
    const [destinationPlace, setDestinationPlace] = useState<google.maps.places.PlaceResult | null>(null);
    const [routeMetrics, setRouteMetrics] = useState<{ distance: string; duration: string } | null>(null);

    const handleInputChange = (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement>) => {
        const { name, value } = e.target;
        setFormData(prev => ({ ...prev, [name]: name === 'weightKg' || name === 'volumeM3' || name === 'budgetMin' || name === 'budgetMax' ? parseFloat(value) || 0 : value }));
    };

    const handleRequirementToggle = (value: string) => {
        setFormData(prev => {
            const current = prev.specialRequirements || [];
            if (current.includes(value)) {
                return { ...prev, specialRequirements: current.filter(r => r !== value) };
            }
            return { ...prev, specialRequirements: [...current, value] };
        });
    };

    const handleSubmit = async () => {
        setIsSubmitting(true);
        setError(null);

        try {
            const response = await apiService.createServiceRequest({
                origin: formData.origin || '',
                destination: formData.destination || '',
                cargoType: formData.cargoType || 'general',
                weightKg: formData.weightKg || 0,
                volumeM3: formData.volumeM3 || 0,
                specialRequirements: formData.specialRequirements,
                pickupDate: formData.pickupDate || '',
                pickupTimeWindow: formData.pickupTimeWindow,
                deliveryDate: formData.deliveryDate || '',
                deliveryTimeWindow: formData.deliveryTimeWindow,
                paymentTerms: formData.paymentTerms,
                budgetMin: formData.budgetMin,
                budgetMax: formData.budgetMax,
                cargoDescription: formData.cargoDescription,
            });

            if (!response.success || !response.data) {
                setError(response.message || 'Error al crear el requerimiento');
                setIsSubmitting(false);
                return;
            }

            // Success: Invalidate orders cache and move to Step 5
            setCreatedOrderId(response.data.id);
            queryClient.invalidateQueries({ queryKey: [...ORDERS_KEY] });
            setStep(5);
            setIsSubmitting(false);
        } catch (err) {
            setError('Error de conexión. Por favor intente nuevamente.');
            setIsSubmitting(false);
        }
    };

    const isStepValid = (stepNumber: number) => {
        switch (stepNumber) {
            case 1:
                return formData.origin && formData.destination;
            case 2:
                return formData.cargoType && formData.weightKg && formData.volumeM3;
            case 3:
                return formData.pickupDate && formData.deliveryDate;
            case 4:
                return true;
            default:
                return false;
        }
    };

    const renderStep1 = () => (
        <div className="space-y-6">
            <h2 className="text-xl font-semibold text-white flex items-center gap-2">
                <RouteIcon className="w-6 h-6 text-blue-400" />
                Origen y Destino
            </h2>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                <div>
                    <label htmlFor="shipment-origin" className="block text-sm font-medium text-[#a2abb3] mb-2">
                        Origen (Ciudad o Dirección)
                    </label>
                    <PlaceAutocomplete
                        placeholder="Buscar origen..."
                        onPlaceSelect={(place) => {
                            setOriginPlace(place);
                            if (place && place.formatted_address) {
                                setFormData(prev => ({ ...prev, origin: place.formatted_address }));
                            }
                        }}
                    />
                </div>

                <div>
                    <label htmlFor="shipment-destination" className="block text-sm font-medium text-[#a2abb3] mb-2">
                        Destino (Ciudad o Dirección)
                    </label>
                    <PlaceAutocomplete
                        placeholder="Buscar destino..."
                        onPlaceSelect={(place) => {
                            setDestinationPlace(place);
                            if (place && place.formatted_address) {
                                setFormData(prev => ({ ...prev, destination: place.formatted_address }));
                            }
                        }}
                    />
                </div>
            </div>

            {/* Mapa placeholder */}
            {/* Google Maps Integration */}
            <div className="bg-[#1a1d21] rounded-xl h-80 border border-[#40474f] overflow-hidden relative">
                <Map
                    defaultCenter={{ lat: -33.45694, lng: -70.64827 }}
                    defaultZoom={9}
                    gestureHandling={'greedy'}
                    disableDefaultUI={false}
                    mapId="create-request-map"
                    style={{ width: '100%', height: '100%' }}
                >
                    <Directions
                        origin={originPlace}
                        destination={destinationPlace}
                        onRouteCalculated={(metrics) => setRouteMetrics(metrics)}
                    />
                </Map>

                {/* Route Metrics Overlay */}
                {routeMetrics && (
                    <div className="absolute top-4 right-4 bg-[#1f2328]/90 backdrop-blur-sm p-4 rounded-xl border border-[#40474f] shadow-xl z-10">
                        <div className="text-sm text-[#a2abb3]">Distancia Estimada</div>
                        <div className="text-lg font-bold text-white mb-2">{routeMetrics.distance}</div>
                        <div className="text-sm text-[#a2abb3]">Tiempo Estimado</div>
                        <div className="text-lg font-bold text-white">{routeMetrics.duration}</div>
                    </div>
                )}
            </div>
        </div>
    );

    const renderStep2 = () => (
        <div className="space-y-6">
            <h2 className="text-xl font-semibold text-white flex items-center gap-2">
                <PackageIconPhosphor className="w-6 h-6 text-green-400" />
                Detalles de la Carga
            </h2>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                <div>
                    <label htmlFor="cargo-type" className="block text-sm font-medium text-[#a2abb3] mb-2">
                        Tipo de Carga
                    </label>
                    <select
                        id="cargo-type"
                        name="cargoType"
                        value={formData.cargoType}
                        onChange={handleInputChange}
                        aria-label="Seleccionar tipo de carga"
                        className="w-full px-4 py-3 bg-[#1a1d21] border border-[#40474f] rounded-lg text-white focus:border-blue-500 focus:outline-none"
                    >
                        {CARGO_TYPES.map(type => (
                            <option key={type.value} value={type.value}>{type.label}</option>
                        ))}
                    </select>
                </div>

                <div>
                    <label className="block text-sm font-medium text-[#a2abb3] mb-2">
                        Descripción (Opcional)
                    </label>
                    <input
                        type="text"
                        name="cargoDescription"
                        value={formData.cargoDescription || ''}
                        onChange={handleInputChange}
                        placeholder="Ej: Pallets de productos alimenticios"
                        className="w-full px-4 py-3 bg-[#1a1d21] border border-[#40474f] rounded-lg text-white placeholder-[#6b7280] focus:border-blue-500 focus:outline-none"
                    />
                </div>

                <div>
                    <label className="block text-sm font-medium text-[#a2abb3] mb-2">
                        Peso (kg)
                    </label>
                    <input
                        type="number"
                        name="weightKg"
                        value={formData.weightKg || ''}
                        onChange={handleInputChange}
                        placeholder="Ej: 5000"
                        className="w-full px-4 py-3 bg-[#1a1d21] border border-[#40474f] rounded-lg text-white placeholder-[#6b7280] focus:border-blue-500 focus:outline-none"
                    />
                </div>

                <div>
                    <label className="block text-sm font-medium text-[#a2abb3] mb-2">
                        Volumen (m³)
                    </label>
                    <input
                        type="number"
                        name="volumeM3"
                        value={formData.volumeM3 || ''}
                        onChange={handleInputChange}
                        placeholder="Ej: 20"
                        className="w-full px-4 py-3 bg-[#1a1d21] border border-[#40474f] rounded-lg text-white placeholder-[#6b7280] focus:border-blue-500 focus:outline-none"
                    />
                </div>
            </div>

            <div>
                <label className="block text-sm font-medium text-[#a2abb3] mb-3">
                    Requerimientos Especiales
                </label>
                <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
                    {SPECIAL_REQUIREMENTS.map(req => (
                        <button
                            key={req.value}
                            type="button"
                            onClick={() => handleRequirementToggle(req.value)}
                            className={`px-4 py-3 rounded-lg text-sm font-medium transition-colors ${formData.specialRequirements?.includes(req.value)
                                ? 'bg-blue-600 text-white border-blue-500'
                                : 'bg-[#1a1d21] text-[#a2abb3] border-[#40474f] hover:border-[#5a6270]'
                                } border`}
                        >
                            {req.label}
                        </button>
                    ))}
                </div>
            </div>
        </div>
    );

    const renderStep3 = () => (
        <div className="space-y-6">
            <h2 className="text-xl font-semibold text-white flex items-center gap-2">
                <CalendarIcon className="w-6 h-6 text-purple-400" />
                Fechas y Horarios
            </h2>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                <div>
                    <label htmlFor="pickup-date" className="block text-sm font-medium text-[#a2abb3] mb-2">
                        Fecha de Recogida
                    </label>
                    <input
                        id="pickup-date"
                        type="date"
                        name="pickupDate"
                        value={formData.pickupDate}
                        onChange={handleInputChange}
                        min={new Date().toISOString().split('T')[0]}
                        className="w-full px-4 py-3 bg-[#1a1d21] border border-[#40474f] rounded-lg text-white focus:border-blue-500 focus:outline-none"
                    />
                </div>

                <div>
                    <label htmlFor="pickup-time" className="block text-sm font-medium text-[#a2abb3] mb-2">
                        Ventana Horaria de Recogida
                    </label>
                    <select
                        id="pickup-time"
                        name="pickupTimeWindow"
                        value={formData.pickupTimeWindow}
                        onChange={handleInputChange}
                        aria-label="Seleccionar ventana horaria de recogida"
                        className="w-full px-4 py-3 bg-[#1a1d21] border border-[#40474f] rounded-lg text-white focus:border-blue-500 focus:outline-none"
                    >
                        <option value="08:00-12:00">Mañana (08:00 - 12:00)</option>
                        <option value="12:00-18:00">Tarde (12:00 - 18:00)</option>
                        <option value="08:00-18:00">Todo el día (08:00 - 18:00)</option>
                        <option value="flexible">Flexible</option>
                    </select>
                </div>

                <div>
                    <label htmlFor="delivery-date" className="block text-sm font-medium text-[#a2abb3] mb-2">
                        Fecha de Entrega
                    </label>
                    <input
                        id="delivery-date"
                        type="date"
                        name="deliveryDate"
                        value={formData.deliveryDate}
                        onChange={handleInputChange}
                        min={formData.pickupDate || new Date().toISOString().split('T')[0]}
                        className="w-full px-4 py-3 bg-[#1a1d21] border border-[#40474f] rounded-lg text-white focus:border-blue-500 focus:outline-none"
                    />
                </div>

                <div>
                    <label htmlFor="delivery-time" className="block text-sm font-medium text-[#a2abb3] mb-2">
                        Ventana Horaria de Entrega
                    </label>
                    <select
                        id="delivery-time"
                        name="deliveryTimeWindow"
                        value={formData.deliveryTimeWindow}
                        onChange={handleInputChange}
                        aria-label="Seleccionar ventana horaria de entrega"
                        className="w-full px-4 py-3 bg-[#1a1d21] border border-[#40474f] rounded-lg text-white focus:border-blue-500 focus:outline-none"
                    >
                        <option value="08:00-12:00">Mañana (08:00 - 12:00)</option>
                        <option value="12:00-18:00">Tarde (12:00 - 18:00)</option>
                        <option value="08:00-18:00">Todo el día (08:00 - 18:00)</option>
                        <option value="flexible">Flexible</option>
                    </select>
                </div>
            </div>
        </div>
    );

    const renderStep4 = () => (
        <div className="space-y-6">
            <h2 className="text-xl font-semibold text-white flex items-center gap-2">
                <TruckIconPhosphor className="w-6 h-6 text-yellow-400" />
                Condiciones de Pago y Presupuesto
            </h2>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                <div>
                    <label className="block text-sm font-medium text-[#a2abb3] mb-2">
                        Términos de Pago
                    </label>
                    <select
                        name="paymentTerms"
                        value={formData.paymentTerms}
                        onChange={handleInputChange}
                        className="w-full px-4 py-3 bg-[#1a1d21] border border-[#40474f] rounded-lg text-white focus:border-blue-500 focus:outline-none"
                    >
                        {PAYMENT_TERMS_OPTIONS.map(term => (
                            <option key={term.value} value={term.value}>{term.label}</option>
                        ))}
                    </select>
                </div>

                <div className="grid grid-cols-2 gap-4">
                    <div>
                        <label className="block text-sm font-medium text-[#a2abb3] mb-2">
                            Presupuesto Mín. (CLP)
                        </label>
                        <input
                            type="number"
                            name="budgetMin"
                            value={formData.budgetMin || ''}
                            onChange={handleInputChange}
                            placeholder="Opcional"
                            className="w-full px-4 py-3 bg-[#1a1d21] border border-[#40474f] rounded-lg text-white placeholder-[#6b7280] focus:border-blue-500 focus:outline-none"
                        />
                    </div>

                    <div>
                        <label className="block text-sm font-medium text-[#a2abb3] mb-2">
                            Presupuesto Máx. (CLP)
                        </label>
                        <input
                            type="number"
                            name="budgetMax"
                            value={formData.budgetMax || ''}
                            onChange={handleInputChange}
                            placeholder="Opcional"
                            className="w-full px-4 py-3 bg-[#1a1d21] border border-[#40474f] rounded-lg text-white placeholder-[#6b7280] focus:border-blue-500 focus:outline-none"
                        />
                    </div>
                </div>
            </div>

            {/* Resumen */}
            <div className="bg-[#1a1d21] rounded-xl p-6 border border-[#40474f]">
                <h3 className="text-lg font-semibold text-white mb-4">Resumen del Requerimiento</h3>
                <div className="grid grid-cols-2 gap-4 text-sm">
                    <div>
                        <p className="text-[#a2abb3]">Origen</p>
                        <p className="text-white font-medium">{formData.origin || '-'}</p>
                    </div>
                    <div>
                        <p className="text-[#a2abb3]">Destino</p>
                        <p className="text-white font-medium">{formData.destination || '-'}</p>
                    </div>
                    <div>
                        <p className="text-[#a2abb3]">Tipo de Carga</p>
                        <p className="text-white font-medium">{CARGO_TYPES.find(t => t.value === formData.cargoType)?.label || '-'}</p>
                    </div>
                    <div>
                        <p className="text-[#a2abb3]">Peso / Volumen</p>
                        <p className="text-white font-medium">{formData.weightKg} kg / {formData.volumeM3} m³</p>
                    </div>
                    <div>
                        <p className="text-[#a2abb3]">Recogida</p>
                        <p className="text-white font-medium">{formData.pickupDate || '-'}</p>
                    </div>
                    <div>
                        <p className="text-[#a2abb3]">Entrega</p>
                        <p className="text-white font-medium">{formData.deliveryDate || '-'}</p>
                    </div>
                </div>
            </div>
        </div>
    );

    const renderStep5 = () => (
        <div className="flex flex-col items-center justify-center py-12 text-center space-y-6">
            <div className="w-24 h-24 bg-green-500/10 rounded-full flex items-center justify-center mb-4">
                <CheckCircleIcon className="w-16 h-16 text-green-500" />
            </div>

            <div className="space-y-2">
                <h2 className="text-3xl font-bold text-white">¡Requerimiento Publicado!</h2>
                <p className="text-[#a2abb3] text-lg max-w-md mx-auto">
                    Tu requerimiento ha sido creado exitosamente y ahora es visible para los transportistas.
                </p>
                {createdOrderId && (
                    <div className="mt-4 p-3 bg-[#1a1d21] border border-[#40474f] rounded-lg inline-block">
                        <span className="text-[#a2abb3] mr-2">ID de Seguimiento:</span>
                        <span className="text-blue-400 font-mono font-bold">{createdOrderId}</span>
                    </div>
                )}
            </div>

            <div className="flex flex-col sm:flex-row gap-4 mt-8 w-full max-w-md">
                <button
                    onClick={() => navigate('/my-requests')}
                    className="flex-1 px-6 py-4 bg-blue-600 text-white rounded-xl font-bold hover:bg-blue-700 transition-colors shadow-lg shadow-blue-900/20"
                >
                    Ir a Mis Requerimientos
                </button>
                <button
                    onClick={() => {
                        setStep(1);
                        setFormData({
                            origin: '',
                            destination: '',
                            cargoType: 'general',
                            weightKg: 0,
                            volumeM3: 0,
                            specialRequirements: [],
                            pickupDate: '',
                            pickupTimeWindow: '08:00-12:00',
                            deliveryDate: '',
                            deliveryTimeWindow: '08:00-18:00',
                            paymentTerms: 'PAYMENT_30_DAYS',
                        });
                        setOriginPlace(null);
                        setDestinationPlace(null);
                        setRouteMetrics(null);
                        setCreatedOrderId(null);
                    }}
                    className="flex-1 px-6 py-4 bg-[#1a1d21] text-white border border-[#40474f] rounded-xl font-bold hover:bg-[#2c3035] transition-colors"
                >
                    Crear Otro
                </button>
            </div>
        </div>
    );

    return (
        <div className="space-y-6">
            {/* Header */}
            <div className="bg-gradient-to-r from-blue-900/30 to-[#2c3035] rounded-xl p-6 border border-blue-500/20">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                    <div>
                        <div className="flex items-center gap-3 mb-2">
                            <PackageIconPhosphor className="w-8 h-8 text-blue-400" />
                            <h1 className="text-2xl sm:text-3xl font-bold text-white">Nuevo Requerimiento</h1>
                        </div>
                        <p className="text-[#a2abb3]">
                            Crea un requerimiento de transporte y recibe ofertas de transportistas verificados.
                        </p>
                    </div>
                    <RoleBadge role="Shipper" size="lg" />
                </div>
            </div>

            {/* Progress Steps */}
            <div className="flex items-center justify-between px-4">
                {[1, 2, 3, 4].map((s) => (
                    <React.Fragment key={s}>
                        <div className="flex flex-col items-center">
                            <div
                                className={`w-10 h-10 rounded-full flex items-center justify-center font-bold ${s < step ? 'bg-green-600 text-white' :
                                    s === step ? 'bg-blue-600 text-white' :
                                        'bg-[#2c3035] text-[#a2abb3]'
                                    }`}
                            >
                                {s < step ? <CheckCircleIcon className="w-6 h-6" /> : s}
                            </div>
                            <span className={`text-xs mt-2 ${s === step ? 'text-white' : 'text-[#a2abb3]'}`}>
                                {s === 1 ? 'Ruta' : s === 2 ? 'Carga' : s === 3 ? 'Fechas' : 'Pago'}
                            </span>
                        </div>
                        {s < 4 && <div className={`flex-1 h-1 mx-2 ${s < step ? 'bg-green-600' : 'bg-[#40474f]'}`} />}
                    </React.Fragment>
                ))}
            </div>

            {/* Form Content */}
            <div className="bg-[#2c3035] rounded-xl p-6 border border-[#40474f]">
                {step === 1 && renderStep1()}
                {step === 2 && renderStep2()}
                {step === 3 && renderStep3()}
                {step === 4 && renderStep4()}
                {step === 5 && renderStep5()}

                {/* Navigation Buttons */}
                {step < 5 && (
                    <div className="flex justify-between mt-8">
                        <button
                            onClick={() => setStep(s => Math.max(1, s - 1))}
                            disabled={step === 1}
                            className="px-6 py-3 bg-[#1a1d21] text-white rounded-lg font-medium disabled:opacity-50 disabled:cursor-not-allowed hover:bg-[#40474f] transition-colors"
                        >
                            Anterior
                        </button>

                        {step < 4 ? (
                            <button
                                onClick={() => setStep(s => Math.min(4, s + 1))}
                                disabled={!isStepValid(step)}
                                className="px-6 py-3 bg-blue-600 text-white rounded-lg font-medium disabled:opacity-50 disabled:cursor-not-allowed hover:bg-blue-700 transition-colors"
                            >
                                Siguiente
                            </button>
                        ) : (
                            <button
                                onClick={handleSubmit}
                                disabled={isSubmitting}
                                className="px-8 py-3 bg-green-600 text-white rounded-lg font-medium disabled:opacity-50 hover:bg-green-700 transition-colors flex items-center gap-2"
                            >
                                {isSubmitting ? (
                                    <>
                                        <div className="animate-spin rounded-full h-5 w-5 border-b-2 border-white" />
                                        Publicando...
                                    </>
                                ) : (
                                    <>
                                        <CheckCircleIcon className="w-5 h-5" />
                                        Publicar Requerimiento
                                    </>
                                )}
                            </button>
                        )}
                    </div>
                )}
            </div>
        </div>
    );
};

export default CreateShipmentRequestPage;
