/**
 * Booster 2.0 - BigQuery ESG Analytics Service (Facade)
 *
 * This file acts as a facade for the modularized analytics services.
 * It maintains backward compatibility while delegating logic to:
 * - src/services/analytics/sustainability.ts
 * - src/services/analytics/telemetry.ts
 * - src/services/analytics/monitoring.ts
 */

import {
    exportCarbonRecords,
    exportESGCertificates,
    backfillHistoricalData,
    getEmissionsTimeSeries,
    getCompanySustainabilityRankings,
    getAnnualESGSummary,
    getFuelTypeDistribution,
    runDailyAggregation
} from './analytics/sustainability.js';

import { insertTelemetryReading } from './analytics/telemetry.js';
import { insertGeminiLog } from './analytics/monitoring.js';
import { ensureDatasetExists, checkBigQueryConnection } from './analytics/client.js';

// Re-export specific functions
export {
    exportCarbonRecords,
    exportESGCertificates,
    backfillHistoricalData,
    getEmissionsTimeSeries,
    getCompanySustainabilityRankings,
    getAnnualESGSummary,
    getFuelTypeDistribution,
    runDailyAggregation,
    insertTelemetryReading,
    insertGeminiLog,
    ensureDatasetExists,
    checkBigQueryConnection
};

// Default export for backward compatibility
export default {
    exportCarbonRecords,
    exportESGCertificates,
    backfillHistoricalData,
    getEmissionsTimeSeries,
    getCompanySustainabilityRankings,
    getAnnualESGSummary,
    getFuelTypeDistribution,
    runDailyAggregation,
    insertTelemetryReading,
    insertGeminiLog,
    ensureDatasetExists,
    checkBigQueryConnection
};
