import http from 'k6/http';
import { check, sleep, group } from 'k6';

// Test configuration
export const options = {
    stages: [
        { duration: '30s', target: 10 }, // Ramp up to 10 users (simulating moderate load)
        { duration: '1m', target: 10 },  // Steady state
        { duration: '30s', target: 0 },  // Ramp down
    ],
    thresholds: {
        http_req_duration: ['p(95)<800'], // 95% of requests below 800ms
        http_req_failed: ['rate<0.05'],   // Max 5% failure rate (allowing some rate limit hits)
    },
};

const BASE_URL = __ENV.BASE_URL || 'https://booster-backend-448545840272.southamerica-west1.run.app';

export default function () {
    group('Health Check', function () {
        const res = http.get(`${BASE_URL}/health`);
        check(res, { 'status is 200': (r) => r.status === 200 });
    });

    group('Auth Flow', function () {
        // Login
        const loginPayload = JSON.stringify({
            username: 'admin', // Using username as verified in production
            password: 'password123',
        });

        const params = {
            headers: {
                'Content-Type': 'application/json',
            },
        };

        const loginRes = http.post(`${BASE_URL}/api/auth/login`, loginPayload, params);

        const loginSuccess = check(loginRes, {
            'login status 200': (r) => r.status === 200,
            'has auth token': (r) => r.json('data.token') !== undefined,
        });

        if (loginSuccess) {
            const token = loginRes.json('data.token');
            const authParams = {
                headers: {
                    'Content-Type': 'application/json',
                    'Authorization': `Bearer ${token}`,
                },
            };

            // Get Profile
            const meRes = http.get(`${BASE_URL}/api/auth/me`, authParams);
            check(meRes, { 'me status 200': (r) => r.status === 200 });

            // Fetch Opportunities (Orders) - Critical Path
            const ordersRes = http.get(`${BASE_URL}/api/fms/orders?status=PENDING`, authParams);
            check(ordersRes, {
                'orders status 200': (r) => r.status === 200,
                'orders data is array': (r) => Array.isArray(r.json()),
            });
        }
    });

    sleep(1);
}
