export {
  DEFAULT_CHUNK_SIZE,
  DEFAULT_MAX_FILE_SIZE_BYTES,
  ENCRYPTION_VERSION,
  KEY_PREFIX,
  MAX_CHUNK_COUNT,
  MAX_CHUNK_SIZE,
  MIN_CHUNK_SIZE,
} from './constants';

export {
  CryptoEngineError,
  type CryptoErrorCode,
  type DecryptedFileResult,
  type DecryptFileOptions,
  type EncryptedFileHeader,
  type EncryptedFileResult,
  type EncryptFileOptions,
  type EncryptionProgress,
  type FileMetadata,
  type VerificationResult,
} from './types';

export {
  base64UrlToBytes,
  bytesToBase64Url,
  bytesToHex,
  hexToBytes,
  parseHeader,
  readBlobAsUint8Array,
} from './fileFormat';

export {
  generateEncryptionKey,
  generateFileId,
  generateFileNoncePrefix,
  generateShareToken,
} from './keyGenerator';

export { decodeSecretKey, encodeSecretKey } from './keyEncoding';
export { decryptMetadata, encryptMetadata } from './metadataEncryption';
export { encryptFile } from './encryptFile';
export { decryptFile, verifyEncryptedFile } from './decryptFile';
