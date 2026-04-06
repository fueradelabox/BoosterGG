/**
 * localStorageService Tests
 * Tests for the localStorage abstraction layer
 */

import { describe, it, expect, beforeEach, vi, afterEach } from 'vitest';
import { localStorageService } from '../../../services/localStorageService';
import { LOCALSTORAGE_KEYS } from '../../../constants';
import { UserProfile } from '../../../types';

// Mock localStorage
const localStorageMock = (() => {
    let store: Record<string, string> = {};
    return {
        getItem: vi.fn((key: string) => store[key] || null),
        setItem: vi.fn((key: string, value: string) => {
            store[key] = value;
        }),
        removeItem: vi.fn((key: string) => {
            delete store[key];
        }),
        clear: vi.fn(() => {
            store = {};
        }),
        get length() {
            return Object.keys(store).length;
        },
        key: vi.fn((index: number) => Object.keys(store)[index] || null),
    };
})();

Object.defineProperty(window, 'localStorage', {
    value: localStorageMock,
});

describe('localStorageService', () => {
    beforeEach(() => {
        localStorageMock.clear();
        vi.clearAllMocks();
    });

    afterEach(() => {
        localStorageMock.clear();
    });

    describe('isAvailable', () => {
        it('should return true when localStorage is available', () => {
            expect(localStorageService.isAvailable()).toBe(true);
        });

        it('should return false when localStorage throws', () => {
            localStorageMock.setItem.mockImplementationOnce(() => {
                throw new Error('Storage quota exceeded');
            });
            expect(localStorageService.isAvailable()).toBe(false);
        });
    });

    describe('getItem / setItem', () => {
        it('should store and retrieve a simple value', () => {
            localStorageService.setItem('testKey', { foo: 'bar' });
            expect(localStorageMock.setItem).toHaveBeenCalledWith(
                'testKey',
                JSON.stringify({ foo: 'bar' })
            );
        });

        it('should retrieve stored value correctly', () => {
            localStorageMock.setItem('testKey', JSON.stringify({ foo: 'bar' }));
            const result = localStorageService.getItem<{ foo: string }>('testKey');
            expect(result).toEqual({ foo: 'bar' });
        });

        it('should return null for non-existent key', () => {
            const result = localStorageService.getItem('nonExistent');
            expect(result).toBeNull();
        });

        it('should handle corrupted JSON gracefully', () => {
            localStorageMock.getItem.mockReturnValueOnce('not valid json{');
            const consoleSpy = vi.spyOn(console, 'error').mockImplementation(() => { });

            const result = localStorageService.getItem('badKey');

            expect(result).toBeNull();
            expect(consoleSpy).toHaveBeenCalled();
            consoleSpy.mockRestore();
        });
    });

    describe('removeItem', () => {
        it('should remove an item from storage', () => {
            localStorageMock.setItem('toRemove', JSON.stringify('value'));
            localStorageService.removeItem('toRemove');
            expect(localStorageMock.removeItem).toHaveBeenCalledWith('toRemove');
        });
    });

    describe('Auth Data', () => {
        const mockUser: UserProfile = {
    shipperId: null,
    carrierId: null,
            id: 'user-123',
            email: 'test@example.com',
            name: 'Test User',
            role: 'Shipper',
            companyName: 'Test Company',
            rating: 4.5,
            completedTrips: 10,
            status: 'Active',
            preferences: {
                language: 'es',
                notifications: { email: true, inApp: true, sms: false },
                theme: 'dark',
            },
        };

        it('should store auth data correctly', () => {
            localStorageService.setAuthData('jwt-token-123', mockUser);

            expect(localStorageMock.setItem).toHaveBeenCalledWith(
                LOCALSTORAGE_KEYS.AUTH_TOKEN,
                expect.any(String)
            );

            const storedData = JSON.parse(
                localStorageMock.setItem.mock.calls[0][1]
            );
            expect(storedData.token).toBe('jwt-token-123');
            expect(storedData.user.id).toBe('user-123');
        });

        it('should retrieve auth data correctly', () => {
            const authData = { token: 'jwt-token-123', user: mockUser };
            localStorageMock.getItem.mockReturnValueOnce(JSON.stringify(authData));

            const result = localStorageService.getAuthData();

            expect(result?.token).toBe('jwt-token-123');
            expect(result?.user.id).toBe('user-123');
        });

        it('should return null when no auth data exists', () => {
            localStorageMock.getItem.mockReturnValueOnce(null);
            const result = localStorageService.getAuthData();
            expect(result).toBeNull();
        });

        it('should remove auth data correctly', () => {
            localStorageService.removeAuthData();
            expect(localStorageMock.removeItem).toHaveBeenCalledWith(
                LOCALSTORAGE_KEYS.AUTH_TOKEN
            );
        });
    });

    describe('getStorageInfo', () => {
        it('should return storage usage info', () => {
            localStorageMock.setItem('key1', 'value1');
            localStorageMock.setItem('key2', 'value2');

            const info = localStorageService.getStorageInfo();

            expect(info).not.toBeNull();
            expect(info).toHaveProperty('used');
            expect(info).toHaveProperty('usedKB');
            expect(info).toHaveProperty('estimatedQuota');
            expect(info).toHaveProperty('usagePercent');
        });
    });

    describe('Generic getData / setData', () => {
        it('should warn for unknown data types', () => {
            const consoleSpy = vi.spyOn(console, 'warn').mockImplementation(() => { });

            localStorageService.getData('unknownType');

            expect(consoleSpy).toHaveBeenCalledWith('Unknown dataType: unknownType');
            consoleSpy.mockRestore();
        });
    });
});
