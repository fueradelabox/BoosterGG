/**
 * Google Cloud Pub/Sub Service
 * 
 * Handles reliable asynchronous message publishing for high-throughput ingestion.
 * Used for IoT telemetry and other event-driven flows.
 */

import { PubSub, Topic } from '@google-cloud/pubsub';
import { env } from '../config/env.js';

// Singleton instance
let pubSubClient: PubSub | null = null;
const topics = new Map<string, Topic>();

/**
 * Initialize Pub/Sub client
 * Uses automatic credential detection (Application Default Credentials)
 */
function getClient(): PubSub {
    if (!pubSubClient) {
        // Log initialization mode
        if (env.PUBSUB_EMULATOR_HOST) {
            console.log(`🔌 Pub/Sub: Using Emulator at ${env.PUBSUB_EMULATOR_HOST}`);
        } else {
            console.log('☁️ Pub/Sub: Connecting to Google Cloud Project', env.PUBSUB_PROJECT_ID);
        }

        pubSubClient = new PubSub({
            projectId: env.PUBSUB_PROJECT_ID,
            // If PUBSUB_EMULATOR_HOST env var is set, the client uses it automatically
            // but we can also set apiEndpoint explicitly if needed
        });
    }
    return pubSubClient;
}

/**
 * Get or create a topic reference
 */
async function getTopic(topicName: string): Promise<Topic> {
    const client = getClient();

    if (topics.has(topicName)) {
        return topics.get(topicName)!;
    }

    const topic = client.topic(topicName);

    // Check if topic exists (optional, could just assume it exists for performance)
    // For production, we assume Infrastructure-as-Code (Terraform) created it.
    // However, checking existence helps fail fast in dev.
    try {
        const [exists] = await topic.exists();
        if (!exists) {
            console.warn(`⚠️ Topic ${topicName} does not exist. Attempting to create...`);
            await topic.create();
            console.log(`✅ Topic ${topicName} created.`);
        }
    } catch (error) {
        console.error(`Error checking/creating topic ${topicName}:`, error);
        // Continue anyway, maybe it exists and we just don't have view permissions but have publish
    }

    topics.set(topicName, topic);
    return topic;
}

/**
 * PubSub Service Interface
 */
export const pubSubService = {
    /**
     * Publish a message to a topic asynchronously
     * @param topicName The generic topic name (e.g. 'telemetry-ingest')
     * @param data Object payload to publish
     * @param attributes Optional key-value attributes
     */
    async publish(topicName: string, data: any, attributes?: Record<string, string>): Promise<string> {
        const topic = await getTopic(topicName);
        const dataBuffer = Buffer.from(JSON.stringify(data));

        try {
            const messageId = await topic.publishMessage({
                data: dataBuffer,
                attributes
            });
            return messageId;
        } catch (error) {
            console.error(`❌ Pub/Sub Publish Error (${topicName}):`, error);
            throw error;
        }
    },

    /**
     * Publish multiple messages in a batch (High throughput)
     */
    async publishBatch(topicName: string, items: any[]): Promise<string[]> {
        const topic = await getTopic(topicName);

        // Use Promise.all for parallel publishing if ordering is not critical
        // Or specific batching API if available
        const promises = items.map(item => {
            const dataBuffer = Buffer.from(JSON.stringify(item));
            return topic.publishMessage({ data: dataBuffer });
        });

        try {
            return await Promise.all(promises);
        } catch (error) {
            console.error(`❌ Pub/Sub Batch Publish Error (${topicName}):`, error);
            throw error;
        }
    }
};
