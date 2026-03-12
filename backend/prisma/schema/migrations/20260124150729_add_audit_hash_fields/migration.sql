/*
  Tamper-Evident Audit Logging - Phase 1
  
  This migration adds hash chaining fields to BlockchainEvent for immutability verification.
  
  Strategy for existing records:
  1. Add columns as nullable first
  2. Populate existing records with placeholder hashes (marked as LEGACY)
  3. Apply NOT NULL constraint to currentHash
*/

-- Step 1: Add columns as nullable
ALTER TABLE "BlockchainEvent" ADD COLUMN IF NOT EXISTS "previousHash" TEXT;
ALTER TABLE "BlockchainEvent" ADD COLUMN IF NOT EXISTS "currentHash" TEXT;

-- Step 2: Populate existing records with placeholder hashes
-- These are marked as LEGACY since they were created before tamper-evident logging
UPDATE "BlockchainEvent" 
SET 
  "previousHash" = NULL,
  "currentHash" = 'LEGACY_' || encode(sha256(CAST(id || timestamp::text || "eventType" || details::text AS bytea)), 'hex')
WHERE "currentHash" IS NULL;

-- Step 3: Make currentHash required (NOT NULL)
ALTER TABLE "BlockchainEvent" ALTER COLUMN "currentHash" SET NOT NULL;

-- Step 4: Create index for chain verification
CREATE INDEX IF NOT EXISTS "BlockchainEvent_currentHash_idx" ON "BlockchainEvent"("currentHash");
