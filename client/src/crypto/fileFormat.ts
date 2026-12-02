import {
  CHUNK_AAD_PREFIX,
  ENCRYPTION_MAGIC,
  ENCRYPTION_VERSION,
  FILE_ID_BYTES,
  HEADER_SIZE_BYTES,
  IV_BYTES,
  MAX_CHUNK_COUNT,
  MAX_CHUNK_SIZE,
  META_AAD_PREFIX,
  MIN_CHUNK_SIZE,
  NONCE_PREFIX_BYTES,
} from './constants';
import { CryptoEngineError, type EncryptedFileHeader } from './types';

export function getWebCrypto(): Crypto {
  const c = globalThis.crypto;
  if (!c || !c.subtle || typeof c.getRandomValues !== 'function') {
    throw new CryptoEngineError(
      'WEB_CRYPTO_UNAVAILABLE',
      'Web Crypto API is unavailable. SecureShare requires HTTPS or localhost.'
    );
  }
  return c;
}

export function toArrayBuffer(bytes: Uint8Array): ArrayBuffer {
  const copy = new Uint8Array(bytes.byteLength);
  copy.set(bytes);
  return copy.buffer;
}

export function checkAborted(signal?: AbortSignal): void {
  if (signal?.aborted) {
    throw new CryptoEngineError('ABORTED', 'Cryptographic operation was cancelled.');
  }
}

export function writeUint32BE(buffer: Uint8Array, offset: number, value: number): void {
  const view = new DataView(buffer.buffer, buffer.byteOffset, buffer.byteLength);
  view.setUint32(offset, value >>> 0, false);
}

export function readUint32BE(buffer: Uint8Array, offset: number): number {
  const view = new DataView(buffer.buffer, buffer.byteOffset, buffer.byteLength);
  return view.getUint32(offset, false);
}

export function bytesToBase64Url(bytes: Uint8Array): string {
  let binary = '';
  const step = 0x8000;
  for (let i = 0; i < bytes.length; i += step) {
    const slice = bytes.subarray(i, i + step);
    binary += String.fromCharCode(...slice);
  }
  return btoa(binary).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}

export function base64UrlToBytes(input: string): Uint8Array {
  const cleaned = input.trim();
  if (!/^[A-Za-z0-9\-_]+$/.test(cleaned)) {
    throw new Error('Invalid Base64URL encoding');
  }
  const base64 = cleaned.replace(/-/g, '+').replace(/_/g, '/');
  const padded = base64 + '='.repeat((4 - (base64.length % 4)) % 4);
  const binary = atob(padded);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) {
    bytes[i] = binary.charCodeAt(i);
  }
  return bytes;
}

export function bytesToHex(bytes: Uint8Array): string {
  return Array.from(bytes, (b) => b.toString(16).padStart(2, '0')).join('');
}

export function hexToBytes(hex: string): Uint8Array {
  const normalized = hex.trim().toLowerCase();
  if (normalized.length % 2 !== 0 || !/^[0-9a-f]+$/.test(normalized)) {
    throw new Error('Invalid hexadecimal string');
  }
  const out = new Uint8Array(normalized.length / 2);
  for (let i = 0; i < out.length; i++) {
    out[i] = parseInt(normalized.slice(i * 2, i * 2 + 2), 16);
  }
  return out;
}

export function constantTimeEqual(a: Uint8Array, b: Uint8Array): boolean {
  if (a.length !== b.length) return false;
  let diff = 0;
  for (let i = 0; i < a.length; i++) {
    diff |= (a[i] ?? 0) ^ (b[i] ?? 0);
  }
  return diff === 0;
}

/**
 * Constructs a unique 96-bit IV: 8-byte random file nonce prefix || 32-bit big-endian counter.
 */
export function buildIv(noncePrefix: Uint8Array, counter: number): Uint8Array {
  if (noncePrefix.byteLength !== NONCE_PREFIX_BYTES) {
    throw new CryptoEngineError('INVALID_HEADER', 'Nonce prefix must be exactly 8 bytes.');
  }
  const iv = new Uint8Array(IV_BYTES);
  iv.set(noncePrefix, 0);
  writeUint32BE(iv, NONCE_PREFIX_BYTES, counter);
  return iv;
}

/**
 * Binds version, fileId, chunkIndex, and total chunkCount into AES-GCM AAD.
 */
export function buildChunkAad(
  version: number,
  fileId: Uint8Array,
  chunkIndex: number,
  chunkCount: number
): Uint8Array {
  const aad = new Uint8Array(CHUNK_AAD_PREFIX.length + 1 + FILE_ID_BYTES + 8);
  let offset = 0;
  aad.set(CHUNK_AAD_PREFIX, offset);
  offset += CHUNK_AAD_PREFIX.length;
  aad[offset++] = version & 0xff;
  aad.set(fileId, offset);
  offset += FILE_ID_BYTES;
  writeUint32BE(aad, offset, chunkIndex);
  offset += 4;
  writeUint32BE(aad, offset, chunkCount);
  return aad;
}

/**
 * Binds version and fileId into AES-GCM AAD for encrypted metadata envelopes.
 */
export function buildMetadataAad(version: number, fileId: Uint8Array): Uint8Array {
  const aad = new Uint8Array(META_AAD_PREFIX.length + 1 + FILE_ID_BYTES);
  let offset = 0;
  aad.set(META_AAD_PREFIX, offset);
  offset += META_AAD_PREFIX.length;
  aad[offset++] = version & 0xff;
  aad.set(fileId, offset);
  return aad;
}

export function serializeHeader(header: EncryptedFileHeader): Uint8Array {
  const buf = new Uint8Array(HEADER_SIZE_BYTES);
  let offset = 0;
  buf.set(ENCRYPTION_MAGIC, offset);
  offset += ENCRYPTION_MAGIC.length;
  buf[offset++] = header.version & 0xff;
  buf[offset++] = header.flags & 0xff;
  buf.set(header.fileId, offset);
  offset += FILE_ID_BYTES;
  buf.set(header.noncePrefix, offset);
  offset += NONCE_PREFIX_BYTES;
  writeUint32BE(buf, offset, header.chunkSize);
  offset += 4;
  writeUint32BE(buf, offset, header.chunkCount);
  return buf;
}

export function parseHeader(headerBytes: Uint8Array): EncryptedFileHeader {
  if (headerBytes.byteLength < HEADER_SIZE_BYTES) {
    throw new CryptoEngineError('INVALID_HEADER', 'Encrypted container header is truncated.');
  }

  for (let i = 0; i < ENCRYPTION_MAGIC.length; i++) {
    if (headerBytes[i] !== ENCRYPTION_MAGIC[i]) {
      throw new CryptoEngineError('INVALID_HEADER', 'Invalid SecureShare container signature.');
    }
  }

  let offset = ENCRYPTION_MAGIC.length;
  const version = headerBytes[offset++] ?? 0;
  if (version !== ENCRYPTION_VERSION) {
    throw new CryptoEngineError(
      'UNSUPPORTED_VERSION',
      `Unsupported encryption format version: ${version}.`
    );
  }

  const flags = headerBytes[offset++] ?? 0;
  const fileId = headerBytes.slice(offset, offset + FILE_ID_BYTES);
  offset += FILE_ID_BYTES;
  const noncePrefix = headerBytes.slice(offset, offset + NONCE_PREFIX_BYTES);
  offset += NONCE_PREFIX_BYTES;
  const chunkSize = readUint32BE(headerBytes, offset);
  offset += 4;
  const chunkCount = readUint32BE(headerBytes, offset);

  if (chunkSize < MIN_CHUNK_SIZE || chunkSize > MAX_CHUNK_SIZE) {
    throw new CryptoEngineError('INVALID_CHUNK_CONFIG', 'Header chunk size is out of safe bounds.');
  }
  if (chunkCount < 1 || chunkCount > MAX_CHUNK_COUNT) {
    throw new CryptoEngineError('CHUNK_LIMIT_EXCEEDED', 'Header chunk count is out of safe bounds.');
  }

  return { version, flags, fileId, noncePrefix, chunkSize, chunkCount };
}

export async function readBlobAsUint8Array(blob: Blob): Promise<Uint8Array> {
  if (typeof blob.arrayBuffer === 'function') {
    return new Uint8Array(await blob.arrayBuffer());
  }
  return new Promise<Uint8Array>((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => {
      if (reader.result instanceof ArrayBuffer) {
        resolve(new Uint8Array(reader.result));
      } else {
        reject(new Error('Failed to read blob bytes'));
      }
    };
    reader.onerror = () => reject(reader.error ?? new Error('FileReader error'));
    reader.readAsArrayBuffer(blob);
  });
}

export async function readSlice(
  input: Blob | Uint8Array,
  start: number,
  end: number
): Promise<Uint8Array> {
  if (ArrayBuffer.isView(input)) {
    const view = new Uint8Array(input.buffer, input.byteOffset, input.byteLength);
    return view.subarray(start, end);
  }
  return readBlobAsUint8Array(input.slice(start, end));
}

export function getInputSize(input: Blob | Uint8Array): number {
  if (ArrayBuffer.isView(input)) {
    return input.byteLength;
  }
  return input.size;
}
