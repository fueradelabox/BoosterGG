import { BigQuery, Dataset } from '@google-cloud/bigquery';
import { env } from '../../config/env.js';

// Configuration
export const DATASET_ID = env.BIGQUERY_DATASET || 'booster_esg_analytics';
export const LOCATION = env.BIGQUERY_LOCATION || 'us-central1';

// Table names
export const TABLES = {
    CARBON_RECORDS: 'esg_carbon_records',
    CERTIFICATES: 'esg_certificates',
    DAILY_AGGREGATIONS: 'daily_esg_aggregations',
    COMPANY_MONTHLY: 'company_esg_monthly',
    TELEMETRY_DATASET: 'booster_telemetry',
    TELEMETRY_TABLE: 'sensor_readings',
    GEMINI_TABLE: 'gemini_requests'
} as const;

// BigQuery client (lazy initialization)
let bigQueryClient: BigQuery | null = null;

/**
 * Get or create BigQuery client
 */
export function getBigQueryClient(): BigQuery {
    if (!bigQueryClient) {
        bigQueryClient = new BigQuery({
            projectId: env.GOOGLE_CLOUD_PROJECT_ID || env.BIGQUERY_PROJECT_ID,
            // Uses default credentials from environment
        });
    }
    return bigQueryClient;
}

/**
 * Ensure dataset exists, create if not
 */
export async function ensureDatasetExists(): Promise<Dataset> {
    const bigquery = getBigQueryClient();
    const dataset = bigquery.dataset(DATASET_ID);

    const [exists] = await dataset.exists();

    if (!exists) {
        console.log(`📊 Creating BigQuery dataset: ${DATASET_ID}`);
        const [newDataset] = await bigquery.createDataset(DATASET_ID, {
            location: LOCATION,
        });
        // Set default table expiration to 7 years (2555 days)
        await newDataset.setMetadata({
            defaultTableExpirationMs: String(2555 * 24 * 60 * 60 * 1000),
            description: 'Booster 2.0 ESG Analytics - Carbon footprint and sustainability data',
        });
        return newDataset;
    }

    return dataset;
}

/**
 * Check if BigQuery is properly configured
 */
export async function checkBigQueryConnection(): Promise<{
    connected: boolean;
    projectId: string | undefined;
    dataset: string;
    error?: string;
}> {
    try {
        const bigquery = getBigQueryClient();
        const [_datasets] = await bigquery.getDatasets({ maxResults: 1 });

        return {
            connected: true,
            projectId: env.GOOGLE_CLOUD_PROJECT_ID || env.BIGQUERY_PROJECT_ID,
            dataset: DATASET_ID,
        };
    } catch (error) {
        return {
            connected: false,
            projectId: env.GOOGLE_CLOUD_PROJECT_ID || env.BIGQUERY_PROJECT_ID,
            dataset: DATASET_ID,
            error: error instanceof Error ? error.message : 'Unknown error',
        };
    }
}
