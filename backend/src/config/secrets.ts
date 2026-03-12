/**
 * Google Cloud Secret Manager Adapter
 *
 * Zero-Trust secret injection for production environments.
 * In development, falls back gracefully to process.env / .env file.
 *
 * Architecture:
 * 1. On boot, checks if running on GCP (via GOOGLE_CLOUD_PROJECT_ID)
 * 2. If yes → fetches secrets from Secret Manager via IAM
 * 3. Injects them into process.env BEFORE Zod validation in env.ts
 * 4. If no → uses .env file as usual (local dev)
 *
 * Usage: import and await loadSecrets() BEFORE any env.ts import.
 *
 * @security ADR-006 compliance: No plaintext secrets in production.
 */

interface SecretMapping {
    /** Name of the secret in Google Cloud Secret Manager */
    gcpSecretName: string;
    /** Name of the environment variable to inject */
    envVarName: string;
    /** Whether this secret is required (fail boot if missing) */
    required: boolean;
}

/**
 * Registry of secrets managed by GCP Secret Manager.
 * Add new secrets here — they will be auto-fetched on boot.
 */
const SECRET_REGISTRY: SecretMapping[] = [
    { gcpSecretName: 'booster-database-url', envVarName: 'DATABASE_URL', required: true },
    { gcpSecretName: 'booster-jwt-secret', envVarName: 'JWT_SECRET', required: true },
    { gcpSecretName: 'booster-gemini-api-key', envVarName: 'GEMINI_API_KEY', required: false },
    { gcpSecretName: 'booster-google-maps-key', envVarName: 'GOOGLE_MAPS_API_KEY', required: false },
];

/**
 * Detects if we're running on GCP (Cloud Run, GKE, etc.)
 * Cloud Run always sets K_SERVICE and K_REVISION.
 */
function isRunningOnGCP(): boolean {
    return !!(
        process.env.K_SERVICE ||
        process.env.K_REVISION ||
        process.env.GOOGLE_CLOUD_PROJECT_ID
    );
}

/**
 * Fetches a single secret from Google Cloud Secret Manager.
 * Uses the official @google-cloud/secret-manager client.
 */
async function fetchSecret(
    projectId: string,
    secretName: string,
    version: string = 'latest',
): Promise<string | null> {
    try {
        // Dynamic import to avoid requiring the package in dev
        const { SecretManagerServiceClient } = await import('@google-cloud/secret-manager');
        const client = new SecretManagerServiceClient();

        const name = `projects/${projectId}/secrets/${secretName}/versions/${version}`;
        const [response] = await client.accessSecretVersion({ name });

        const payload = response.payload?.data;
        if (!payload) {
            console.warn(`[SecretManager] Secret ${secretName} has no payload`);
            return null;
        }

        // Handle both Buffer and string
        return typeof payload === 'string' ? payload : payload.toString();
    } catch (error: any) {
        if (error.code === 5) {
            // NOT_FOUND — secret doesn't exist in SM
            console.warn(`[SecretManager] Secret ${secretName} not found in project ${projectId}`);
        } else {
            console.error(`[SecretManager] Error fetching ${secretName}:`, error.message);
        }
        return null;
    }
}

/**
 * Main entry point: Load all secrets from Google Cloud Secret Manager
 * and inject them into process.env.
 *
 * MUST be called and awaited BEFORE importing env.ts.
 *
 * If not on GCP or if Secret Manager is unavailable, falls back to
 * existing process.env values (from .env file or container env vars).
 */
export async function loadSecrets(): Promise<void> {
    const projectId = process.env.GOOGLE_CLOUD_PROJECT_ID || process.env.GCP_PROJECT_ID;

    if (!isRunningOnGCP() || !projectId) {
        console.info('[SecretManager] Not on GCP — using local .env file');
        return;
    }

    console.info(`[SecretManager] Running on GCP (project: ${projectId}). Loading secrets...`);

    let loaded = 0;
    let failed = 0;

    for (const mapping of SECRET_REGISTRY) {
        // Skip if env var already set (e.g., via Cloud Run env config)
        if (process.env[mapping.envVarName]) {
            console.info(`[SecretManager] ${mapping.envVarName} already set — skipping`);
            continue;
        }

        const value = await fetchSecret(projectId, mapping.gcpSecretName);

        if (value) {
            process.env[mapping.envVarName] = value;
            loaded++;
            console.info(`[SecretManager] ✅ ${mapping.envVarName} loaded from ${mapping.gcpSecretName}`);
        } else if (mapping.required) {
            failed++;
            console.error(
                `[SecretManager] ❌ REQUIRED secret ${mapping.gcpSecretName} not found! ` +
                `Boot will fail at Zod validation.`,
            );
        } else {
            console.warn(`[SecretManager] ⚠️ Optional secret ${mapping.gcpSecretName} not found — skipping`);
        }
    }

    console.info(
        `[SecretManager] Done. Loaded: ${loaded}, Failed: ${failed}, ` +
        `Skipped: ${SECRET_REGISTRY.length - loaded - failed}`,
    );
}
