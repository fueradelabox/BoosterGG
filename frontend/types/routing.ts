/**
 * Routing & AI Types — Routes, Gemini suggestions, consolidation
 */

export interface OptimizedRoute {
    id: string;
    origin: string;
    destination: string;
    distanceKm: number;
    estimatedTimeHours: number;
    fuelConsumptionLiters: number;
    tollCosts: number;
    waypoints: string[];
    summary?: string;
}

export interface GeminiRouteSuggestion {
    route_name?: string;
    summary_description: string;
    estimated_distance_km?: string;
    estimated_duration_hours?: string;
    estimated_fuel_liters?: string;
    estimated_savings_fuel_percent?: number;
    estimated_time_reduction_hours?: number;
    key_considerations: string[];
    potential_risks_on_route?: string[];
    alternative_route_brief_summary?: string;
}

export interface GeminiRiskAnalysis {
    risk_level: 'Low' | 'Medium' | 'High';
    potential_risks: string[];
    mitigation_suggestions: string[];
}

// Types for Intelligent Cargo Consolidation
interface AIAnalysisResult {
    is_good_candidate: boolean;
    reasoning: string;
    suggestion_description: string;
    potential_benefit: string;
}

interface BaseSuggestion {
    id: string;
    status: 'SUGGESTED' | 'EVALUATING' | 'ACTIONED' | 'DISMISSED';
    aiAnalysis: AIAnalysisResult;
}

export interface LtlConsolidationSuggestion extends BaseSuggestion {
    type: 'LTL_CONSOLIDATION';
    involvedOfferIds: string[];
    combinedWeightKg?: number;
    combinedVolumeM3?: number;
}

export interface FtlBackhaulSuggestion extends BaseSuggestion {
    type: 'FTL_BACKHAUL';
    vehicleId: string;
    offerId: string;
}

export type ConsolidationSuggestion = LtlConsolidationSuggestion | FtlBackhaulSuggestion;

export interface GeminiLtlConsolidationResponse {
    is_good_candidate: boolean;
    reasoning: string;
    suggestion_description: string;
    potential_benefit: string;
}

export interface GeminiFtlBackhaulResponse {
    is_good_candidate: boolean;
    reasoning: string;
    suggestion_description: string;
    potential_benefit: string;
}

export interface GeminiForwardHaulResponse {
    is_compatible_for_forward_haul: boolean;
    reasoning: string;
    pickup_feasibility_notes?: string;
    delivery_alignment_notes?: string;
}
