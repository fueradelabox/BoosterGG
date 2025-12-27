import { Request, Response } from 'express';
import * as matchingService from '../services/matching.service.js';

/**
 * Find matching candidates for a cargo offer
 * POST /api/matching/find-matches
 */
export async function findMatches(req: Request, res: Response) {
    try {
        const { cargoId, origin, destination, weightKg, volumeM3, pickupDate } = req.body;

        if (!origin || !destination || !weightKg) {
            return res.status(400).json({
                success: false,
                message: 'Origin, destination, and weightKg are required',
            });
        }

        const matches = await matchingService.findMatchesForCargo({
            cargoId,
            origin,
            destination,
            weightKg,
            volumeM3: volumeM3 || 0,
            pickupDate: pickupDate ? new Date(pickupDate) : new Date(),
        });

        return res.json({
            success: true,
            data: matches,
            count: matches.length,
        });
    } catch (error) {
        console.error('Error finding matches:', error);
        return res.status(500).json({
            success: false,
            message: 'Failed to find matches',
        });
    }
}

/**
 * Get all available empty legs
 * GET /api/matching/empty-legs
 */
export async function getEmptyLegs(_req: Request, res: Response) {
    try {
        const emptyLegs = await matchingService.findEmptyLegs();

        return res.json({
            success: true,
            data: emptyLegs,
            count: emptyLegs.length,
        });
    } catch (error) {
        console.error('Error getting empty legs:', error);
        return res.status(500).json({
            success: false,
            message: 'Failed to get empty legs',
        });
    }
}

/**
 * Create a match proposal
 * POST /api/matching/propose
 */
export async function proposeMatch(req: Request, res: Response) {
    try {
        const {
            vehicleId,
            cargoId,
            matchScore,
            distanceDetour,
            timeDetour,
            carbonSaved,
            originalOrigin,
            originalDestination,
            originalEta,
        } = req.body;

        if (!vehicleId || !cargoId) {
            return res.status(400).json({
                success: false,
                message: 'vehicleId and cargoId are required',
            });
        }

        const match = await matchingService.createMatchProposal({
            vehicleId,
            cargoId,
            matchScore: matchScore || 0,
            distanceDetour: distanceDetour || 0,
            timeDetour: timeDetour || 0,
            carbonSaved: carbonSaved || 0,
            originalOrigin: originalOrigin || '',
            originalDestination: originalDestination || '',
            originalEta: originalEta ? new Date(originalEta) : new Date(),
        });

        return res.status(201).json({
            success: true,
            data: match,
        });
    } catch (error) {
        console.error('Error creating match proposal:', error);
        return res.status(500).json({
            success: false,
            message: 'Failed to create match proposal',
        });
    }
}

/**
 * Accept a match
 * POST /api/matching/accept/:id
 */
export async function acceptMatch(req: Request, res: Response) {
    try {
        const { id } = req.params;

        const match = await matchingService.acceptMatch(id);

        return res.json({
            success: true,
            data: match,
            message: 'Match accepted successfully',
        });
    } catch (error) {
        console.error('Error accepting match:', error);
        return res.status(500).json({
            success: false,
            message: 'Failed to accept match',
        });
    }
}

/**
 * Reject a match
 * POST /api/matching/reject/:id
 */
export async function rejectMatch(req: Request, res: Response) {
    try {
        const { id } = req.params;

        const match = await matchingService.rejectMatch(id);

        return res.json({
            success: true,
            data: match,
            message: 'Match rejected',
        });
    } catch (error) {
        console.error('Error rejecting match:', error);
        return res.status(500).json({
            success: false,
            message: 'Failed to reject match',
        });
    }
}

/**
 * Get carbon impact summary
 * GET /api/matching/carbon-impact
 */
export async function getCarbonImpact(_req: Request, res: Response) {
    try {
        const summary = await matchingService.getCarbonImpactSummary();

        return res.json({
            success: true,
            data: summary,
        });
    } catch (error) {
        console.error('Error getting carbon impact:', error);
        return res.status(500).json({
            success: false,
            message: 'Failed to get carbon impact summary',
        });
    }
}

/**
 * Get pending matches for the current carrier
 * GET /api/matching/pending
 */
export async function getPendingMatches(req: Request, res: Response) {
    try {
        // Get carrier ID from authenticated user
        const carrierId = (req as any).user?.id;

        if (!carrierId) {
            return res.status(401).json({
                success: false,
                message: 'Authentication required',
            });
        }

        const matches = await matchingService.getPendingMatchesForCarrier(carrierId);

        return res.json({
            success: true,
            data: matches,
            count: matches.length,
        });
    } catch (error) {
        console.error('Error getting pending matches:', error);
        return res.status(500).json({
            success: false,
            message: 'Failed to get pending matches',
        });
    }
}
