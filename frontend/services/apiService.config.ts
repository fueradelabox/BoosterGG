// Backend API - Real Implementation Only
export { apiService } from './apiService.real';

// Log API URL in development
if ((import.meta.env as any).DEV) {
    console.log(`📡 API URL: ${(import.meta.env as any).VITE_API_BASE_URL || 'https://booster-backend-448545840272.southamerica-west1.run.app'}`);
}
