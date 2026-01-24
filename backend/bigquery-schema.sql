-- =============================================================================
-- Booster 2.0 - BigQuery ESG Analytics Schema
-- Dataset for ESG data with 7-year retention for regulatory compliance
-- =============================================================================

-- Create dataset (run once via gcloud or console)
-- Location should match Cloud Run region for optimal performance
/*
CREATE SCHEMA IF NOT EXISTS `PROJECT_ID.booster_esg_analytics`
OPTIONS (
  location = 'us-central1',
  default_table_expiration_days = 2555,  -- 7 years
  description = 'Booster 2.0 ESG Analytics - Carbon footprint and sustainability data'
);
*/

-- =============================================================================
-- Table: esg_carbon_records
-- Stores individual carbon emission records from shipments
-- Partitioned by date for efficient queries, clustered by company for analytics
-- =============================================================================

CREATE TABLE IF NOT EXISTS `booster_esg_analytics.esg_carbon_records`
(
  -- Identifiers
  record_id STRING NOT NULL,
  company_id STRING NOT NULL,
  company_name STRING,
  shipment_id STRING,
  
  -- Time dimensions
  record_date DATE NOT NULL,
  record_timestamp TIMESTAMP NOT NULL,
  year INT64,
  month INT64,
  quarter INT64,
  
  -- Trip data
  origin STRING,
  destination STRING,
  distance_km FLOAT64,
  vehicle_type STRING,
  
  -- Fuel and emissions
  fuel_type STRING,
  fuel_consumed_liters FLOAT64,
  cargo_weight_kg FLOAT64,
  ton_km FLOAT64,
  
  -- Emission calculations (GLEC Framework)
  emissions_kg_co2e FLOAT64 NOT NULL,
  emission_factor FLOAT64,
  well_to_wheel_factor FLOAT64,
  
  -- Empty leg tracking
  was_empty_leg BOOL DEFAULT FALSE,
  emissions_saved_kg FLOAT64,
  empty_leg_match_id STRING,
  
  -- Verification
  verified BOOL DEFAULT FALSE,
  verified_at TIMESTAMP,
  verified_by STRING,
  
  -- Methodology
  methodology STRING DEFAULT 'GLEC_V3',
  calculation_version STRING DEFAULT '1.0',
  
  -- Metadata
  created_at TIMESTAMP NOT NULL,
  exported_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP()
)
PARTITION BY record_date
CLUSTER BY company_id, fuel_type, vehicle_type
OPTIONS (
  description = 'Carbon emission records per shipment - GLEC Framework methodology',
  partition_expiration_days = 2555,
  require_partition_filter = false
);

-- =============================================================================
-- Table: esg_certificates
-- ESG certificates issued to companies for specific periods
-- =============================================================================

CREATE TABLE IF NOT EXISTS `booster_esg_analytics.esg_certificates`
(
  -- Identifiers
  certificate_id STRING NOT NULL,
  certificate_number STRING NOT NULL,
  
  -- Company
  company_id STRING NOT NULL,
  company_name STRING,
  
  -- Period
  period_start DATE NOT NULL,
  period_end DATE NOT NULL,
  period_year INT64,
  period_quarter INT64,
  
  -- Emission metrics
  total_emissions_kg FLOAT64 NOT NULL,
  emissions_saved_kg FLOAT64,
  net_emissions_kg FLOAT64,
  
  -- Activity metrics
  trip_count INT64,
  total_distance_km FLOAT64,
  total_cargo_ton_km FLOAT64,
  empty_leg_matches INT64,
  
  -- ESG Scores
  carbon_intensity FLOAT64,
  sustainability_score FLOAT64,
  improvement_vs_previous FLOAT64,
  
  -- Certificate metadata
  status STRING,
  issued_at TIMESTAMP,
  expires_at TIMESTAMP,
  blockchain_tx_hash STRING,
  qr_code STRING,
  
  -- Metadata
  created_at TIMESTAMP NOT NULL,
  exported_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP()
)
PARTITION BY DATE(issued_at)
CLUSTER BY company_id, status
OPTIONS (
  description = 'ESG certificates issued to companies',
  partition_expiration_days = 2555
);

-- =============================================================================
-- Table: daily_esg_aggregations
-- Pre-aggregated daily metrics for dashboard performance
-- =============================================================================

CREATE TABLE IF NOT EXISTS `booster_esg_analytics.daily_esg_aggregations`
(
  -- Time dimensions
  date DATE NOT NULL,
  year INT64,
  month INT64,
  day_of_week INT64,
  
  -- Global metrics
  total_emissions_kg FLOAT64,
  total_savings_kg FLOAT64,
  net_emissions_kg FLOAT64,
  
  -- Activity metrics  
  trip_count INT64,
  total_distance_km FLOAT64,
  total_cargo_ton_km FLOAT64,
  
  -- Empty leg metrics
  empty_leg_matches INT64,
  empty_leg_utilization_rate FLOAT64,
  
  -- Averages
  avg_emission_factor FLOAT64,
  avg_carbon_intensity FLOAT64,
  
  -- Fuel breakdown (JSON for flexibility)
  fuel_type_breakdown STRING,  -- JSON: {"DIESEL": 0.7, "ELECTRIC": 0.1, ...}
  vehicle_type_breakdown STRING,
  
  -- Computed at
  computed_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP()
)
PARTITION BY date
OPTIONS (
  description = 'Daily aggregated ESG metrics for dashboards',
  partition_expiration_days = 2555
);

-- =============================================================================
-- Table: company_esg_monthly
-- Monthly company-level aggregations for trend analysis
-- =============================================================================

CREATE TABLE IF NOT EXISTS `booster_esg_analytics.company_esg_monthly`
(
  -- Dimensions
  company_id STRING NOT NULL,
  company_name STRING,
  year_month DATE NOT NULL,  -- First day of month
  
  -- Emissions
  total_emissions_kg FLOAT64,
  emissions_saved_kg FLOAT64,
  net_emissions_kg FLOAT64,
  
  -- Activity
  trip_count INT64,
  total_distance_km FLOAT64,
  total_cargo_ton_km FLOAT64,
  empty_leg_matches INT64,
  
  -- Intensity metrics
  carbon_intensity FLOAT64,
  avg_emission_factor FLOAT64,
  
  -- Comparison
  emissions_vs_prev_month FLOAT64,
  emissions_vs_prev_year FLOAT64,
  
  -- Computed at
  computed_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP()
)
PARTITION BY year_month
CLUSTER BY company_id
OPTIONS (
  description = 'Monthly company ESG aggregations for trend analysis',
  partition_expiration_days = 2555
);

-- =============================================================================
-- Useful Views
-- =============================================================================

-- View: Latest company sustainability scores
CREATE OR REPLACE VIEW `booster_esg_analytics.v_company_sustainability_scores` AS
SELECT 
  company_id,
  company_name,
  SUM(emissions_kg_co2e) as total_emissions_kg,
  SUM(IFNULL(emissions_saved_kg, 0)) as total_savings_kg,
  SUM(emissions_kg_co2e) - SUM(IFNULL(emissions_saved_kg, 0)) as net_emissions_kg,
  COUNT(*) as trip_count,
  SUM(distance_km) as total_distance_km,
  SUM(ton_km) as total_ton_km,
  SAFE_DIVIDE(SUM(emissions_kg_co2e), SUM(ton_km)) as carbon_intensity,
  COUNTIF(was_empty_leg) as empty_leg_count,
  SAFE_DIVIDE(COUNTIF(was_empty_leg), COUNT(*)) * 100 as empty_leg_percentage
FROM `booster_esg_analytics.esg_carbon_records`
WHERE record_date >= DATE_SUB(CURRENT_DATE(), INTERVAL 12 MONTH)
GROUP BY company_id, company_name;

-- View: Year-over-year emissions comparison
CREATE OR REPLACE VIEW `booster_esg_analytics.v_yoy_emissions_comparison` AS
WITH yearly_data AS (
  SELECT
    EXTRACT(YEAR FROM record_date) as year,
    SUM(emissions_kg_co2e) as total_emissions,
    SUM(IFNULL(emissions_saved_kg, 0)) as total_savings,
    COUNT(*) as trip_count
  FROM `booster_esg_analytics.esg_carbon_records`
  GROUP BY year
)
SELECT
  curr.year,
  curr.total_emissions,
  curr.total_savings,
  curr.trip_count,
  prev.total_emissions as prev_year_emissions,
  SAFE_DIVIDE(curr.total_emissions - prev.total_emissions, prev.total_emissions) * 100 as yoy_change_pct
FROM yearly_data curr
LEFT JOIN yearly_data prev ON curr.year = prev.year + 1
ORDER BY curr.year DESC;
