/**
 * Booster 2.0 - K6 Load Testing Script
 * 
 * Installation: brew install k6 (macOS) or https://k6.io/docs/get-started/installation/
 * 
 * Usage:
 *   k6 run k6-load-test.js
 *   k6 run --vus 50 --duration 60s k6-load-test.js
 *   k6 run --out json=results.json k6-load-test.js
 */

import http from 'k6/http';
import { check, sleep, group } from 'k6';
import { Rate, Trend } from 'k6/metrics';

// Custom metrics
const errorRate = new Rate('errors');
const healthCheckDuration = new Trend('health_check_duration');
const mapsApiDuration = new Trend('maps_api_duration');

// Test configuration
export const options = {
    // Stages for ramping up/down
    stages: [
        { duration: '30s', target: 10 },  // Ramp up to 10 users
        { duration: '1m', target: 10 },   // Stay at 10 users
        { duration: '30s', target: 25 },  // Ramp up to 25 users
        { duration: '1m', target: 25 },   // Stay at 25 users
        { duration: '30s', target: 50 },  // Ramp up to 50 users
        { duration: '2m', target: 50 },   // Stay at 50 users (peak load)
        { duration: '30s', target: 0 },   // Ramp down to 0
    ],

    // Thresholds for pass/fail
    thresholds: {
        http_req_duration: ['p(95)<500', 'p(99)<1000'], // 95% < 500ms, 99% < 1s
        http_req_failed: ['rate<0.01'],                  // Error rate < 1%
        errors: ['rate<0.05'],                           // Custom error rate < 5%
    },
};

const BASE_URL = __ENV.API_URL || 'http://localhost:3001';

export default function () {
    // Health Check
    group('Health Check', () => {
        const start = Date.now();
        const res = http.get(`${BASE_URL}/health`);
        healthCheckDuration.add(Date.now() - start);

        const success = check(res, {
            'health status is 200': (r) => r.status === 200,
            'health response has success': (r) => r.json('success') === true,
        });
        errorRate.add(!success);
    });

    sleep(0.5);

    // Maps API Status
    group('Maps API Status', () => {
        const start = Date.now();
        const res = http.get(`${BASE_URL}/api/maps/status`);
        mapsApiDuration.add(Date.now() - start);

        const success = check(res, {
            'maps status is 200': (r) => r.status === 200,
            'maps has data': (r) => r.json('data') !== null,
        });
        errorRate.add(!success);
    });

    sleep(0.5);

    // Distance Matrix (simulated data)
    group('Distance Matrix', () => {
        const payload = JSON.stringify({
            origins: ['Santiago, Chile'],
            destinations: ['Valparaiso, Chile'],
        });

        const params = {
            headers: { 'Content-Type': 'application/json' },
        };

        const res = http.post(`${BASE_URL}/api/maps/distance-matrix`, payload, params);

        const success = check(res, {
            'distance matrix status is 200': (r) => r.status === 200,
            'distance matrix has rows': (r) => r.json('data.rows') !== null,
        });
        errorRate.add(!success);
    });

    sleep(0.5);

    // Geocode
    group('Geocode', () => {
        const payload = JSON.stringify({
            address: 'Av. Providencia 1234, Santiago, Chile',
        });

        const params = {
            headers: { 'Content-Type': 'application/json' },
        };

        const res = http.post(`${BASE_URL}/api/maps/geocode`, payload, params);

        const success = check(res, {
            'geocode status is 200': (r) => r.status === 200,
        });
        errorRate.add(!success);
    });

    sleep(1);

    // Public endpoints
    group('Public Endpoints', () => {
        const carbRes = http.get(`${BASE_URL}/api/carbon/stats`);
        check(carbRes, {
            'carbon stats accessible': (r) => [200, 401, 404].includes(r.status),
        });

        const emptyLegsRes = http.get(`${BASE_URL}/api/matching/empty-legs`);
        check(emptyLegsRes, {
            'empty legs accessible': (r) => [200, 404].includes(r.status),
        });
    });

    sleep(1);
}

// Summary handler for custom reporting
export function handleSummary(data) {
    return {
        'stdout': textSummary(data, { indent: ' ', enableColors: true }),
        'load-test-results.json': JSON.stringify(data, null, 2),
    };
}

// Simple text summary (k6 built-in would be better but this provides flexibility)
function textSummary(data, options) {
    const metrics = data.metrics;
    let summary = '\n=== Booster 2.0 Load Test Results ===\n\n';

    summary += `Duration: ${Math.round(data.state.testRunDurationMs / 1000)}s\n`;
    summary += `VUs Max: ${data.metrics.vus_max?.values?.max || 'N/A'}\n`;
    summary += `Iterations: ${data.metrics.iterations?.values?.count || 'N/A'}\n\n`;

    summary += `HTTP Requests:\n`;
    summary += `  Total: ${metrics.http_reqs?.values?.count || 0}\n`;
    summary += `  Failed: ${metrics.http_req_failed?.values?.passes || 0}\n`;
    summary += `  Duration (avg): ${Math.round(metrics.http_req_duration?.values?.avg || 0)}ms\n`;
    summary += `  Duration (p95): ${Math.round(metrics.http_req_duration?.values?.['p(95)'] || 0)}ms\n\n`;

    return summary;
}
