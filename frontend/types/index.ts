/**
 * Booster 2.0 — Types Barrel Export
 *
 * Re-exports all domain types for backward compatibility.
 * New code should import from specific domain files:
 *
 *   import type { UserProfile } from './types/auth';
 *   import type { CargoOffer } from './types/cargo';
 */

export * from './common';
export * from './auth';
export * from './cargo';
export * from './fleet';
export * from './carbon';
export * from './matching';
export * from './routing';
