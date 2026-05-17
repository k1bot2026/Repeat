/**
 * AES-256-GCM encryption helpers for encrypting OAuth tokens at rest.
 *
 * Design decisions:
 * - AES-256-GCM: authenticated encryption — detects tampering without a separate HMAC.
 * - Key: 32 bytes derived from ENCRYPTION_KEY env var (base64-encoded).
 *   Generate with: openssl rand -base64 32
 * - IV: 12 bytes, cryptographically random per encryption call (GCM standard).
 * - authTag: 16 bytes (128-bit, GCM default), included in the blob so decrypt
 *   can verify integrity.
 * - All output fields hex-encoded for safe JSON/DB storage.
 *
 * SECURITY: Never log EncryptedBlob values or plaintext tokens.
 */

import { createCipheriv, createDecipheriv, randomBytes } from "crypto";
import { env } from "@/lib/env";

/** All fields are hex-encoded strings. */
export type EncryptedBlob = {
  iv: string;
  authTag: string;
  ciphertext: string;
};

const ALGORITHM = "aes-256-gcm" as const;
const IV_BYTES = 12; // 96-bit IV — recommended for GCM
const AUTH_TAG_BYTES = 16; // 128-bit auth tag — GCM maximum

/** Lazily derive the encryption key from env. Throws at first use if misconfigured. */
function getKey(): Buffer {
  const raw = env.ENCRYPTION_KEY;
  const keyBuf = Buffer.from(raw, "base64");
  if (keyBuf.length !== 32) {
    throw new Error(
      `ENCRYPTION_KEY must decode to exactly 32 bytes (got ${keyBuf.length}). ` +
        "Generate with: openssl rand -base64 32",
    );
  }
  return keyBuf;
}

/**
 * Encrypt a plaintext string with AES-256-GCM.
 * Returns an EncryptedBlob — all fields hex-encoded for JSON/DB storage.
 * Each call generates a fresh random IV.
 */
export function encrypt(plaintext: string): EncryptedBlob {
  const key = getKey();
  const iv = randomBytes(IV_BYTES);

  const cipher = createCipheriv(ALGORITHM, key, iv);
  const encrypted = Buffer.concat([
    cipher.update(plaintext, "utf8"),
    cipher.final(),
  ]);

  const authTag = cipher.getAuthTag();
  if (authTag.length !== AUTH_TAG_BYTES) {
    throw new Error(
      `Unexpected authTag length: ${authTag.length} (expected ${AUTH_TAG_BYTES})`,
    );
  }

  return {
    iv: iv.toString("hex"),
    authTag: authTag.toString("hex"),
    ciphertext: encrypted.toString("hex"),
  };
}

/**
 * Decrypt an EncryptedBlob produced by `encrypt`.
 * Throws if the ciphertext, IV, or authTag has been tampered with,
 * or if the wrong key is used.
 */
export function decrypt(blob: EncryptedBlob): string {
  const key = getKey();
  const iv = Buffer.from(blob.iv, "hex");
  const authTag = Buffer.from(blob.authTag, "hex");
  const ciphertext = Buffer.from(blob.ciphertext, "hex");

  const decipher = createDecipheriv(ALGORITHM, key, iv);
  decipher.setAuthTag(authTag);

  // GCM auth tag verification happens during final() — throws on tamper.
  const decrypted = Buffer.concat([
    decipher.update(ciphertext),
    decipher.final(),
  ]);

  return decrypted.toString("utf8");
}
