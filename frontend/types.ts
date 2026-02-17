/**
 * Booster 2.0 — Types (Barrel Re-export)
 *
 * All types have been modularized into domain-specific files under types/.
 * This file re-exports everything for backward compatibility.
 *
 * New code should import from specific domain files:
 *   import type { UserProfile } from './types/auth';
 *   import type { CargoOffer } from './types/cargo';
 */
export * from './types/index';
