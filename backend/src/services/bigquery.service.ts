/**
 * Booster 2.0 - BigQuery ESG Analytics Service
 * 
 * Provides integration with Google BigQuery for long-term ESG data storage
 * and analytics with 7-year retention for regulatory compliance.
 * 
 * Features:
 * - Export carbon records to BigQuery
 * - Export ESG certificates
 * - Run analytical queries
 * - Generate aggregated reports
 */

import { BigQuery, Dataset, Table, TableField } from '@google-cloud/bigquery';
import { PrismaClient } from '@prisma/client';
import { env } from '../config/env.js';

// Initialize clients
const prisma = new PrismaClient();

// BigQuery client (lazy initialization)
let bigQueryClient: BigQuery | null = null;

/**
 * Get or create BigQuery client
 */
function getBigQueryClient(): BigQuery {
    if (!bigQueryClient) {
        bigQueryClient = new BigQuery({
            projectId: env.GOOGLE_CLOUD_PROJECT_ID || env.BIGQUERY_PROJECT_ID,
            // Uses default credentials from environment
        });
    }
    return bigQueryClient;
}

// Configuration
const DATASET_ID = env.BIGQUERY_DATASET || 'booster_esg_analytics';
const LOCATION = env.BIGQUERY_LOCATION || 'us-central1';

// Table names
const TABLES = {
    CARBON_RECORDS: 'esg_carbon_records',
    CERTIFICATES: 'esg_certificates',
    DAILY_AGGREGATIONS: 'daily_esg_aggregations',
    COMPANY_MONTHLY: 'company_esg_monthly',
} as const;

// =============================================================================
// Dataset & Table Management
// =============================================================================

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
        const [datasets] = await bigquery.getDatasets({ maxResults: 1 });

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

// =============================================================================
// Data Export Functions
// =============================================================================

/**
 * Export carbon records to BigQuery
 */
export async function exportCarbonRecords(
    startDate: Date,
    endDate: Date
): Promise<{ rowsExported: number; errors: string[] }> {
    const bigquery = getBigQueryClient();
    const dataset = await ensureDatasetExists();
    const table = dataset.table(TABLES.CARBON_RECORDS);

    // Fetch records from PostgreSQL
    const records = await prisma.carbonRecord.findMany({
        where: {
            createdAt: {
                gte: startDate,
                lte: endDate,
            },
        },
        include: {
            shipment: {
                include: {
                    cargo: {
                        include: {
                            shipper: true,
                        },
                    },
                },
            },
        },
    });

    if (records.length === 0) {
        return { rowsExported: 0, errors: [] };
    }

    // Transform to BigQuery format
    const rows = records.map(record => ({
        record_id: record.id,
        company_id: record.shipment?.cargo?.shipperId || '',
        company_name: record.shipment?.cargo?.shipper?.companyName || '',
        shipment_id: record.shipmentId,
        record_date: record.createdAt.toISOString().split('T')[0],
        record_timestamp: record.createdAt.toISOString(),
        year: record.createdAt.getFullYear(),
        month: record.createdAt.getMonth() + 1,
        quarter: Math.ceil((record.createdAt.getMonth() + 1) / 3),
        distance_km: record.distanceKm,
        vehicle_type: record.vehicleType,
        fuel_type: record.fuelType,
        fuel_consumed_liters: record.fuelConsumed,
        cargo_weight_kg: record.cargoWeightKg,
        ton_km: (record.distanceKm * record.cargoWeightKg) / 1000,
        emissions_kg_co2e: record.emissionsKgCO2e,
        emission_factor: record.emissionFactor,
        well_to_wheel_factor: record.wellToWheelFactor,
        was_empty_leg: record.wasEmptyLeg,
        emissions_saved_kg: record.emissionsSaved,
        empty_leg_match_id: record.emptyLegMatchId,
        verified: record.verified,
        verified_at: record.verifiedAt?.toISOString(),
        verified_by: record.verifiedBy,
        methodology: record.methodology,
        calculation_version: record.calculationVersion,
        created_at: record.createdAt.toISOString(),
        exported_at: new Date().toISOString(),
    }));

    const errors: string[] = [];

    try {
        // Insert rows in batches of 1000
        const BATCH_SIZE = 1000;
        for (let i = 0; i < rows.length; i += BATCH_SIZE) {
            const batch = rows.slice(i, i + BATCH_SIZE);
            await table.insert(batch, {
                skipInvalidRows: true,
                ignoreUnknownValues: true,
            });
        }
    } catch (error) {
        if (error instanceof Error) {
            errors.push(error.message);
        }
    }

    console.log(`📤 Exported ${rows.length} carbon records to BigQuery`);

    return { rowsExported: rows.length, errors };
}

/**
 * Export ESG certificates to BigQuery
 */
export async function exportESGCertificates(
    startDate: Date,
    endDate: Date
): Promise<{ rowsExported: number; errors: string[] }> {
    const bigquery = getBigQueryClient();
    const dataset = await ensureDatasetExists();
    const table = dataset.table(TABLES.CERTIFICATES);

    // Fetch certificates from PostgreSQL
    const certificates = await prisma.eSGCertificate.findMany({
        where: {
            createdAt: {
                gte: startDate,
                lte: endDate,
            },
        },
        include: {
            company: true,
        },
    });

    if (certificates.length === 0) {
        return { rowsExported: 0, errors: [] };
    }

    // Transform to BigQuery format
    const rows = certificates.map(cert => ({
        certificate_id: cert.id,
        certificate_number: cert.certificateNumber,
        company_id: cert.companyId,
        company_name: cert.company?.companyName || '',
        period_start: cert.periodStart.toISOString().split('T')[0],
        period_end: cert.periodEnd.toISOString().split('T')[0],
        period_year: cert.periodStart.getFullYear(),
        period_quarter: Math.ceil((cert.periodStart.getMonth() + 1) / 3),
        total_emissions_kg: cert.totalEmissions,
        emissions_saved_kg: cert.emissionsSaved,
        net_emissions_kg: cert.netEmissions,
        trip_count: cert.tripCount,
        total_distance_km: cert.totalDistanceKm,
        total_cargo_ton_km: cert.totalCargoTonKm,
        empty_leg_matches: cert.emptyLegMatches,
        carbon_intensity: cert.carbonIntensity,
        sustainability_score: cert.sustainabilityScore,
        improvement_vs_previous: cert.improvementVsPrevious,
        status: cert.status,
        issued_at: cert.issuedAt?.toISOString(),
        expires_at: cert.expiresAt?.toISOString(),
        blockchain_tx_hash: cert.blockchainTxHash,
        qr_code: cert.qrCode,
        created_at: cert.createdAt.toISOString(),
        exported_at: new Date().toISOString(),
    }));

    const errors: string[] = [];

    try {
        await table.insert(rows, {
            skipInvalidRows: true,
            ignoreUnknownValues: true,
        });
    } catch (error) {
        if (error instanceof Error) {
            errors.push(error.message);
        }
    }

    console.log(`📤 Exported ${rows.length} ESG certificates to BigQuery`);

    return { rowsExported: rows.length, errors };
}

// =============================================================================
// Analytics Query Functions
// =============================================================================

/**
 * Get emissions time series for a company
 */
export async function getEmissionsTimeSeries(
    companyId: string | null,
    startDate: Date,
    endDate: Date,
    granularity: 'day' | 'week' | 'month' = 'month'
): Promise<Array<{
    period: string;
    total_emissions_kg: number;
    emissions_saved_kg: number;
    trip_count: number;
}>> {
    const bigquery = getBigQueryClient();

    const dateFormat = granularity === 'day'
        ? 'DATE(record_date)'
        : granularity === 'week'
            ? 'DATE_TRUNC(record_date, WEEK)'
            : 'DATE_TRUNC(record_date, MONTH)';

    const companyFilter = companyId
        ? `AND company_id = @companyId`
        : '';

    const query = `
        SELECT 
            ${dateFormat} as period,
            SUM(emissions_kg_co2e) as total_emissions_kg,
            SUM(IFNULL(emissions_saved_kg, 0)) as emissions_saved_kg,
            COUNT(*) as trip_count
        FROM \`${DATASET_ID}.${TABLES.CARBON_RECORDS}\`
        WHERE record_date BETWEEN @startDate AND @endDate
        ${companyFilter}
        GROUP BY period
        ORDER BY period ASC
    `;

    const options = {
        query,
        params: {
            startDate: startDate.toISOString().split('T')[0],
            endDate: endDate.toISOString().split('T')[0],
            ...(companyId && { companyId }),
        },
    };

    const [rows] = await bigquery.query(options);
    return rows as Array<{
        period: string;
        total_emissions_kg: number;
        emissions_saved_kg: number;
        trip_count: number;
    }>;
}

/**
 * Get company sustainability rankings
 */
export async function getCompanySustainabilityRankings(
    limit: number = 10,
    year?: number
): Promise<Array<{
    company_id: string;
    company_name: string;
    total_emissions_kg: number;
    emissions_saved_kg: number;
    carbon_intensity: number;
    sustainability_score: number;
    rank: number;
}>> {
    const bigquery = getBigQueryClient();

    const yearFilter = year
        ? `WHERE year = @year`
        : `WHERE record_date >= DATE_SUB(CURRENT_DATE(), INTERVAL 12 MONTH)`;

    const query = `
        WITH company_metrics AS (
            SELECT 
                company_id,
                company_name,
                SUM(emissions_kg_co2e) as total_emissions_kg,
                SUM(IFNULL(emissions_saved_kg, 0)) as emissions_saved_kg,
                SUM(ton_km) as total_ton_km,
                SAFE_DIVIDE(SUM(emissions_kg_co2e), SUM(ton_km)) as carbon_intensity,
                COUNTIF(was_empty_leg) / COUNT(*) * 100 as empty_leg_pct
            FROM \`${DATASET_ID}.${TABLES.CARBON_RECORDS}\`
            ${yearFilter}
            GROUP BY company_id, company_name
        )
        SELECT 
            company_id,
            company_name,
            total_emissions_kg,
            emissions_saved_kg,
            carbon_intensity,
            -- Sustainability score: lower intensity + higher empty leg usage = better
            LEAST(100, GREATEST(0, 
                100 - (carbon_intensity * 500) + (empty_leg_pct * 0.5)
            )) as sustainability_score,
            ROW_NUMBER() OVER (ORDER BY carbon_intensity ASC) as rank
        FROM company_metrics
        ORDER BY rank
        LIMIT @limit
    `;

    const options = {
        query,
        params: {
            limit,
            ...(year && { year }),
        },
    };

    const [rows] = await bigquery.query(options);
    return rows as Array<{
        company_id: string;
        company_name: string;
        total_emissions_kg: number;
        emissions_saved_kg: number;
        carbon_intensity: number;
        sustainability_score: number;
        rank: number;
    }>;
}

/**
 * Get annual ESG summary
 */
export async function getAnnualESGSummary(year: number): Promise<{
    year: number;
    total_emissions_kg: number;
    total_savings_kg: number;
    net_emissions_kg: number;
    trip_count: number;
    total_distance_km: number;
    avg_carbon_intensity: number;
    empty_leg_utilization: number;
    certificates_issued: number;
    yoy_change_pct: number | null;
}> {
    const bigquery = getBigQueryClient();

    const query = `
        WITH current_year AS (
            SELECT 
                SUM(emissions_kg_co2e) as total_emissions,
                SUM(IFNULL(emissions_saved_kg, 0)) as total_savings,
                COUNT(*) as trip_count,
                SUM(distance_km) as total_distance,
                SUM(ton_km) as total_ton_km,
                COUNTIF(was_empty_leg) as empty_leg_count
            FROM \`${DATASET_ID}.${TABLES.CARBON_RECORDS}\`
            WHERE year = @year
        ),
        previous_year AS (
            SELECT SUM(emissions_kg_co2e) as prev_emissions
            FROM \`${DATASET_ID}.${TABLES.CARBON_RECORDS}\`
            WHERE year = @prevYear
        ),
        certs AS (
            SELECT COUNT(*) as cert_count
            FROM \`${DATASET_ID}.${TABLES.CERTIFICATES}\`
            WHERE period_year = @year AND status = 'VERIFIED'
        )
        SELECT 
            @year as year,
            cy.total_emissions as total_emissions_kg,
            cy.total_savings as total_savings_kg,
            cy.total_emissions - cy.total_savings as net_emissions_kg,
            cy.trip_count,
            cy.total_distance as total_distance_km,
            SAFE_DIVIDE(cy.total_emissions, cy.total_ton_km) as avg_carbon_intensity,
            SAFE_DIVIDE(cy.empty_leg_count, cy.trip_count) * 100 as empty_leg_utilization,
            c.cert_count as certificates_issued,
            SAFE_DIVIDE(cy.total_emissions - py.prev_emissions, py.prev_emissions) * 100 as yoy_change_pct
        FROM current_year cy, previous_year py, certs c
    `;

    const options = {
        query,
        params: {
            year,
            prevYear: year - 1,
        },
    };

    const [rows] = await bigquery.query(options);
    return rows[0] as {
        year: number;
        total_emissions_kg: number;
        total_savings_kg: number;
        net_emissions_kg: number;
        trip_count: number;
        total_distance_km: number;
        avg_carbon_intensity: number;
        empty_leg_utilization: number;
        certificates_issued: number;
        yoy_change_pct: number | null;
    };
}

/**
 * Get fuel type distribution
 */
export async function getFuelTypeDistribution(
    startDate: Date,
    endDate: Date,
    companyId?: string
): Promise<Array<{
    fuel_type: string;
    trip_count: number;
    total_emissions_kg: number;
    percentage: number;
}>> {
    const bigquery = getBigQueryClient();

    const companyFilter = companyId
        ? `AND company_id = @companyId`
        : '';

    const query = `
        SELECT 
            fuel_type,
            COUNT(*) as trip_count,
            SUM(emissions_kg_co2e) as total_emissions_kg,
            COUNT(*) * 100.0 / SUM(COUNT(*)) OVER() as percentage
        FROM \`${DATASET_ID}.${TABLES.CARBON_RECORDS}\`
        WHERE record_date BETWEEN @startDate AND @endDate
        ${companyFilter}
        GROUP BY fuel_type
        ORDER BY total_emissions_kg DESC
    `;

    const options = {
        query,
        params: {
            startDate: startDate.toISOString().split('T')[0],
            endDate: endDate.toISOString().split('T')[0],
            ...(companyId && { companyId }),
        },
    };

    const [rows] = await bigquery.query(options);
    return rows as Array<{
        fuel_type: string;
        trip_count: number;
        total_emissions_kg: number;
        percentage: number;
    }>;
}

// =============================================================================
// Aggregation Jobs
// =============================================================================

/**
 * Run daily aggregation to populate summary table
 */
export async function runDailyAggregation(date: Date): Promise<void> {
    const bigquery = getBigQueryClient();

    const query = `
        INSERT INTO \`${DATASET_ID}.${TABLES.DAILY_AGGREGATIONS}\`
        (date, year, month, day_of_week, total_emissions_kg, total_savings_kg, 
         net_emissions_kg, trip_count, total_distance_km, total_cargo_ton_km,
         empty_leg_matches, empty_leg_utilization_rate, avg_emission_factor,
         avg_carbon_intensity, fuel_type_breakdown, vehicle_type_breakdown)
        SELECT
            record_date as date,
            EXTRACT(YEAR FROM record_date) as year,
            EXTRACT(MONTH FROM record_date) as month,
            EXTRACT(DAYOFWEEK FROM record_date) as day_of_week,
            SUM(emissions_kg_co2e) as total_emissions_kg,
            SUM(IFNULL(emissions_saved_kg, 0)) as total_savings_kg,
            SUM(emissions_kg_co2e) - SUM(IFNULL(emissions_saved_kg, 0)) as net_emissions_kg,
            COUNT(*) as trip_count,
            SUM(distance_km) as total_distance_km,
            SUM(ton_km) as total_cargo_ton_km,
            COUNTIF(was_empty_leg) as empty_leg_matches,
            SAFE_DIVIDE(COUNTIF(was_empty_leg), COUNT(*)) as empty_leg_utilization_rate,
            AVG(emission_factor) as avg_emission_factor,
            SAFE_DIVIDE(SUM(emissions_kg_co2e), SUM(ton_km)) as avg_carbon_intensity,
            TO_JSON_STRING(
                ARRAY_AGG(STRUCT(fuel_type, COUNT(*)))
            ) as fuel_type_breakdown,
            TO_JSON_STRING(
                ARRAY_AGG(STRUCT(vehicle_type, COUNT(*)))
            ) as vehicle_type_breakdown
        FROM \`${DATASET_ID}.${TABLES.CARBON_RECORDS}\`
        WHERE record_date = @date
        GROUP BY record_date
    `;

    await bigquery.query({
        query,
        params: {
            date: date.toISOString().split('T')[0],
        },
    });

    console.log(`📊 Daily aggregation completed for ${date.toISOString().split('T')[0]}`);
}

/**
 * Backfill historical data from PostgreSQL to BigQuery
 */
export async function backfillHistoricalData(
    startDate: Date,
    endDate: Date
): Promise<{
    carbonRecords: number;
    certificates: number;
    errors: string[];
}> {
    console.log(`🔄 Starting historical backfill from ${startDate.toISOString()} to ${endDate.toISOString()}`);

    const allErrors: string[] = [];

    // Export carbon records
    const carbonResult = await exportCarbonRecords(startDate, endDate);
    allErrors.push(...carbonResult.errors);

    // Export certificates
    const certResult = await exportESGCertificates(startDate, endDate);
    allErrors.push(...certResult.errors);

    console.log(`✅ Backfill complete: ${carbonResult.rowsExported} carbon records, ${certResult.rowsExported} certificates`);

    return {
        carbonRecords: carbonResult.rowsExported,
        certificates: certResult.rowsExported,
        errors: allErrors,
    };
}

// =============================================================================
// IoT Telemetry Functions
// =============================================================================

const TELEMETRY_DATASET = 'booster_telemetry';
const TELEMETRY_TABLE = 'sensor_readings';

interface TelemetryData {
    shipmentId: string;
    sensorType: string;
    value: number;
    unit?: string;
    deviceId?: string;
    latitude?: number;
    longitude?: number;
    timestamp?: string;
}

/**
 * Insert a telemetry reading into BigQuery for analytics
 */
export async function insertTelemetryReading(data: TelemetryData): Promise<void> {
    try {
        const bigquery = getBigQueryClient();
        const table = bigquery.dataset(TELEMETRY_DATASET).table(TELEMETRY_TABLE);

        const row = {
            id: crypto.randomUUID(),
            shipment_id: data.shipmentId,
            sensor_type: data.sensorType,
            value: data.value,
            unit: data.unit || null,
            device_id: data.deviceId || null,
            latitude: data.latitude || null,
            longitude: data.longitude || null,
            timestamp: data.timestamp ? new Date(data.timestamp).toISOString() : new Date().toISOString(),
            ingested_at: new Date().toISOString(),
        };

        await table.insert([row]);
        console.log(`📊 BQ: Inserted telemetry for ${data.deviceId || 'unknown'}`);
    } catch (error: any) {
        // Log but don't throw - BigQuery errors shouldn't fail the message processing
        if (error.name === 'PartialFailureError') {
            console.error('📊 BQ partial failure:', error.errors?.[0]?.errors);
        } else {
            console.error('📊 BQ insert error:', error.message);
        }
    }
}

// =============================================================================
// Gemini Monitoring Functions
// =============================================================================

const GEMINI_TABLE = 'gemini_requests';

interface GeminiLogData {
    model: string;
    promptChars: number;
    responseChars: number;
    latencyMs: number;
    status: 'SUCCESS' | 'ERROR';
    errorMessage?: string;
}

/**
 * Log Gemini request to BigQuery for monitoring
 */
export async function insertGeminiLog(data: GeminiLogData): Promise<void> {
    try {
        const bigquery = getBigQueryClient();
        const table = bigquery.dataset(TELEMETRY_DATASET).table(GEMINI_TABLE);

        const row = {
            request_id: crypto.randomUUID(),
            timestamp: new Date().toISOString(),
            model: data.model,
            prompt_chars: data.promptChars,
            response_chars: data.responseChars,
            latency_ms: data.latencyMs,
            status: data.status,
            error_message: data.errorMessage || null,
        };

        // Fire and forget - don't await strictly if not needed, but good to catch errors
        await table.insert([row]);
    } catch (error: any) {
        // Silent failure for monitoring logs to not impact main flow
        if (process.env.NODE_ENV !== 'production') {
            console.warn('📊 BQ log error:', error.message);
        }
    }
}


