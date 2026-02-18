/**
 * Contract Copilot Page
 * 
 * Hito 3 — AI-powered contract management and risk analysis.
 * (Refactored H17 - Components extracted to /components/contracts/)
 */

import React, { useState, useMemo } from 'react';
import {
    useContracts,
    useContractStats,
    useCreateContract,
    useAnalyzeContract,
    useDeleteContract,
    Contract,
    CreateContractInput,
} from '../hooks/useContracts';

import { DashboardView } from '../components/contracts/DashboardView';
import { CreateContractView } from '../components/contracts/CreateContractView';
import { ContractDetailView } from '../components/contracts/ContractDetailView';

// ============================================
// Main Page
// ============================================

type ViewState = 'dashboard' | 'create' | 'detail';

const ContractCopilotPage: React.FC = () => {
    const [view, setView] = useState<ViewState>('dashboard');
    const [selectedContractId, setSelectedContractId] = useState<string | null>(null);
    const [statusFilter, setStatusFilter] = useState<string>('');

    // Queries
    const { data: contracts = [], isLoading: contractsLoading } = useContracts(statusFilter || undefined);
    const { data: stats } = useContractStats();

    // Mutations
    const createMutation = useCreateContract();
    const analyzeMutation = useAnalyzeContract();
    const deleteMutation = useDeleteContract();

    // Selected contract from list
    const selectedContract = useMemo(
        () => contracts.find((c: Contract) => c.id === selectedContractId) || null,
        [contracts, selectedContractId]
    );

    const handleCreateContract = (input: CreateContractInput) => {
        createMutation.mutate(input, {
            onSuccess: (data) => {
                setSelectedContractId(data.id);
                setView('detail');
            },
        });
    };

    const handleAnalyze = (id: string) => {
        analyzeMutation.mutate(id, {
            onSuccess: (data) => {
                setSelectedContractId(data.id);
                setView('detail');
            },
        });
    };

    const handleDelete = (id: string) => {
        if (confirm('¿Eliminar este contrato permanentemente?')) {
            deleteMutation.mutate(id, {
                onSuccess: () => {
                    setSelectedContractId(null);
                    setView('dashboard');
                },
            });
        }
    };

    return (
        <div className="p-4 md:p-6 max-w-7xl mx-auto">
            {/* Header */}
            <div className="flex flex-col md:flex-row md:items-center justify-between mb-6 gap-4">
                <div>
                    <h1 className="text-2xl font-bold text-white flex items-center gap-2">
                        📜 Copiloto de Gestión Contractual
                    </h1>
                    <p className="text-sm text-[#a2abb3] mt-1">
                        Análisis inteligente de contratos y SLAs con IA
                    </p>
                </div>
                <div className="flex gap-2">
                    <button
                        onClick={() => setView('dashboard')}
                        className={`px-4 py-2 rounded-lg text-sm font-medium transition-colors ${view === 'dashboard' ? 'bg-purple-600 text-white' : 'bg-[#2c3035] text-[#a2abb3] hover:text-white'
                            }`}
                    >
                        📊 Dashboard
                    </button>
                    <button
                        onClick={() => setView('create')}
                        className={`px-4 py-2 rounded-lg text-sm font-medium transition-colors ${view === 'create' ? 'bg-purple-600 text-white' : 'bg-[#2c3035] text-[#a2abb3] hover:text-white'
                            }`}
                    >
                        ➕ Nuevo Contrato
                    </button>
                </div>
            </div>

            {/* Views */}
            {view === 'dashboard' && (
                <DashboardView
                    stats={stats}
                    contracts={contracts}
                    isLoading={contractsLoading}
                    statusFilter={statusFilter}
                    onStatusFilter={setStatusFilter}
                    onSelect={(id) => { setSelectedContractId(id); setView('detail'); }}
                    onAnalyze={handleAnalyze}
                    onDelete={handleDelete}
                    isAnalyzing={analyzeMutation.isPending}
                />
            )}
            {view === 'create' && (
                <CreateContractView
                    onSubmit={handleCreateContract}
                    isLoading={createMutation.isPending}
                    onCancel={() => setView('dashboard')}
                />
            )}
            {view === 'detail' && selectedContract && (
                <ContractDetailView
                    contract={selectedContract}
                    onAnalyze={() => handleAnalyze(selectedContract.id)}
                    onBack={() => setView('dashboard')}
                    onDelete={() => handleDelete(selectedContract.id)}
                    isAnalyzing={analyzeMutation.isPending}
                />
            )}
        </div>
    );
};

export default ContractCopilotPage;
