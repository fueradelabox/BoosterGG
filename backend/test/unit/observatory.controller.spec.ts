import { describe, test, expect, vi, beforeEach } from 'vitest';
import { observatoryController } from '../../src/controllers/observatory.controller.js';
import { Request, Response } from 'express';

// Partial Mock for Prisma
const { findManyInitiativesMock, findManyESGReportsMock } = vi.hoisted(() => {
    return {
        findManyInitiativesMock: vi.fn(),
        findManyESGReportsMock: vi.fn()
    };
});

vi.mock('@prisma/client', () => {
    return {
        PrismaClient: class {
            sustainabilityInitiative = {
                findMany: findManyInitiativesMock
            };
            eSGReport = {
                findMany: findManyESGReportsMock
            };
        }
    };
});

describe('Observatory Controller', () => {
    let req: Partial<Request>;
    let res: Partial<Response>;
    let jsonMock: any;
    let statusMock: any;

    beforeEach(() => {
        req = {};
        jsonMock = vi.fn().mockReturnThis();
        statusMock = vi.fn().mockReturnThis();
        res = {
            json: jsonMock,
            status: statusMock,
        };
        vi.clearAllMocks();
    });

    test('getPredictions should return congestion predictions', async () => {
        await observatoryController.getPredictions(req as Request, res as Response);

        expect(jsonMock).toHaveBeenCalled();
        const responseData = jsonMock.mock.calls[0][0];
        expect(responseData.success).toBe(true);
        expect(responseData.data).toBeInstanceOf(Array);
        expect(responseData.data.length).toBeGreaterThan(0);
        expect(responseData.data[0]).toHaveProperty('corridor');
        expect(responseData.data[0]).toHaveProperty('confidence');
    });

    test('getInitiatives should return active initiatives from DB', async () => {
        const mockInitiatives = [
            { id: '1', title: 'Eco Driving', isActive: true }
        ];
        findManyInitiativesMock.mockResolvedValueOnce(mockInitiatives);

        await observatoryController.getInitiatives(req as Request, res as Response);

        expect(findManyInitiativesMock).toHaveBeenCalledWith({
            orderBy: { createdAt: 'desc' },
            where: { isActive: true }
        });

        expect(jsonMock).toHaveBeenCalledWith({
            success: true,
            data: mockInitiatives
        });
    });

    test('getESGReports should return reports from DB', async () => {
        const mockReports = [
            { id: '1', title: '2025 Report', year: 2025 }
        ];
        findManyESGReportsMock.mockResolvedValueOnce(mockReports);

        await observatoryController.getESGReports(req as Request, res as Response);

        expect(findManyESGReportsMock).toHaveBeenCalledWith({
            orderBy: { year: 'desc' }
        });

        expect(jsonMock).toHaveBeenCalledWith({
            success: true,
            data: mockReports
        });
    });

    test('getInitiatives should handle DB errors gracefully', async () => {
        findManyInitiativesMock.mockRejectedValueOnce(new Error('DB Error'));

        await observatoryController.getInitiatives(req as Request, res as Response);

        expect(statusMock).toHaveBeenCalledWith(500);
        expect(jsonMock).toHaveBeenCalledWith({
            success: false,
            message: 'Failed to fetch initiatives'
        });
    });
});
