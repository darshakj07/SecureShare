import crypto from 'node:crypto';

/**
 * Computes SHA-256 hex digest of a sharing or revocation token.
 */
export function sha256Hex(value: string): string {
  return crypto.createHash('sha256').update(value, 'utf8').digest('hex');
}

/**
 * Generates a cryptographically random 256-bit URL-safe token using CSPRNG.
 */
export function generateSecureToken(): string {
  return crypto.randomBytes(32).toString('base64url');
}

/**
 * Generates a random UUID v4 for opaque private storage object paths.
 */
export function generateStoragePath(): string {
  return `shares/${crypto.randomUUID()}.ssenc`;
}

/**
 * Constant-time comparison for two SHA-256 hex digests.
 */
export function timingSafeHexEqual(hashA: string, hashB: string): boolean {
  if (hashA.length !== hashB.length) return false;
  const bufA = Buffer.from(hashA, 'hex');
  const bufB = Buffer.from(hashB, 'hex');
  if (bufA.length !== bufB.length) return false;
  return crypto.timingSafeEqual(bufA, bufB);
}
