/**
 * @fileoverview Unit tests for matching.controller.ts (SRE Gateway Proxy)
 *
 * Validates the proxy resilience patterns:
 * - AbortSignal timeout (15s) → HTTP 504 Gateway Timeout
 * - Python 5xx → HTTP 502 Bad Gateway  
 * - Python 4xx → Forwarded as-is
 * - Happy path → 200 with data passthrough
 * - Network failure → HTTP 500
 * - Input validation → HTTP 400
 * - Auth guard → HTTP 401
 */

import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';

// ============================================
// Mock Express req/res
// ============================================

function createMockReq(overrides: any = {}): any {
    return {
        body: {},
        params: {},
        headers: {},
        query: {},
        ...overrides,
    };
}

function createMockRes(): any {
    const res: any = {
        statusCode: 200,
        body: null,
        status: vi.fn((code: number) => {
            res.statusCode = code;
            return res;
        }),
        json: vi.fn((data: any) => {
            res.body = data;
            return res;
        }),
    };
    return res;
}

// ============================================
// Tests
// ============================================

describe('Matching Controller — SRE Gateway Proxy', () => {
    let controller: typeof import('../controllers/matching.controller.js');

    beforeEach(async () => {
        vi.resetModules();
        vi.stubGlobal('fetch', vi.fn());
        process.env.PYTHON_API_URL = 'http://python-fms:8000';

        controller = await import('../controllers/matching.controller.js');
    });

    afterEach(() => {
        vi.restoreAllMocks();
        vi.unstubAllGlobals();
        delete process.env.PYTHON_API_URL;
    });

    // --------------------------------------------------
    // findMatches — Input Validation
    // --------------------------------------------------

    describe('findMatches() — Validation', () => {
        it('should return 400 when cargoId is missing', async () => {
            const req = createMockReq({
                body: { origin: 'Santiago', destination: 'Valparaíso', weightKg: 1000 },
            });
            const res = createMockRes();

            await controller.findMatches(req, res);

            expect(res.statusCode).toBe(400);
            expect(res.body.success).toBe(false);
            expect(res.body.message).toContain('cargoId');
        });

        it('should return 400 when weightKg is missing', async () => {
            const req = createMockReq({
                body: { cargoId: 'order-1', origin: 'Santiago', destination: 'Valpo' },
            });
            const res = createMockRes();

            await controller.findMatches(req, res);

            expect(res.statusCode).toBe(400);
        });
    });

    // --------------------------------------------------
    // Happy Path — Proxy Success
    // --------------------------------------------------

    describe('getEmptyLegs() — Happy Path', () => {
        it('should proxy GET to Python and return 200 with data', async () => {
            const pythonResponse = {
                success: true,
                data: [{ vehicleId: 'v1', carrierName: 'TransLogic' }],
                count: 1,
            };

            const mockFetch = vi.fn().mockResolvedValue({
                ok: true,
                status: 200,
                json: () => Promise.resolve(pythonResponse),
            });
            vi.stubGlobal('fetch', mockFetch);

            const req = createMockReq();
            const res = createMockRes();

            await controller.getEmptyLegs(req, res);

            expect(res.statusCode).toBe(200);
            expect(res.body).toEqual(pythonResponse);
            expect(mockFetch).toHaveBeenCalledWith(
                'http://python-fms:8000/api/matching/empty-legs',
                expect.objectContaining({ method: 'GET' }),
            );
        });
    });

    // --------------------------------------------------
    // 🔴 CRITICAL: AbortSignal Timeout → 504
    // --------------------------------------------------

    describe('proxyToPython() — Timeout Handling', () => {
        it('should return 504 Gateway Timeout when Python hangs beyond 15s', async () => {
            // Simulate AbortError (what AbortSignal.timeout() throws)
            const abortError = new DOMException(
                'The operation was aborted due to timeout',
                'TimeoutError',
            );

            const mockFetch = vi.fn().mockRejectedValue(abortError);
            vi.stubGlobal('fetch', mockFetch);

            const req = createMockReq();
            const res = createMockRes();

            await controller.getEmptyLegs(req, res);

            expect(res.statusCode).toBe(504);
            expect(res.body.success).toBe(false);
            expect(res.body.message).toContain('Gateway Timeout');
        });

        it('should return 504 for AbortError variant', async () => {
            const abortError = new DOMException('signal aborted', 'AbortError');

            const mockFetch = vi.fn().mockRejectedValue(abortError);
            vi.stubGlobal('fetch', mockFetch);

            const req = createMockReq();
            const res = createMockRes();

            await controller.getCarbonImpact(req, res);

            expect(res.statusCode).toBe(504);
            expect(res.body.message).toContain('Gateway Timeout');
        });
    });

    // --------------------------------------------------
    // Python 5xx → 502 Bad Gateway
    // --------------------------------------------------

    describe('proxyToPython() — Python Server Error', () => {
        it('should return 502 when Python returns 500', async () => {
            const mockFetch = vi.fn().mockResolvedValue({
                ok: false,
                status: 500,
                text: () => Promise.resolve('Internal Server Error'),
            });
            vi.stubGlobal('fetch', mockFetch);

            const req = createMockReq();
            const res = createMockRes();

            await controller.getEmptyLegs(req, res);

            expect(res.statusCode).toBe(502);
            expect(res.body.success).toBe(false);
        });

        it('should return 502 when Python returns 503', async () => {
            const mockFetch = vi.fn().mockResolvedValue({
                ok: false,
                status: 503,
                text: () => Promise.resolve('Service Unavailable'),
            });
            vi.stubGlobal('fetch', mockFetch);

            const req = createMockReq();
            const res = createMockRes();

            await controller.getEmptyLegs(req, res);

            expect(res.statusCode).toBe(502);
        });
    });

    // --------------------------------------------------
    // Python 4xx → Forwarded as-is
    // --------------------------------------------------

    describe('proxyToPython() — Python Client Error', () => {
        it('should forward 404 from Python as-is', async () => {
            const mockFetch = vi.fn().mockResolvedValue({
                ok: false,
                status: 404,
                text: () => Promise.resolve('Not Found'),
            });
            vi.stubGlobal('fetch', mockFetch);

            const req = createMockReq();
            const res = createMockRes();

            await controller.getEmptyLegs(req, res);

            expect(res.statusCode).toBe(404);
        });

        it('should forward 422 from Python as-is', async () => {
            const mockFetch = vi.fn().mockResolvedValue({
                ok: false,
                status: 422,
                text: () => Promise.resolve('Validation Error'),
            });
            vi.stubGlobal('fetch', mockFetch);

            const req = createMockReq();
            const res = createMockRes();

            await controller.getEmptyLegs(req, res);

            expect(res.statusCode).toBe(422);
        });
    });

    // --------------------------------------------------
    // Network Failure → 500
    // --------------------------------------------------

    describe('proxyToPython() — Network Failure', () => {
        it('should return 500 when Python is completely unreachable', async () => {
            const networkError = new Error('ECONNREFUSED: connect ECONNREFUSED 127.0.0.1:8000');
            (networkError as any).name = 'Error';

            const mockFetch = vi.fn().mockRejectedValue(networkError);
            vi.stubGlobal('fetch', mockFetch);

            const req = createMockReq();
            const res = createMockRes();

            await controller.getEmptyLegs(req, res);

            expect(res.statusCode).toBe(500);
            expect(res.body.success).toBe(false);
            expect(res.body.message).toContain('Error communicating with FMS Engine');
        });
    });

    // --------------------------------------------------
    // proposeMatch — Validation + Proxy
    // --------------------------------------------------

    describe('proposeMatch() — Validation', () => {
        it('should return 400 when vehicleId is missing', async () => {
            const req = createMockReq({ body: { cargoId: 'cargo-1' } });
            const res = createMockRes();

            await controller.proposeMatch(req, res);

            expect(res.statusCode).toBe(400);
            expect(res.body.message).toContain('vehicleId');
        });

        it('should return 400 when cargoId is missing', async () => {
            const req = createMockReq({ body: { vehicleId: 'v1' } });
            const res = createMockRes();

            await controller.proposeMatch(req, res);

            expect(res.statusCode).toBe(400);
        });
    });

    // --------------------------------------------------
    // acceptMatch / rejectMatch — Path Params
    // --------------------------------------------------

    describe('acceptMatch() — Path Param Routing', () => {
        it('should route POST to /api/matching/accept/{id}', async () => {
            const mockFetch = vi.fn().mockResolvedValue({
                ok: true,
                status: 200,
                json: () => Promise.resolve({ success: true, data: { id: 'match-1' } }),
            });
            vi.stubGlobal('fetch', mockFetch);

            const req = createMockReq({ params: { id: 'match-1' } });
            const res = createMockRes();

            await controller.acceptMatch(req, res);

            expect(mockFetch).toHaveBeenCalledWith(
                'http://python-fms:8000/api/matching/accept/match-1',
                expect.objectContaining({ method: 'POST' }),
            );
            expect(res.statusCode).toBe(200);
        });
    });

    describe('rejectMatch() — Path Param Routing', () => {
        it('should route POST to /api/matching/reject/{id}', async () => {
            const mockFetch = vi.fn().mockResolvedValue({
                ok: true,
                status: 200,
                json: () => Promise.resolve({ success: true }),
            });
            vi.stubGlobal('fetch', mockFetch);

            const req = createMockReq({ params: { id: 'match-2' } });
            const res = createMockRes();

            await controller.rejectMatch(req, res);

            expect(mockFetch).toHaveBeenCalledWith(
                'http://python-fms:8000/api/matching/reject/match-2',
                expect.objectContaining({ method: 'POST' }),
            );
        });
    });

    // --------------------------------------------------
    // getPendingMatches — Auth Guard
    // --------------------------------------------------

    describe('getPendingMatches() — Auth Guard', () => {
        it('should return 401 when no user is authenticated', async () => {
            const req = createMockReq(); // No user
            const res = createMockRes();

            await controller.getPendingMatches(req, res);

            expect(res.statusCode).toBe(401);
            expect(res.body.success).toBe(false);
            expect(res.body.message).toContain('Authentication required');
        });

        it('should proxy to Python with carrierId when authenticated', async () => {
            const mockFetch = vi.fn().mockResolvedValue({
                ok: true,
                status: 200,
                json: () => Promise.resolve({ success: true, data: [], count: 0 }),
            });
            vi.stubGlobal('fetch', mockFetch);

            const req = createMockReq();
            (req as any).user = { id: 'carrier-xyz' };
            const res = createMockRes();

            await controller.getPendingMatches(req, res);

            expect(mockFetch).toHaveBeenCalledWith(
                'http://python-fms:8000/api/matching/pending?carrierId=carrier-xyz',
                expect.objectContaining({ method: 'GET' }),
            );
            expect(res.statusCode).toBe(200);
        });
    });

    // --------------------------------------------------
    // JWT Propagation
    // --------------------------------------------------

    describe('JWT Propagation', () => {
        it('should forward Authorization header to Python', async () => {
            const mockFetch = vi.fn().mockResolvedValue({
                ok: true,
                status: 200,
                json: () => Promise.resolve({ success: true }),
            });
            vi.stubGlobal('fetch', mockFetch);

            const req = createMockReq({
                headers: { authorization: 'Bearer eyJhbGciOiJIUzI1NiJ9.test' },
            });
            const res = createMockRes();

            await controller.getEmptyLegs(req, res);

            const fetchCall = mockFetch.mock.calls[0];
            expect(fetchCall[1].headers.Authorization).toBe('Bearer eyJhbGciOiJIUzI1NiJ9.test');
        });

        it('should not include Authorization header when absent', async () => {
            const mockFetch = vi.fn().mockResolvedValue({
                ok: true,
                status: 200,
                json: () => Promise.resolve({ success: true }),
            });
            vi.stubGlobal('fetch', mockFetch);

            const req = createMockReq({ headers: {} });
            const res = createMockRes();

            await controller.getEmptyLegs(req, res);

            const fetchCall = mockFetch.mock.calls[0];
            expect(fetchCall[1].headers.Authorization).toBeUndefined();
        });
    });
});
