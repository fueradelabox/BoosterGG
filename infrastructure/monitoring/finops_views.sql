-- ==============================================================================
-- Booster 2.0 — FinOps SQL Views for BigQuery
-- ==============================================================================
--
-- thoughtSignature: |
--   Gemini API pricing at $0.075/1K input chars, $0.30/1K output chars.
--   matching_service sends ~2K chars/prompt, document_service sends ~5K chars/doc.
--   At 500 matches/day + 100 docs/day = $75 + $37.5 = ~$112.50/day Gemini cost.
--   These views provide daily visibility into actual consumption vs forecast.
--   BigQuery storage: ~50MB/day logs at $0.02/GB = ~$0.03/month — negligible.
-- ==============================================================================

-- View 1: Gemini API Call Volume (extracted from structured logs)
CREATE OR REPLACE VIEW `big-cabinet-482101-s3.booster_cloudrun_logs.v_gemini_api_calls` AS
SELECT
  TIMESTAMP_TRUNC(timestamp, DAY) AS log_date,
  resource.labels.service_name AS service,
  COUNT(*) AS total_requests,
  COUNTIF(json_extract_scalar(json_payload, '$.level') = 'error') AS failed_requests,
  ROUND(COUNTIF(json_extract_scalar(json_payload, '$.level') = 'error') / COUNT(*) * 100, 2) AS error_rate_pct
FROM
  `big-cabinet-482101-s3.booster_cloudrun_logs.run_googleapis_com_requests_*`
WHERE
  resource.labels.service_name IN ('booster-fms-python')
  AND (
    text_payload LIKE '%gemini%'
    OR text_payload LIKE '%GenerativeModel%'
    OR json_extract_scalar(json_payload, '$.message') LIKE '%gemini%'
    OR json_extract_scalar(json_payload, '$.message') LIKE '%matching%'
    OR json_extract_scalar(json_payload, '$.message') LIKE '%document%'
  )
GROUP BY log_date, service
ORDER BY log_date DESC;

-- View 2: Daily Request Volume by Service
CREATE OR REPLACE VIEW `big-cabinet-482101-s3.booster_cloudrun_logs.v_daily_request_volume` AS
SELECT
  TIMESTAMP_TRUNC(timestamp, DAY) AS log_date,
  resource.labels.service_name AS service,
  COUNT(*) AS total_requests,
  COUNTIF(http_request.status >= 200 AND http_request.status < 300) AS success_2xx,
  COUNTIF(http_request.status >= 400 AND http_request.status < 500) AS client_errors_4xx,
  COUNTIF(http_request.status >= 500) AS server_errors_5xx,
  ROUND(AVG(http_request.latency.seconds + http_request.latency.nanos / 1e9) * 1000, 2) AS avg_latency_ms
FROM
  `big-cabinet-482101-s3.booster_cloudrun_logs.run_googleapis_com_requests_*`
WHERE
  http_request IS NOT NULL
GROUP BY log_date, service
ORDER BY log_date DESC, service;

-- View 3: Error Rate by Service (SLO Compliance)
CREATE OR REPLACE VIEW `big-cabinet-482101-s3.booster_cloudrun_logs.v_error_rate_by_service` AS
SELECT
  TIMESTAMP_TRUNC(timestamp, DAY) AS log_date,
  resource.labels.service_name AS service,
  COUNT(*) AS total_requests,
  COUNTIF(http_request.status >= 500) AS error_count,
  ROUND(COUNTIF(http_request.status >= 500) / COUNT(*) * 100, 4) AS error_rate_pct,
  CASE
    WHEN resource.labels.service_name IN ('booster-fms-python', 'booster-backend')
      THEN 1.0  -- Critical tier SLO: < 1% error rate
    WHEN resource.labels.service_name LIKE 'booster-frontend-%'
      THEN 0.5  -- Standard tier SLO: < 0.5% error rate
    ELSE 5.0    -- Best effort tier SLO: < 5% error rate
  END AS slo_target_pct,
  CASE
    WHEN ROUND(COUNTIF(http_request.status >= 500) / COUNT(*) * 100, 4) <=
      CASE
        WHEN resource.labels.service_name IN ('booster-fms-python', 'booster-backend') THEN 1.0
        WHEN resource.labels.service_name LIKE 'booster-frontend-%' THEN 0.5
        ELSE 5.0
      END
    THEN 'COMPLIANT'
    ELSE 'VIOLATED'
  END AS slo_status
FROM
  `big-cabinet-482101-s3.booster_cloudrun_logs.run_googleapis_com_requests_*`
WHERE
  http_request IS NOT NULL
GROUP BY log_date, service
ORDER BY log_date DESC, service;

-- View 4: Estimated Gemini API Cost
CREATE OR REPLACE VIEW `big-cabinet-482101-s3.booster_cloudrun_logs.v_gemini_cost_estimate` AS
SELECT
  TIMESTAMP_TRUNC(timestamp, DAY) AS log_date,
  COUNT(*) AS gemini_calls,
  -- Estimate: avg 2K input chars per matching call, 5K per document call
  -- Pricing: $0.075 per 1K input chars
  ROUND(COUNT(*) * 3.5 * 0.075 / 1000, 2) AS estimated_input_cost_usd,
  ROUND(COUNT(*) * 1.0 * 0.30 / 1000, 2) AS estimated_output_cost_usd,
  ROUND(COUNT(*) * 3.5 * 0.075 / 1000 + COUNT(*) * 1.0 * 0.30 / 1000, 2) AS total_estimated_cost_usd
FROM
  `big-cabinet-482101-s3.booster_cloudrun_logs.run_googleapis_com_stdout_*`
WHERE
  resource.labels.service_name = 'booster-fms-python'
  AND (
    text_payload LIKE '%gemini%'
    OR text_payload LIKE '%GenerativeModel%'
    OR json_extract_scalar(json_payload, '$.message') LIKE '%gemini%'
  )
GROUP BY log_date
ORDER BY log_date DESC;
