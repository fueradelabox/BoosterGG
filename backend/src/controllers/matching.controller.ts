import { Request, Response } from 'express';

const PYTHON_API_URL = process.env.PYTHON_API_URL || 'http://localhost:8000';
const PROXY_TIMEOUT_MS = 15000;

// ============================================
// SRE Gateway Helper
// ============================================

async function proxyToPython(
    req: Request,
    res: Response,
    method: 'GET' | 'POST',
    path: string,
    routeName: string,
): Promise<Response> {
    const targetUrl = `${PYTHON_API_URL}${path}`;

    console.info(`[FMS Gateway] Routing ${routeName} → ${targetUrl}`);

    try {
        const fetchOptions: RequestInit = {
            method,
            headers: {
                'Content-Type': 'application/json',
                ...(req.headers.authorization && { 'Authorization': req.headers.authorization }),
            },
            signal: AbortSignal.timeout(PROXY_TIMEOUT_MS),
        };

        if (method === 'POST' && req.body) {
            fetchOptions.body = JSON.stringify(req.body);
        }

        const response = await fetch(targetUrl, fetchOptions);

        if (!response.ok) {
            const errorText = await response.text();
            console.error(`[FMS Gateway] ${routeName} error from Python (${response.status}):`, errorText);
            return res.status(response.status >= 500 ? 502 : response.status).json({
                success: false,
                message: `Error from FMS Engine: ${routeName}`,
            });
        }

        const data: any = await response.json();
        return res.status(response.status).json(data);

    } catch (error: any) {
        if (error.name === 'TimeoutError' || error.name === 'AbortError') {
            console.warn(`[FMS Gateway] Timeout on ${routeName}`);
            return res.status(504).json({
                success: false,
                message: 'Gateway Timeout: Python FMS Engine did not respond in time.',
            });
        }

        console.error(`[FMS Gateway] Network failure on ${routeName}:`, error);
        return res.status(500).json({
            success: false,
            message: 'Error communicating with FMS Engine.',
        });
    }
}

// ============================================
// 1. Find Matches (Smart AI Matching) — Proxy
// ============================================

export async function findMatches(req: Request, res: Response) {
    const { cargoId, origin, destination, weightKg } = req.body;

    if (!cargoId || !origin || !destination || !weightKg) {
        return res.status(400).json({
            success: false,
            message: 'cargoId, origin, destination, and weightKg are required',
        });
    }

    return proxyToPython(
        req, res, 'POST',
        `/api/fms/orders/${cargoId}/smart-matches`,
        'SmartMatch',
    );
}

// ============================================
// 2. Empty Legs — Proxy
// ============================================

export async function getEmptyLegs(_req: Request, res: Response) {
    return proxyToPython(
        _req, res, 'GET',
        '/api/matching/empty-legs',
        'EmptyLegs',
    );
}

// ============================================
// 3. Propose Match — Proxy
// ============================================

export async function proposeMatch(req: Request, res: Response) {
    const { vehicleId, cargoId } = req.body;

    if (!vehicleId || !cargoId) {
        return res.status(400).json({
            success: false,
            message: 'vehicleId and cargoId are required',
        });
    }

    return proxyToPython(
        req, res, 'POST',
        '/api/matching/propose',
        'ProposeMatch',
    );
}

// ============================================
// 4. Accept Match — Proxy
// ============================================

export async function acceptMatch(req: Request, res: Response) {
    const { id } = req.params;

    return proxyToPython(
        req, res, 'POST',
        `/api/matching/accept/${id}`,
        'AcceptMatch',
    );
}

// ============================================
// 5. Reject Match — Proxy
// ============================================

export async function rejectMatch(req: Request, res: Response) {
    const { id } = req.params;

    return proxyToPython(
        req, res, 'POST',
        `/api/matching/reject/${id}`,
        'RejectMatch',
    );
}

// ============================================
// 6. Carbon Impact — Proxy
// ============================================

export async function getCarbonImpact(_req: Request, res: Response) {
    return proxyToPython(
        _req, res, 'GET',
        '/api/matching/carbon-impact',
        'CarbonImpact',
    );
}

// ============================================
// 7. Pending Matches — Proxy
// ============================================

export async function getPendingMatches(req: Request, res: Response) {
    const carrierId = (req as any).user?.id;

    if (!carrierId) {
        return res.status(401).json({
            success: false,
            message: 'Authentication required',
        });
    }

    return proxyToPython(
        req, res, 'GET',
        `/api/matching/pending?carrierId=${carrierId}`,
        'PendingMatches',
    );
}
