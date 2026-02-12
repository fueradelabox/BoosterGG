import http from 'k6/http';
import { check, sleep, group } from 'k6';

export const options = {
    stages: [
        { duration: '15s', target: 5 },
        { duration: '45s', target: 10 },
        { duration: '15s', target: 0 },
    ],
    thresholds: {
        http_req_duration: ['p(95)<2000'],
        http_req_failed: ['rate<0.20'],
    },
};

const BASE_URL = __ENV.BASE_URL || 'https://booster-backend-448545840272.southamerica-west1.run.app';

export function setup() {
    console.log(`Target: ${BASE_URL}`);
    const warmup = http.get(`${BASE_URL}/health`);
    if (warmup.status !== 200) { sleep(3); }

    const loginRes = http.post(`${BASE_URL}/api/auth/login`, 
        JSON.stringify({ username: 'admin', password: 'password123' }),
        { headers: { 'Content-Type': 'application/json' } });

    if (loginRes.status === 200) {
        return { token: loginRes.json('data.token') };
    }
    console.warn('Login failed, running unauthenticated');
    return { token: null };
}

export default function (data) {
    group('Health', () => {
        const res = http.get(`${BASE_URL}/health`);
        check(res, { 'health 200': (r) => r.status === 200 });
    });
    sleep(0.5);

    if (data.token) {
        const h = { headers: { 'Content-Type': 'application/json', 'Authorization': `Bearer ${data.token}` } };
        group('Profile', () => {
            check(http.get(`${BASE_URL}/api/auth/me`, h), { 'me 200': (r) => r.status === 200 });
        });
        sleep(0.3);
        group('Orders', () => {
            const r = http.get(`${BASE_URL}/api/fms/orders?status=PENDING`, h);
            check(r, { 'orders 200': (r) => r.status === 200 });
        });
    }
    sleep(0.5);
}
