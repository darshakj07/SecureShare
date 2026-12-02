import { ENCRYPTION_VERSION, METADATA_COUNTER } from './constants';
import {
  base64UrlToBytes,
  buildIv,
  buildMetadataAad,
  bytesToBase64Url,
  getWebCrypto,
  toArrayBuffer,
} from './fileFormat';
import { CryptoEngineError, type FileMetadata } from './types';

/**
 * Encrypts sensitive file metadata (original filename, MIME type, size, lastModified)
 * with AES-256-GCM using the reserved METADATA_COUNTER IV and AAD binding.
 */
export async function encryptMetadata(
  metadata: FileMetadata,
  key: CryptoKey,
  noncePrefix: Uint8Array,
  fileId: Uint8Array
): Promise<string> {
  const cryptoApi = getWebCrypto();
  const iv = buildIv(noncePrefix, METADATA_COUNTER);
  const aad = buildMetadataAad(ENCRYPTION_VERSION, fileId);
  const plaintext = new TextEncoder().encode(
    JSON.stringify({
      name: metadata.name,
      type: metadata.type || 'application/octet-stream',
      size: metadata.size,
      lastModified: metadata.lastModified,
    })
  );

  const ciphertext = await cryptoApi.subtle.encrypt(
    {
      name: 'AES-GCM',
      iv: toArrayBuffer(iv),
      additionalData: toArrayBuffer(aad),
      tagLength: 128,
    },
    key,
    toArrayBuffer(plaintext)
  );

  return bytesToBase64Url(new Uint8Array(ciphertext));
}

/**
 * Decrypts and verifies authenticated file metadata.
 */
export async function decryptMetadata(
  encryptedMetadataB64: string,
  key: CryptoKey,
  noncePrefix: Uint8Array,
  fileId: Uint8Array
): Promise<FileMetadata> {
  const cryptoApi = getWebCrypto();
  let ciphertext: Uint8Array;
  try {
    ciphertext = base64UrlToBytes(encryptedMetadataB64);
  } catch {
    throw new CryptoEngineError('CORRUPTED_CIPHERTEXT', 'Encrypted metadata is malformed.');
  }

  const iv = buildIv(noncePrefix, METADATA_COUNTER);
  const aad = buildMetadataAad(ENCRYPTION_VERSION, fileId);

  let plaintextBuf: ArrayBuffer;
  try {
    plaintextBuf = await cryptoApi.subtle.decrypt(
      {
        name: 'AES-GCM',
        iv: toArrayBuffer(iv),
        additionalData: toArrayBuffer(aad),
        tagLength: 128,
      },
      key,
      toArrayBuffer(ciphertext)
    );
  } catch {
    throw new CryptoEngineError(
      'AUTHENTICATION_FAILED',
      'Incorrect secret key or tampered metadata.'
    );
  }

  try {
    const parsed = JSON.parse(new TextDecoder().decode(plaintextBuf)) as Partial<FileMetadata>;
    if (typeof parsed.name !== 'string' || typeof parsed.size !== 'number') {
      throw new Error('Missing required metadata fields');
    }
    return {
      name: parsed.name,
      type: typeof parsed.type === 'string' && parsed.type ? parsed.type : 'application/octet-stream',
      size: parsed.size,
      lastModified: typeof parsed.lastModified === 'number' ? parsed.lastModified : Date.now(),
    };
  } catch {
    throw new CryptoEngineError('CORRUPTED_CIPHERTEXT', 'Decrypted metadata structure is invalid.');
  }
}
