import { FILE_ID_BYTES, NONCE_PREFIX_BYTES, SHARE_TOKEN_BYTES } from './constants';
import { bytesToBase64Url, getWebCrypto } from './fileFormat';

/**
 * Generates a cryptographically random 256-bit AES-GCM key unique to one file.
 */
export async function generateEncryptionKey(): Promise<CryptoKey> {
  const cryptoApi = getWebCrypto();
  return cryptoApi.subtle.generateKey(
    { name: 'AES-GCM', length: 256 },
    true,
    ['encrypt', 'decrypt']
  );
}

/**
 * Generates a fresh 8-byte cryptographically random nonce prefix for a single file.
 */
export function generateFileNoncePrefix(): Uint8Array {
  const cryptoApi = getWebCrypto();
  const prefix = new Uint8Array(NONCE_PREFIX_BYTES);
  cryptoApi.getRandomValues(prefix);
  return prefix;
}

/**
 * Generates a fresh 16-byte random file identifier bound into chunk and metadata AAD.
 */
export function generateFileId(): Uint8Array {
  const cryptoApi = getWebCrypto();
  const id = new Uint8Array(FILE_ID_BYTES);
  cryptoApi.getRandomValues(id);
  return id;
}

/**
 * Generates a cryptographically random 256-bit URL-safe sharing token using Web Crypto API.
 */
export function generateShareToken(): string {
  const cryptoApi = getWebCrypto();
  const bytes = new Uint8Array(SHARE_TOKEN_BYTES);
  cryptoApi.getRandomValues(bytes);
  return bytesToBase64Url(bytes);
}
