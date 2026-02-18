import React, { useState } from 'react';
import { CreateContractInput } from '../../hooks/useContracts';

interface CreateContractViewProps {
    onSubmit: (input: CreateContractInput) => void;
    isLoading: boolean;
    onCancel: () => void;
}

export const CreateContractView: React.FC<CreateContractViewProps> = ({ onSubmit, isLoading, onCancel }) => {
    const [form, setForm] = useState<CreateContractInput>({
        title: '',
        contractType: 'TRANSPORT_SERVICE',
        partyA: '',
        partyB: '',
        startDate: '',
        endDate: '',
        totalValue: undefined,
        currency: 'CLP',
        rawText: '',
    });

    const handleSubmit = (e: React.FormEvent) => {
        e.preventDefault();
        if (!form.title || !form.partyA || !form.partyB || !form.rawText) return;
        onSubmit(form);
    };

    const inputClass = "w-full bg-[#2c3035] border border-[#40474f] rounded-lg px-3 py-2 text-white text-sm focus:outline-none focus:border-purple-500 placeholder-[#6b7280]";
    const labelClass = "block text-xs font-medium text-[#a2abb3] mb-1";

    return (
        <form onSubmit={handleSubmit} className="max-w-3xl mx-auto space-y-6">
            <div className="bg-[#1a1d21] rounded-xl p-6 border border-[#2c3035]">
                <h2 className="text-lg font-semibold text-white mb-4">📝 Nuevo Contrato</h2>

                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                    <div className="md:col-span-2">
                        <label className={labelClass}>Título del Contrato *</label>
                        <input
                            className={inputClass}
                            placeholder="Ej: Contrato de Transporte Santiago-Valparaíso"
                            value={form.title}
                            onChange={e => setForm({ ...form, title: e.target.value })}
                            required
                        />
                    </div>
                    <div>
                        <label className={labelClass}>Tipo de Contrato</label>
                        <select
                            className={inputClass}
                            value={form.contractType}
                            onChange={e => setForm({ ...form, contractType: e.target.value })}
                        >
                            <option value="TRANSPORT_SERVICE">Servicio de Transporte</option>
                            <option value="FREIGHT_FORWARD">Freight Forwarding</option>
                            <option value="WAREHOUSE">Bodegaje</option>
                            <option value="MULTIMODAL">Multimodal</option>
                        </select>
                    </div>
                    <div>
                        <label className={labelClass}>Moneda</label>
                        <select
                            className={inputClass}
                            value={form.currency}
                            onChange={e => setForm({ ...form, currency: e.target.value })}
                        >
                            <option value="CLP">CLP (Peso Chileno)</option>
                            <option value="USD">USD (Dólar)</option>
                            <option value="UF">UF</option>
                        </select>
                    </div>
                    <div>
                        <label className={labelClass}>Parte A (Tu Empresa) *</label>
                        <input
                            className={inputClass}
                            placeholder="Nombre de la empresa"
                            value={form.partyA}
                            onChange={e => setForm({ ...form, partyA: e.target.value })}
                            required
                        />
                    </div>
                    <div>
                        <label className={labelClass}>Parte B (Contraparte) *</label>
                        <input
                            className={inputClass}
                            placeholder="Nombre de la contraparte"
                            value={form.partyB}
                            onChange={e => setForm({ ...form, partyB: e.target.value })}
                            required
                        />
                    </div>
                    <div>
                        <label className={labelClass}>Fecha de Inicio</label>
                        <input
                            type="date"
                            className={inputClass}
                            value={form.startDate}
                            onChange={e => setForm({ ...form, startDate: e.target.value })}
                        />
                    </div>
                    <div>
                        <label className={labelClass}>Fecha de Término</label>
                        <input
                            type="date"
                            className={inputClass}
                            value={form.endDate}
                            onChange={e => setForm({ ...form, endDate: e.target.value })}
                        />
                    </div>
                    <div>
                        <label className={labelClass}>Valor Total</label>
                        <input
                            type="number"
                            className={inputClass}
                            placeholder="Monto del contrato"
                            value={form.totalValue || ''}
                            onChange={e => setForm({ ...form, totalValue: e.target.value ? Number(e.target.value) : undefined })}
                        />
                    </div>
                </div>
            </div>

            <div className="bg-[#1a1d21] rounded-xl p-6 border border-[#2c3035]">
                <h2 className="text-lg font-semibold text-white mb-2">📄 Texto del Contrato *</h2>
                <p className="text-xs text-[#a2abb3] mb-3">Pega aquí el texto completo del contrato para análisis IA</p>
                <textarea
                    className={`${inputClass} min-h-[300px] font-mono text-xs leading-relaxed`}
                    placeholder="Pegue aquí el texto completo del contrato de transporte...

CONTRATO DE PRESTACIÓN DE SERVICIOS DE TRANSPORTE

PRIMERO: Las partes acuerdan...
SEGUNDO: Plazos y condiciones...
TERCERO: Penalidades...
..."
                    value={form.rawText}
                    onChange={e => setForm({ ...form, rawText: e.target.value })}
                    required
                />
                <p className="text-xs text-[#6b7280] mt-2 text-right">
                    {form.rawText.length.toLocaleString()} caracteres
                </p>
            </div>

            <div className="flex justify-end gap-3">
                <button
                    type="button"
                    onClick={onCancel}
                    className="px-4 py-2 bg-[#2c3035] text-[#a2abb3] rounded-lg hover:text-white transition-colors"
                >
                    Cancelar
                </button>
                <button
                    type="submit"
                    disabled={isLoading || !form.title || !form.partyA || !form.partyB || !form.rawText}
                    className="px-6 py-2 bg-purple-600 hover:bg-purple-700 text-white rounded-lg font-medium disabled:opacity-50 transition-colors"
                >
                    {isLoading ? '⏳ Creando...' : '📜 Crear Contrato'}
                </button>
            </div>
        </form>
    );
};
