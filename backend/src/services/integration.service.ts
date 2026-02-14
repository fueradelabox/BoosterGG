/**
 * Integration Service
 * 
 * Manages external system integrations (AIM, Rubik, Starlink, Webdox, Entel IoT).
 * Handles configuration, connection testing, and data synchronization.
 */

import prisma from '../config/database.js';
import { IntegrationType, IntegrationStatus } from '@prisma/client';
import { Connector, ConnectorConfig } from './connectors/connector-base.js';
import { AimConnector } from './connectors/aim.connector.js';
import { RubikConnector } from './connectors/rubik.connector.js';
import { StarlinkConnector } from './connectors/starlink.connector.js';
import { WebdoxConnector } from './connectors/webdox.connector.js';
import { EntelIoTConnector } from './connectors/entel-iot.connector.js';
import { FintechConnector } from './connectors/fintech.connector.js';

// Factory for creating connectors
class ConnectorFactory {
    static create(type: IntegrationType, config: ConnectorConfig): Connector {
        switch (type) {
            case 'AIM': return new AimConnector(config);
            case 'RUBIK': return new RubikConnector(config);
            case 'STARLINK': return new StarlinkConnector(config);
            case 'WEBDOX' as any: return new WebdoxConnector(config);
            case 'ENTEL_IOT' as any: return new EntelIoTConnector(config);
            case 'FINTECH' as any: return new FintechConnector(config);
            default: throw new Error(`Unsupported integration type: ${type}`);
        }
    }
}

export const integrationService = {

    /**
     * Get all integrations for a company
     */
    async getIntegrations(companyId: string) {
        return prisma.integrationConfig.findMany({
            where: { companyId },
            orderBy: { createdAt: 'desc' },
        });
    },

    /**
     * Configure/Update an integration
     */
    async configureIntegration(companyId: string, params: {
        type: IntegrationType;
        name: string;
        endpoint: string;
        apiKey?: string;
        apiSecret?: string;
        config?: any;
    }) {
        return prisma.integrationConfig.upsert({
            where: {
                companyId_type: {
                    companyId,
                    type: params.type,
                },
            },
            update: {
                name: params.name,
                endpoint: params.endpoint,
                apiKey: params.apiKey,
                apiSecret: params.apiSecret,
                config: params.config,
                status: 'INACTIVE', // Reset status on update
                errorMessage: null,
            },
            create: {
                companyId,
                type: params.type,
                name: params.name,
                endpoint: params.endpoint,
                apiKey: params.apiKey,
                apiSecret: params.apiSecret,
                config: params.config,
                status: 'INACTIVE',
            },
        });
    },

    /**
     * Test connection for a specific integration
     */
    async testConnection(integrationId: string) {
        const config = await prisma.integrationConfig.findUnique({
            where: { id: integrationId },
        });

        if (!config) throw new Error('Integration not found');

        try {
            const connector = ConnectorFactory.create(config.type, {
                endpoint: config.endpoint,
                apiKey: config.apiKey || undefined,
                apiSecret: config.apiSecret || undefined,
                customConfig: config.config,
            });

            const result = await connector.testConnection();

            // Update status based on test
            await prisma.integrationConfig.update({
                where: { id: integrationId },
                data: {
                    status: result.success ? 'ACTIVE' : 'ERROR',
                    errorMessage: result.success ? null : result.message,
                    lastSyncAt: new Date(),
                },
            });

            return result;
        } catch (error) {
            const message = error instanceof Error ? error.message : 'Unknown error';
            await prisma.integrationConfig.update({
                where: { id: integrationId },
                data: { status: 'ERROR', errorMessage: message },
            });
            return { success: false, message };
        }
    },

    /**
     * Trigger a manual sync
     */
    async syncIntegration(integrationId: string) {
        const config = await prisma.integrationConfig.findUnique({
            where: { id: integrationId },
        });

        if (!config) throw new Error('Integration not found');

        // Update status to SYNCING
        await prisma.integrationConfig.update({
            where: { id: integrationId },
            data: { status: 'SYNCING', errorMessage: null },
        });

        try {
            const connector = ConnectorFactory.create(config.type, {
                endpoint: config.endpoint,
                apiKey: config.apiKey || undefined,
                apiSecret: config.apiSecret || undefined,
                customConfig: config.config,
            });

            const result = await connector.syncData();

            await prisma.integrationConfig.update({
                where: { id: integrationId },
                data: {
                    status: result.success ? 'ACTIVE' : 'ERROR',
                    lastSyncAt: new Date(),
                    errorMessage: result.success ? null : result.errors.join(', '),
                    errorCount: result.success ? 0 : { increment: 1 },
                },
            });

            return result;
        } catch (error) {
            const message = error instanceof Error ? error.message : 'Sync failed';
            await prisma.integrationConfig.update({
                where: { id: integrationId },
                data: {
                    status: 'ERROR',
                    errorMessage: message,
                    errorCount: { increment: 1 },
                },
            });
            throw error;
        }
    },

    /**
     * Delete an integration
     */
    async deleteIntegration(integrationId: string) {
        return prisma.integrationConfig.delete({
            where: { id: integrationId },
        });
    }
};
