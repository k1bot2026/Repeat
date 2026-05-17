/**
 * Database query helpers for the `connections` table.
 *
 * Connections represent OAuth links between a Repeat user and an external service
 * (Gmail, Outlook, Google Sheets, etc.). Encrypted token blobs are stored in the
 * `metadata` jsonb column (Option A from TASK-014 spec — flexible, one migration).
 *
 * Metadata shape for Gmail connections:
 * {
 *   iv: string;                      // hex
 *   authTag: string;                 // hex
 *   accessTokenCiphertext: string;   // hex
 *   refreshTokenCiphertext: string;  // hex
 *   expiresAt: number;               // Unix timestamp (seconds)
 * }
 */

import { eq, and } from "drizzle-orm";
import { db } from "@/lib/db";
import { connections } from "@/lib/db/schema";
import type { Connection } from "@/lib/db/schema";

export type { Connection };

/** Shape of the encrypted token metadata stored in connections.metadata. */
export type ConnectionTokenMetadata = {
  iv: string;
  authTag: string;
  accessTokenCiphertext: string;
  refreshTokenCiphertext: string;
  expiresAt: number; // Unix timestamp in seconds
};

/** Input for creating a new connection row. */
export type CreateConnectionInput = {
  userId: string;
  provider: string;
  accountIdentifier: string;
  metadata: ConnectionTokenMetadata;
  n8nCredentialId?: string;
  status?: string;
};

/**
 * Insert a new connection row. Returns the created row.
 */
export async function createConnection(
  input: CreateConnectionInput,
): Promise<Connection> {
  const [row] = await db
    .insert(connections)
    .values({
      userId: input.userId,
      provider: input.provider,
      accountIdentifier: input.accountIdentifier,
      metadata: input.metadata,
      n8nCredentialId: input.n8nCredentialId ?? null,
      status: input.status ?? "active",
    })
    .returning();

  if (!row) {
    throw new Error("Failed to create connection — insert returned no rows");
  }

  return row;
}

/**
 * Retrieve a connection by ID. Returns null if not found.
 * Scoped to userId to prevent cross-user reads.
 */
export async function getConnectionById(
  id: string,
  userId: string,
): Promise<Connection | null> {
  const [row] = await db
    .select()
    .from(connections)
    .where(and(eq(connections.id, id), eq(connections.userId, userId)))
    .limit(1);

  return row ?? null;
}

/**
 * Update a connection's n8nCredentialId after n8n credential creation.
 */
export async function updateConnectionN8nCredentialId(
  id: string,
  n8nCredentialId: string,
): Promise<void> {
  await db
    .update(connections)
    .set({ n8nCredentialId, updatedAt: new Date() })
    .where(eq(connections.id, id));
}

/**
 * Mark a connection as expired (e.g., when token refresh fails).
 */
export async function markConnectionExpired(id: string): Promise<void> {
  await db
    .update(connections)
    .set({ status: "expired", updatedAt: new Date() })
    .where(eq(connections.id, id));
}

/**
 * Update the token metadata for a connection (e.g., after a token refresh).
 */
export async function updateConnectionMetadata(
  id: string,
  metadata: ConnectionTokenMetadata,
): Promise<void> {
  await db
    .update(connections)
    .set({ metadata, updatedAt: new Date() })
    .where(eq(connections.id, id));
}

/**
 * Get all active connections for a user and provider.
 */
export async function getActiveConnectionsByProvider(
  userId: string,
  provider: string,
): Promise<Connection[]> {
  return db
    .select()
    .from(connections)
    .where(
      and(
        eq(connections.userId, userId),
        eq(connections.provider, provider),
        eq(connections.status, "active"),
      ),
    );
}
