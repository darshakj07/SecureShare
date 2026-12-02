export type CryptoErrorCode =
  | 'WEB_CRYPTO_UNAVAILABLE'
  | 'INVALID_KEY_FORMAT'
  | 'INVALID_KEY_CHECKSUM'
  | 'INVALID_HEADER'
  | 'UNSUPPORTED_VERSION'
  | 'INVALID_CHUNK_CONFIG'
  | 'CHUNK_LIMIT_EXCEEDED'
  | 'CORRUPTED_CIPHERTEXT'
  | 'AUTHENTICATION_FAILED'
  | 'METADATA_MISMATCH'
  | 'ABORTED';

export class CryptoEngineError extends Error {
  public readonly code: CryptoErrorCode;

  constructor(code: CryptoErrorCode, message: string) {
    super(message);
    this.name = 'CryptoEngineError';
    this.code = code;
  }
}

export interface FileMetadata {
  name: string;
  type: string;
  size: number;
  lastModified: number;
}

export interface EncryptedFileHeader {
  version: number;
  flags: number;
  fileId: Uint8Array;
  noncePrefix: Uint8Array;
  chunkSize: number;
  chunkCount: number;
}

export interface EncryptionProgress {
  percent: number;
  processedChunks: number;
  totalChunks: number;
  processedBytes: number;
  totalBytes: number;
}

export interface EncryptFileOptions {
  chunkSize?: number;
  fileId?: Uint8Array;
  noncePrefix?: Uint8Array;
  metadata?: Partial<FileMetadata>;
  signal?: AbortSignal;
  onProgress?: (progress: EncryptionProgress) => void;
}

export interface EncryptedFileResult {
  encryptedBlob: Blob;
  header: EncryptedFileHeader;
  encryptedMetadata: string;
  encryptionVersion: number;
  fileIdHex: string;
  noncePrefixB64: string;
  chunkSize: number;
  chunkCount: number;
  encryptedFileSize: number;
}

export interface DecryptFileOptions {
  expectedFileIdHex?: string;
  expectedNoncePrefixB64?: string;
  mimeType?: string;
  signal?: AbortSignal;
  onProgress?: (progress: EncryptionProgress) => void;
}

export interface DecryptedFileResult {
  decryptedBlob: Blob;
  header: EncryptedFileHeader;
}

export interface VerificationResult {
  valid: boolean;
  header?: EncryptedFileHeader;
  errorCode?: CryptoErrorCode;
  message?: string;
}
