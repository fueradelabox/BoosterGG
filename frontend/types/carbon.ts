/**
 * Carbon & Sustainability Types — Emissions, ESG, certifications, initiatives
 */

export interface CarbonFootprintAIAnalysis {
    trends_observed: string;
    optimization_impact_summary: string;
    reduction_strategies: string[];
}

export interface EcoRoutesAIAnalysis {
    sustainability_impact_summary: string;
    operational_efficiency_summary: string;
}

export interface BackhaulAIAnalysis {
    co2e_saved_summary: string;
    empty_km_reduced_summary: string;
    overall_sustainability_contribution: string;
}

export interface OtherInitiativeAIAnalysis {
    impact_summary: string;
    challenges: string[];
    next_steps_suggestions: string[];
}

export interface OtherSustainabilityInitiative {
    id: string;
    title: string;
    description: string;
    dataForAI: { [key: string]: string | number };
    aiAnalysis?: OtherInitiativeAIAnalysis | null;
    isLoadingAI?: boolean;
    errorAI?: string | null;
}

export interface EsgReport {
    id: string;
    title: string;
    type: 'ESG Annual Report' | 'Carbon Disclosure Report' | 'Water Usage Report' | 'Diversity & Inclusion Report';
    year: number;
    publicationDate: string;
    summaryDescription: string;
    documentLink?: string;
    aiAnalysis?: EsgReportAIAnalysis | null;
    isLoadingAI?: boolean;
    errorAI?: string | null;
}

export interface Certification {
    id: string;
    name: string;
    issuingBody: string;
    issueDate: string;
    expiryDate?: string;
    status: 'Active' | 'Expired' | 'Pending AI Validation' | 'AI Validated' | 'AI Validation Failed';
    verificationDetailsLink?: string;
    aiValidation?: CertificationAIValidation | null;
    isLoadingAI?: boolean;
    errorAI?: string | null;
}

export interface EsgReportAIAnalysis {
    key_achievements: string[];
    areas_for_improvement: string[];
    overall_esg_rating_impression: 'Strong' | 'Moderate' | 'Needs Improvement' | 'N/A';
}

export interface CertificationAIValidation {
    is_seemingly_valid_based_on_description: boolean;
    validation_summary: string;
    key_compliance_indicators_met: string[];
}

export interface CarbonImpactSummary {
    acceptedMatches: number;
    completedMatches: number;
    totalCarbonSavedKg: number;
    potentialTrees: number;
}
