/**
 * Preferences Controller
 * 
 * Handles user preferences for cargo filtering.
 */

import { Response } from 'express';
import { AuthRequest } from '../middleware/auth.js';
import { PrismaClient } from '@prisma/client';

const prisma = new PrismaClient();

// Default preferences structure
const DEFAULT_PREFERENCES = {
    routes: [],
    cargoTypes: [],
    minWeight: null,
    maxWeight: null,
    minVolume: null,
    maxVolume: null,
    notifications: {
        email: true,
        inApp: true,
    },
};

export const preferencesController = {
    /**
     * GET /api/preferences
     * Get user preferences
     */
    getPreferences: async (req: AuthRequest, res: Response) => {
        try {
            const userId = req.user?.userId;
            if (!userId) {
                res.status(401).json({ error: 'Unauthorized' });
                return;
            }

            const user = await prisma.user.findUnique({
                where: { id: userId },
                select: { preferences: true },
            });

            const preferences = user?.preferences || DEFAULT_PREFERENCES;
            res.json({ preferences });
        } catch (error) {
            console.error('Error fetching preferences:', error);
            res.status(500).json({ error: 'Failed to fetch preferences' });
        }
    },

    /**
     * PUT /api/preferences
     * Update user preferences
     */
    updatePreferences: async (req: AuthRequest, res: Response) => {
        try {
            const userId = req.user?.userId;
            if (!userId) {
                res.status(401).json({ error: 'Unauthorized' });
                return;
            }

            const updates = req.body;

            // Validate structure
            if (updates.routes && !Array.isArray(updates.routes)) {
                res.status(400).json({ error: 'Invalid routes format' });
                return;
            }
            if (updates.cargoTypes && !Array.isArray(updates.cargoTypes)) {
                res.status(400).json({ error: 'Invalid cargoTypes format' });
                return;
            }

            // Get current preferences
            const user = await prisma.user.findUnique({
                where: { id: userId },
                select: { preferences: true },
            });

            const currentPrefs = (user?.preferences as Record<string, unknown>) || DEFAULT_PREFERENCES;

            // Merge preferences
            const newPreferences = {
                ...currentPrefs,
                ...updates,
                notifications: {
                    ...(currentPrefs.notifications as Record<string, boolean> || {}),
                    ...(updates.notifications || {}),
                },
            };

            // Update user
            await prisma.user.update({
                where: { id: userId },
                data: { preferences: newPreferences },
            });

            res.json({ success: true, preferences: newPreferences });
        } catch (error) {
            console.error('Error updating preferences:', error);
            res.status(500).json({ error: 'Failed to update preferences' });
        }
    },

    /**
     * POST /api/preferences/routes
     * Add a favorite route
     */
    addFavoriteRoute: async (req: AuthRequest, res: Response) => {
        try {
            const userId = req.user?.userId;
            if (!userId) {
                res.status(401).json({ error: 'Unauthorized' });
                return;
            }

            const { origin, destination } = req.body;
            if (!origin || !destination) {
                res.status(400).json({ error: 'Origin and destination are required' });
                return;
            }

            const user = await prisma.user.findUnique({
                where: { id: userId },
                select: { preferences: true },
            });

            const prefs = (user?.preferences as Record<string, unknown>) || DEFAULT_PREFERENCES;
            const routes = (prefs.routes as Array<{ origin: string; destination: string }>) || [];

            // Check if route already exists
            const exists = routes.some(r => r.origin === origin && r.destination === destination);
            if (exists) {
                res.status(400).json({ error: 'Route already exists in favorites' });
                return;
            }

            routes.push({ origin, destination });

            await prisma.user.update({
                where: { id: userId },
                data: { preferences: { ...prefs, routes } },
            });

            res.json({ success: true, routes });
        } catch (error) {
            console.error('Error adding favorite route:', error);
            res.status(500).json({ error: 'Failed to add favorite route' });
        }
    },

    /**
     * DELETE /api/preferences/routes
     * Remove a favorite route
     */
    removeFavoriteRoute: async (req: AuthRequest, res: Response) => {
        try {
            const userId = req.user?.userId;
            if (!userId) {
                res.status(401).json({ error: 'Unauthorized' });
                return;
            }

            const { origin, destination } = req.body;
            if (!origin || !destination) {
                res.status(400).json({ error: 'Origin and destination are required' });
                return;
            }

            const user = await prisma.user.findUnique({
                where: { id: userId },
                select: { preferences: true },
            });

            const prefs = (user?.preferences as Record<string, unknown>) || DEFAULT_PREFERENCES;
            let routes = (prefs.routes as Array<{ origin: string; destination: string }>) || [];

            routes = routes.filter(r => !(r.origin === origin && r.destination === destination));

            await prisma.user.update({
                where: { id: userId },
                data: { preferences: { ...prefs, routes } },
            });

            res.json({ success: true, routes });
        } catch (error) {
            console.error('Error removing favorite route:', error);
            res.status(500).json({ error: 'Failed to remove favorite route' });
        }
    },
};
