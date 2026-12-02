import {
  DEFAULT_CHUNK_SIZE,
  ENCRYPTION_VERSION,
  MAX_CHUNK_COUNT,
  MAX_CHUNK_SIZE,
  METADATA_COUNTER,
  MIN_CHUNK_SIZE,
} from './constants';
import {
  buildChunkAad,
  buildIv,
  bytesToBase64Url,
  bytesToHex,
  checkAborted,
  getInputSize,
  getWebCrypto,
  readSlice,
  serializeHeader,
  toArrayBuffer,
  writeUint32BE,
} from './fileFormat';
import { generateFileId, generateFileNoncePrefix } from './keyGenerator';
import { encryptMetadata } from './metadataEncryption';
import {
  CryptoEngineError,
  type EncryptedFileHeader,
  type EncryptedFileResult,
  type EncryptFileOptions,
  type FileMetadata,
} from './types';

/**
 * Encrypts a File, Blob, or Uint8Array chunk-by-chunk with AES-256-GCM.
 * Slices File/Blob inputs incrementally instead of reading huge files into memory at once.
 */
export async function encryptFile(
  input: File | Blob | Uint8Array,
  key: CryptoKey,
  options: EncryptFileOptions = {}
): Promise<EncryptedFileResult> {
  const cryptoApi = getWebCrypto();
  const chunkSize = options.chunkSize ?? DEFAULT_CHUNK_SIZE;

  if (
    !Number.isInteger(chunkSize) ||
    chunkSize < MIN_CHUNK_SIZE ||
    chunkSize > MAX_CHUNK_SIZE
  ) {
    throw new CryptoEngineError(
      'INVALID_CHUNK_CONFIG',
      `Chunk size must be between ${MIN_CHUNK_SIZE} and ${MAX_CHUNK_SIZE} bytes.`
    );
  }

  const totalBytes = getInputSize(input);
  const chunkCount = Math.max(1, Math.ceil(totalBytes / chunkSize));

  if (chunkCount > MAX_CHUNK_COUNT || chunkCount >= METADATA_COUNTER) {
    throw new CryptoEngineError(
      'CHUNK_LIMIT_EXCEEDED',
      `File exceeds safe chunk count limit (${MAX_CHUNK_COUNT} chunks).`
    );
  }

  const fileId = options.fileId ?? generateFileId();
  const noncePrefix = options.noncePrefix ?? generateFileNoncePrefix();

  const header: EncryptedFileHeader = {
    version: ENCRYPTION_VERSION,
    flags: 0,
    fileId,
    noncePrefix,
    chunkSize,
    chunkCount,
  };

  const fileObj = typeof File !== 'undefined' && input instanceof File ? input : null;
  const metadata: FileMetadata = {
    name: options.metadata?.name ?? fileObj?.name ?? 'document.bin',
    type: options.metadata?.type ?? fileObj?.type ?? 'application/octet-stream',
    size: options.metadata?.size ?? totalBytes,
    lastModified: options.metadata?.lastModified ?? fileObj?.lastModified ?? Date.now(),
  };

  checkAborted(options.signal);
  const encryptedMetadata = await encryptMetadata(metadata, key, noncePrefix, fileId);

  const blobParts: BlobPart[] = [toArrayBuffer(serializeHeader(header))];
  let processedBytes = 0;

  for (let chunkIndex = 0; chunkIndex < chunkCount; chunkIndex++) {
    checkAborted(options.signal);

    const start = chunkIndex * chunkSize;
    const end = Math.min(start + chunkSize, totalBytes);
    const plainChunk = totalBytes === 0 ? new Uint8Array(0) : await readSlice(input, start, end);

    const iv = buildIv(noncePrefix, chunkIndex);
    const aad = buildChunkAad(ENCRYPTION_VERSION, fileId, chunkIndex, chunkCount);

    const cipherBuf = await cryptoApi.subtle.encrypt(
      {
        name: 'AES-GCM',
        iv: toArrayBuffer(iv),
        additionalData: toArrayBuffer(aad),
        tagLength: 128,
      },
      key,
      toArrayBuffer(plainChunk)
    );

    const lengthPrefix = new Uint8Array(4);
    writeUint32BE(lengthPrefix, 0, cipherBuf.byteLength);

    blobParts.push(toArrayBuffer(lengthPrefix));
    blobParts.push(cipherBuf);

    processedBytes += plainChunk.byteLength;
    options.onProgress?.({
      percent: Math.round(((chunkIndex + 1) / chunkCount) * 100),
      processedChunks: chunkIndex + 1,
      totalChunks: chunkCount,
      processedBytes,
      totalBytes,
    });
  }

  const encryptedBlob = new Blob(blobParts, { type: 'application/octet-stream' });

  return {
    encryptedBlob,
    header,
    encryptedMetadata,
    encryptionVersion: ENCRYPTION_VERSION,
    fileIdHex: bytesToHex(fileId),
    noncePrefixB64: bytesToBase64Url(noncePrefix),
    chunkSize,
    chunkCount,
    encryptedFileSize: encryptedBlob.size,
  };
}
