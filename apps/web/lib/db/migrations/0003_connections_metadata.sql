-- Migration 0003: Add metadata jsonb column to connections table
-- Added in TASK-014 (Gmail OAuth + encrypted token storage).
--
-- Stores encrypted token blobs: { iv, authTag, accessTokenCiphertext, refreshTokenCiphertext, expiresAt }
-- All crypto values hex-encoded. Option A chosen over dedicated columns (flexible, future-proof).
-- See apps/web/lib/db/schema.ts connections.metadata for full shape documentation.

ALTER TABLE "connections" ADD COLUMN "metadata" jsonb;
