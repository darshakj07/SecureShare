import { GCM_TAG_BYTES, HEADER_SIZE_BYTES } from './constants';
import {
  base64UrlToBytes,
  buildChunkAad,
  buildIv,
  checkAborted,
  constantTimeEqual,
  getInputSize,
  getWebCrypto,
  hexToBytes,
  parseHeader,
  readSlice,
  readUint32BE,
  toArrayBuffer,
} from './fileFormat';
import {
  CryptoEngineError,
  type DecryptedFileResult,
  type DecryptFileOptions,
  type EncryptedFileHeader,
  type VerificationResult,
} from './types';

async function processEncryptedContainer(
  input: Blob | Uint8Array,
  key: CryptoKey,
  options: DecryptFileOptions,
  collectPlaintext: boolean
): Promise<{ header: EncryptedFileHeader; parts: BlobPart[] }> {
  const cryptoApi = getWebCrypto();
  const totalEncryptedSize = getInputSize(input);

  if (totalEncryptedSize < HEADER_SIZE_BYTES + 4 + GCM_TAG_BYTES) {
    throw new CryptoEngineError('INVALID_HEADER', 'Encrypted file is too small or truncated.');
  }

  checkAborted(options.signal);
  const headerBytes = await readSlice(input, 0, HEADER_SIZE_BYTES);
  const header = parseHeader(headerBytes);

  if (options.expectedFileIdHex) {
    const expectedId = hexToBytes(options.expectedFileIdHex);
    if (!constantTimeEqual(header.fileId, expectedId)) {
      throw new CryptoEngineError(
        'METADATA_MISMATCH',
        'Encrypted file identifier does not match share metadata.'
      );
    }
  }

  if (options.expectedNoncePrefixB64) {
    const expectedPrefix = base64UrlToBytes(options.expectedNoncePrefixB64);
    if (!constantTimeEqual(header.noncePrefix, expectedPrefix)) {
      throw new CryptoEngineError(
        'METADATA_MISMATCH',
        'Encrypted file nonce prefix does not match share metadata.'
      );
    }
  }

  const parts: BlobPart[] = [];
  let cursor = HEADER_SIZE_BYTES;
  const maxCipherChunkLen = header.chunkSize + GCM_TAG_BYTES;

  for (let chunkIndex = 0; chunkIndex < header.chunkCount; chunkIndex++) {
    checkAborted(options.signal);

    if (cursor + 4 > totalEncryptedSize) {
      throw new CryptoEngineError('CORRUPTED_CIPHERTEXT', 'Unexpected end of encrypted stream.');
    }

    const lenBytes = await readSlice(input, cursor, cursor + 4);
    cursor += 4;
    const cipherLen = readUint32BE(lenBytes, 0);

    if (cipherLen < GCM_TAG_BYTES || cipherLen > maxCipherChunkLen) {
      throw new CryptoEngineError('CORRUPTED_CIPHERTEXT', 'Encrypted chunk length is out of bounds.');
    }

    if (cursor + cipherLen > totalEncryptedSize) {
      throw new CryptoEngineError(
        'CORRUPTED_CIPHERTEXT',
        'Encrypted chunk extends past end of file.'
      );
    }

    const cipherChunk = await readSlice(input, cursor, cursor + cipherLen);
    cursor += cipherLen;

    const iv = buildIv(header.noncePrefix, chunkIndex);
    const aad = buildChunkAad(header.version, header.fileId, chunkIndex, header.chunkCount);

    let plainBuf: ArrayBuffer;
    try {
      plainBuf = await cryptoApi.subtle.decrypt(
        {
          name: 'AES-GCM',
          iv: toArrayBuffer(iv),
          additionalData: toArrayBuffer(aad),
          tagLength: 128,
        },
        key,
        toArrayBuffer(cipherChunk)
      );
    } catch {
      throw new CryptoEngineError(
        'AUTHENTICATION_FAILED',
        'Decryption failed. The secret key is incorrect or the file was modified.'
      );
    }

    if (collectPlaintext) {
      parts.push(plainBuf);
    }

    options.onProgress?.({
      percent: Math.round(((chunkIndex + 1) / header.chunkCount) * 100),
      processedChunks: chunkIndex + 1,
      totalChunks: header.chunkCount,
      processedBytes: cursor,
      totalBytes: totalEncryptedSize,
    });
  }

  if (cursor !== totalEncryptedSize) {
    throw new CryptoEngineError(
      'CORRUPTED_CIPHERTEXT',
      'Unexpected trailing bytes detected after final authenticated chunk.'
    );
  }

  return { header, parts };
}

/**
 * Decrypts and verifies all chunks of an encrypted SecureShare container.
 */
export async function decryptFile(
  input: Blob | Uint8Array,
  key: CryptoKey,
  options: DecryptFileOptions = {}
): Promise<DecryptedFileResult> {
  const { header, parts } = await processEncryptedContainer(input, key, options, true);
  const decryptedBlob = new Blob(parts, {
    type: options.mimeType || 'application/octet-stream',
  });
  return { decryptedBlob, header };
}

/**
 * Verifies container structure and every chunk's AES-256-GCM authentication tag without keeping plaintext.
 */
export async function verifyEncryptedFile(
  input: Blob | Uint8Array,
  key: CryptoKey,
  options: DecryptFileOptions = {}
): Promise<VerificationResult> {
  try {
    const { header } = await processEncryptedContainer(input, key, options, false);
    return { valid: true, header };
  } catch (err) {
    if (err instanceof CryptoEngineError) {
      return { valid: false, errorCode: err.code, message: err.message };
    }
    return {
      valid: false,
      errorCode: 'AUTHENTICATION_FAILED',
      message: 'Encrypted file verification failed.',
    };
  }
}
