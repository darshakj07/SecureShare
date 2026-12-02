import {
  AES_KEY_BYTES,
  KEY_CHECKSUM_BYTES,
  KEY_FORMAT_VERSION,
  KEY_PREFIX,
} from './constants';
import {
  base64UrlToBytes,
  bytesToBase64Url,
  constantTimeEqual,
  getWebCrypto,
  toArrayBuffer,
} from './fileFormat';
import { CryptoEngineError } from './types';

/**
 * Encodes a 256-bit AES-GCM CryptoKey into a versioned, checksummed, human-shareable string:
 * SSK1.<base64url(version(1) || rawKey(32) || sha256(version||rawKey)[0..4])>
 */
export async function encodeSecretKey(key: CryptoKey): Promise<string> {
  const cryptoApi = getWebCrypto();
  const rawBuffer = await cryptoApi.subtle.exportKey('raw', key);
  const rawKey = new Uint8Array(rawBuffer);

  if (rawKey.byteLength !== AES_KEY_BYTES) {
    rawKey.fill(0);
    throw new CryptoEngineError('INVALID_KEY_FORMAT', 'Expected a 256-bit (32-byte) AES key.');
  }

  const versionedPayload = new Uint8Array(1 + AES_KEY_BYTES);
  versionedPayload[0] = KEY_FORMAT_VERSION;
  versionedPayload.set(rawKey, 1);

  const digest = new Uint8Array(
    await cryptoApi.subtle.digest('SHA-256', toArrayBuffer(versionedPayload))
  );
  const checksum = digest.subarray(0, KEY_CHECKSUM_BYTES);

  const encoded = new Uint8Array(versionedPayload.length + KEY_CHECKSUM_BYTES);
  encoded.set(versionedPayload, 0);
  encoded.set(checksum, versionedPayload.length);

  rawKey.fill(0);
  versionedPayload.fill(0);

  return `${KEY_PREFIX}${bytesToBase64Url(encoded)}`;
}

/**
 * Validates prefix, length, version, and 4-byte SHA-256 checksum before importing AES-256-GCM key.
 */
export async function decodeSecretKey(
  encodedKey: string,
  extractable = false
): Promise<CryptoKey> {
  const cryptoApi = getWebCrypto();
  const trimmed = encodedKey.trim();

  if (!trimmed.startsWith(KEY_PREFIX)) {
    throw new CryptoEngineError(
      'INVALID_KEY_FORMAT',
      'Secret key format is invalid. Keys must begin with SSK1.'
    );
  }

  const body = trimmed.slice(KEY_PREFIX.length);
  let decoded: Uint8Array;
  try {
    decoded = base64UrlToBytes(body);
  } catch {
    throw new CryptoEngineError('INVALID_KEY_FORMAT', 'Secret key contains invalid characters.');
  }

  // Enforce canonical Base64URL (rejects non-zero trailing padding bits)
  if (bytesToBase64Url(decoded) !== body) {
    decoded.fill(0);
    throw new CryptoEngineError(
      'INVALID_KEY_CHECKSUM',
      'Secret key failed integrity check. Please check for typos.'
    );
  }

  const expectedLength = 1 + AES_KEY_BYTES + KEY_CHECKSUM_BYTES;
  if (decoded.byteLength !== expectedLength) {
    decoded.fill(0);
    throw new CryptoEngineError('INVALID_KEY_FORMAT', 'Secret key length is invalid.');
  }

  const version = decoded[0];
  if (version !== KEY_FORMAT_VERSION) {
    decoded.fill(0);
    throw new CryptoEngineError('UNSUPPORTED_VERSION', `Unsupported key version: ${version}.`);
  }

  const versionedPayload = decoded.subarray(0, 1 + AES_KEY_BYTES);
  const providedChecksum = decoded.subarray(1 + AES_KEY_BYTES);
  const expectedChecksum = new Uint8Array(
    await cryptoApi.subtle.digest('SHA-256', toArrayBuffer(versionedPayload))
  ).subarray(0, KEY_CHECKSUM_BYTES);

  if (!constantTimeEqual(providedChecksum, expectedChecksum)) {
    decoded.fill(0);
    throw new CryptoEngineError(
      'INVALID_KEY_CHECKSUM',
      'Secret key failed integrity check. Please check for typos.'
    );
  }

  const rawKey = decoded.slice(1, 1 + AES_KEY_BYTES);
  try {
    return await cryptoApi.subtle.importKey(
      'raw',
      toArrayBuffer(rawKey),
      { name: 'AES-GCM', length: 256 },
      extractable,
      extractable ? ['encrypt', 'decrypt'] : ['decrypt']
    );
  } finally {
    rawKey.fill(0);
    decoded.fill(0);
  }
}
