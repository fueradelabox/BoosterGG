/**
 * Booster 2.0 Integration Framework
 *
 * Abstract base class for all external connectors.
 * Standardizes authentication, synchronization, and health checks.
 */

export interface ConnectorConfig {
    endpoint: string;
    apiKey?: string;
    apiSecret?: string;
    customConfig?: any;
}

export interface SyncResult {
    success: boolean;
    recordsProcessed: number;
    errors: string[];
}

export abstract class Connector {
    protected config: ConnectorConfig;

    constructor(config: ConnectorConfig) {
        this.config = config;
    }

    /**
     * Test connectivity to the external system
     */
    abstract testConnection(): Promise<{ success: boolean; message: string; latencyMs?: number }>;

    /**
     * Sync data from external system to Booster
     */
    abstract syncData(): Promise<SyncResult>;

    /**
     * Send data from Booster to external system
     */
    abstract pushData(data: any): Promise<{ success: boolean; externalId?: string; error?: string }>;

    /**
     * Get connector metadata
     */
    abstract getMetadata(): {
        name: string;
        version: string;
        capabilities: string[];
    };

    /**
     * Helper to log connector events (could be expanded to db logging)
     */
    protected log(message: string, level: 'INFO' | 'ERROR' | 'WARN' = 'INFO') {
        const timestamp = new Date().toISOString();
        console.log(`[${timestamp}] [${this.getMetadata().name}] [${level}] ${message}`);
    }
}
