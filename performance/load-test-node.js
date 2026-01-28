
const https = require('https');

const BASE_URL = 'https://booster-backend-448545840272.southamerica-west1.run.app';
const CONCURRENT_USERS = 5; // Validating functionality without hitting rate limits
const ITERATIONS = 3;

const makeRequest = (options, postData) => {
    return new Promise((resolve, reject) => {
        const req = https.request(options, (res) => {
            let data = '';
            res.on('data', (chunk) => data += chunk);
            res.on('end', () => resolve({ status: res.statusCode, data: data ? JSON.parse(data) : {} }));
        });

        req.on('error', (e) => reject(e));

        if (postData) {
            req.write(postData);
        }
        req.end();
    });
};

const runUserFlow = async (userId) => {
    console.log(`[User ${userId}] Starting flow...`);

    try {
        // 1. Health Check
        const healthOpts = {
            hostname: 'booster-backend-448545840272.southamerica-west1.run.app',
            path: '/health',
            method: 'GET'
        };
        const healthRes = await makeRequest(healthOpts);
        if (healthRes.status !== 200) throw new Error(`Health check failed: ${healthRes.status}`);

        // 2. Login
        const loginPayload = JSON.stringify({
            username: 'admin',
            password: 'password123'
        });

        const loginOpts = {
            hostname: 'booster-backend-448545840272.southamerica-west1.run.app',
            path: '/api/auth/login',
            method: 'POST',
            headers: {
                'Content-Type': 'application/json',
                'Content-Length': loginPayload.length
            }
        };

        const loginRes = await makeRequest(loginOpts, loginPayload);

        if (loginRes.status === 429) {
            console.log(`[User ${userId}] ⚠️ Rate Limited on Login!`);
            return 'RATE_LIMITED';
        }

        if (loginRes.status !== 200 || !loginRes.data.success) {
            throw new Error(`Login failed: ${loginRes.status} - ${JSON.stringify(loginRes.data)}`);
        }

        const token = loginRes.data.data.token;
        console.log(`[User ${userId}] Login successful`);

        // 3. Get Orders (Authenticated)
        const ordersOpts = {
            hostname: 'booster-backend-448545840272.southamerica-west1.run.app',
            path: '/api/fms/orders?status=PENDING',
            method: 'GET',
            headers: {
                'Authorization': `Bearer ${token}`
            }
        };

        const ordersRes = await makeRequest(ordersOpts);
        if (ordersRes.status !== 200) {
            throw new Error(`Fetch orders failed: ${ordersRes.status}`);
        }

        const orders = Array.isArray(ordersRes.data) ? ordersRes.data : (ordersRes.data.data || []);
        console.log(`[User ${userId}] Fetched ${orders.length} orders successfully`);
        return 'SUCCESS';

    } catch (error) {
        console.error(`[User ${userId}] Result: FAILED - ${error.message}`);
        return 'FAILED';
    }
};

const runLoadTest = async () => {
    console.log(`Starting Load Test with ${CONCURRENT_USERS} concurrent users...`);
    const promises = [];

    for (let i = 0; i < CONCURRENT_USERS; i++) {
        // Stagger starts slightly to avoid instant ban
        await new Promise(r => setTimeout(r, 100));
        promises.push(runUserFlow(i + 1));
    }

    const results = await Promise.all(promises);

    const summary = results.reduce((acc, res) => {
        acc[res] = (acc[res] || 0) + 1;
        return acc;
    }, {});

    console.log('\n--- Load Test Summary ---');
    console.log('Total Users:', CONCURRENT_USERS);
    console.log('Success:', summary['SUCCESS'] || 0);
    console.log('Rate Limited:', summary['RATE_LIMITED'] || 0);
    console.log('Failed:', summary['FAILED'] || 0);

    if ((summary['RATE_LIMITED'] || 0) > 0) {
        console.log('NOTE: Rate limits were hit. This is expected if > 30 requests/5min per IP.');
    }
};

runLoadTest();
