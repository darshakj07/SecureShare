import { z } from 'zod';
import { env } from '../config/env.js';

const BASE64URL_REGEX = /^[A-Za-z0-9\-_]+$/;
const HEX_32_REGEX = /^[0-9a-f]{32}$/i;

export const tokenParamSchema = z.object({
  token: z
    .string()
    .min(32, 'Invalid share token.')
    .max(128, 'Invalid share token.')
    .regex(BASE64URL_REGEX, 'Invalid share token format.'),
});

/**
 * Strict schema for POST /api/shares/init.
 * .strict() rejects unexpected fields such as secretKey or encryptionKey so
 * key material can never be accidentally accepted by the backend.
 */
export const initShareBodySchema = z
  .object({
    token: z
      .string()
      .min(32, 'Sharing token must be at least 256 bits.')
      .max(128)
      .regex(BASE64URL_REGEX, 'Invalid sharing token encoding.'),
    fileId: z.string().regex(HEX_32_REGEX, 'fileId must be a 16-byte hex string.'),
    encryptedMetadata: z
      .string()
      .min(24)
      .max(16_384)
      .regex(BASE64URL_REGEX, 'encryptedMetadata must be Base64URL encoded.'),
    encryptionVersion: z.literal(1),
    noncePrefix: z
      .string()
      .min(10)
      .max(16)
      .regex(BASE64URL_REGEX, 'noncePrefix must be Base64URL encoded 8-byte value.'),
    chunkSize: z
      .number()
      .int()
      .min(16 * 1024)
      .max(16 * 1024 * 1024),
    chunkCount: z.number().int().min(1).max(1_000_000),
    encryptedFileSize: z
      .number()
      .int()
      .min(59)
      .max(env.MAX_ENCRYPTED_FILE_SIZE_BYTES, 'Encrypted file exceeds maximum allowed size.'),
    expiresInSeconds: z
      .number()
      .int()
      .min(300, 'Minimum expiration is 5 minutes.')
      .max(2_592_000, 'Maximum expiration is 30 days.'),
    maxDownloads: z.number().int().min(1).max(1000).nullable(),
  })
  .strict();

export type InitShareBody = z.infer<typeof initShareBodySchema>;
