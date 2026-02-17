/**
 * Booster 2.0 — API Service (Barrel Export)
 *
 * This file re-exports all domain API modules as a single `apiService` object
 * for backward compatibility. New code should import directly from domain modules:
 *
 *   import { login } from './api/auth.api';
 *   import { findMatches } from './api/matching.api';
 *
 * Legacy code can continue using:
 *
 *   import { apiService } from './apiService.real';
 *   apiService.login(...)
 */

import { login, register, validateToken } from './api/auth.api';
import { getUsers, updateUser, deleteUser } from './api/users.api';
import {
    getData,
    updateData,
    initializeData,
    addBlockchainEvent,
    createCargoOffer,
    createServiceRequest,
    acceptQuote,
} from './api/data.api';
import {
    findMatches,
    getEmptyLegs,
    proposeMatch,
    acceptMatch,
    rejectMatch,
    getCarbonImpact,
    getPendingMatches,
} from './api/matching.api';
import {
    calculateCarbonEmissions,
    getGlobalCarbonStats,
    getCarbonSummary,
    generateESGCertificate,
    getESGCertificates,
} from './api/carbon.api';
import {
    sendTelemetry,
    startTrip,
    pauseTrip,
    endTrip,
    markAlertAsRead,
    analyzeSustainabilityInitiative,
} from './api/operations.api';

export const apiService = {
    // Auth
    login,
    register,
    validateToken,

    // Users
    getUsers,
    updateUser,
    deleteUser,

    // Data Management
    getData,
    updateData,
    initializeData,
    addBlockchainEvent,
    createCargoOffer,
    createServiceRequest,
    acceptQuote,

    // Smart Matching
    findMatches,
    getEmptyLegs,
    proposeMatch,
    acceptMatch,
    rejectMatch,
    getCarbonImpact,
    getPendingMatches,

    // Carbon Footprint
    calculateCarbonEmissions,
    getGlobalCarbonStats,
    getCarbonSummary,
    generateESGCertificate,
    getESGCertificates,

    // Operations (Telemetry, Trips, Alerts, Sustainability)
    sendTelemetry,
    startTrip,
    pauseTrip,
    endTrip,
    markAlertAsRead,
    analyzeSustainabilityInitiative,
};
