/**
 * Booster 2.0 - Predictive ML Service (Phase 4)
 * 
 * Provides machine learning capabilities for:
 * - Demand prediction by region and time
 * - ETA prediction using historical data
 * - Fleet positioning recommendations
 * - Anomaly detection in shipments and routes
 * 
 * This file is now the orchestrator — types, constants, helpers,
 * and logic live in predictive/ sub-modules.
 */

// Re-export types for consumers
export type {
    DemandPredictionInput,
    ETAPredictionInput,
    FleetPositionInput,
    AnomalyInput
} from './predictive/predictive.types.js';

export {
    CHILE_REGIONS,
    BASE_SPEED_FACTORS,
    WEATHER_TIME_IMPACT,
    TRAFFIC_TIME_IMPACT,
    ANOMALY_THRESHOLDS
} from './predictive/predictive.constants.js';

// Domain Logic Imports
import { predictDemand, predictDemandMultiRegion } from './predictive/demand.js';
import { predictETA } from './predictive/eta.js';
import { recommendFleetPositions } from './predictive/fleet.js';
import { detectAnomaly, getActiveAnomalies, acknowledgeAnomaly, resolveAnomaly } from './predictive/anomalies.js';
import { getMLStatistics } from './predictive/statistics.js';

// Re-export functions
export {
    predictDemand,
    predictDemandMultiRegion,
    predictETA,
    recommendFleetPositions,
    detectAnomaly,
    getActiveAnomalies,
    acknowledgeAnomaly,
    resolveAnomaly,
    getMLStatistics
};

// Default export for backward compatibility
export default {
    predictDemand,
    predictDemandMultiRegion,
    predictETA,
    recommendFleetPositions,
    detectAnomaly,
    getActiveAnomalies,
    acknowledgeAnomaly,
    resolveAnomaly,
    getMLStatistics,
};
