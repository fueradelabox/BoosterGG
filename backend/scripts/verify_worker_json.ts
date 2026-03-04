
const WORKER_URL = 'http://localhost:8080/pubsub/push';

const mockPayload = [
    {
        "imei": "358155100012345",
        "timestamp": Date.now(),
        "priority": 1,
        "gps": {
            "lat": -33.4489,
            "lon": -70.6693,
            "alt": 570,
            "angle": 180,
            "satellites": 8,
            "speed": 60
        },
        "io": {
            "239": 1,
            "80": 15,
            "21": 5
        },
        "event_id": 0
    }
];

const messageData = Buffer.from(JSON.stringify(mockPayload)).toString('base64');

const pubSubBody = {
    message: {
        attributes: {
            codec: 'json',
            deviceId: '358155100012345',
            source: 'webhook'
        },
        data: messageData,
        messageId: 'test-msg-123'
    }
};

async function testWorker() {
    console.log('Testing Telemetry Worker with JSON payload...');
    try {
        const response = await fetch(WORKER_URL, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify(pubSubBody)
        });

        if (response.status === 204) {
            console.log('✅ Worker accepted JSON payload (204 No Content)');
        } else {
            console.error(`❌ Worker rejected payload: ${response.status} ${response.statusText}`);
            const text = await response.text();
            console.error(text);
        }
    } catch (error) {
        console.error('❌ Error contacting worker:', error);
        console.log('Make sure the worker is running on port 8080');
    }
}

testWorker();
