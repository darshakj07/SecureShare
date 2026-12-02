import {
  DEFAULT_MAX_FILE_SIZE_BYTES,
  base64UrlToBytes,
  decodeSecretKey,
  decryptFile,
  decryptMetadata,
  encodeSecretKey,
  encryptFile,
  generateEncryptionKey,
  generateShareToken,
  hexToBytes,
  type FileMetadata,
} from '@/crypto';
import {
  authorizeShareDownload,
  completeShare,
  downloadEncryptedBlob,
  initShare,
  uploadEncryptedBlob,
  type PublicShareMetadata,
} from './api';

export type UploadStage =
  | 'waiting'
  | 'preparing'
  | 'encrypting'
  | 'uploading'
  | 'finalizing'
  | 'completed'
  | 'failed';

export interface ShareCreationResult {
  shareUrl: string;
  token: string;
  revocationToken: string;
  secretKey: string;
  fileName: string;
  fileType: string;
  originalSize: number;
  encryptedSize: number;
  chunkCount: number;
  expiresAt: string;
  maxDownloads: number | null;
}

export interface FileValidationResult {
  valid: boolean;
  error?: string;
}

export function validateSelectedFile(
  file: File | null,
  maxBytes = DEFAULT_MAX_FILE_SIZE_BYTES
): FileValidationResult {
  if (!file) {
    return { valid: false, error: 'Please select a file to encrypt and share.' };
  }
  if (file.size > maxBytes) {
    const maxMb = Math.round(maxBytes / (1024 * 1024));
    return {
      valid: false,
      error: `File exceeds the current maximum size of ${maxMb} MB for Supabase Free plan uploads.`,
    };
  }
  if (!file.name || file.name.trim().length === 0) {
    return { valid: false, error: 'Selected file does not have a valid filename.' };
  }
  return { valid: true };
}

export function buildShareUrl(token: string): string {
  const configuredOrigin = import.meta.env.VITE_APP_URL?.replace(/\/$/, '');
  const origin =
    configuredOrigin || (typeof window !== 'undefined' ? window.location.origin : '');
  return `${origin}/share/${encodeURIComponent(token)}`;
}

export interface ExecuteUploadParams {
  file: File;
  expiresInSeconds: number;
  maxDownloads: number | null;
  signal?: AbortSignal;
  onStageChange: (stage: UploadStage) => void;
  onEncryptProgress: (percent: number) => void;
  onUploadProgress: (percent: number) => void;
}

/**
 * Full zero-knowledge sender workflow:
 * 1. Validate file locally
 * 2. Generate 256-bit AES-GCM key and 256-bit sharing token via Web Crypto API
 * 3. Encrypt file chunks + metadata locally
 * 4. Initialize share record (backend hashes token with SHA-256 and returns signed upload URL)
 * 5. Upload encrypted ciphertext directly to private Supabase Storage
 * 6. Finalize share record and return URL + one-time secret key
 */
export async function executeEncryptedUpload(
  params: ExecuteUploadParams
): Promise<ShareCreationResult> {
  const {
    file,
    expiresInSeconds,
    maxDownloads,
    signal,
    onStageChange,
    onEncryptProgress,
    onUploadProgress,
  } = params;

  onStageChange('preparing');
  const validation = validateSelectedFile(file);
  if (!validation.valid) {
    throw new Error(validation.error);
  }

  const cryptoKey = await generateEncryptionKey();
  const secretKey = await encodeSecretKey(cryptoKey);
  const shareToken = generateShareToken();

  onStageChange('encrypting');
  const encrypted = await encryptFile(file, cryptoKey, {
    signal,
    onProgress: (p) => onEncryptProgress(p.percent),
  });

  onStageChange('uploading');
  const initRes = await initShare(
    {
      token: shareToken,
      fileId: encrypted.fileIdHex,
      encryptedMetadata: encrypted.encryptedMetadata,
      encryptionVersion: encrypted.encryptionVersion,
      noncePrefix: encrypted.noncePrefixB64,
      chunkSize: encrypted.chunkSize,
      chunkCount: encrypted.chunkCount,
      encryptedFileSize: encrypted.encryptedFileSize,
      expiresInSeconds,
      maxDownloads,
    },
    signal
  );

  await uploadEncryptedBlob(
    initRes.uploadUrl,
    encrypted.encryptedBlob,
    initRes.uploadHeaders,
    onUploadProgress,
    signal
  );

  onStageChange('finalizing');
  const finalized = await completeShare(shareToken, initRes.revocationToken, signal);

  onStageChange('completed');
  return {
    shareUrl: buildShareUrl(shareToken),
    token: shareToken,
    revocationToken: initRes.revocationToken,
    secretKey,
    fileName: file.name,
    fileType: file.type || 'application/octet-stream',
    originalSize: file.size,
    encryptedSize: encrypted.encryptedFileSize,
    chunkCount: encrypted.chunkCount,
    expiresAt: finalized.expiresAt,
    maxDownloads: finalized.maxDownloads,
  };
}

export interface ExecuteDecryptParams {
  token: string;
  secretKeyInput: string;
  shareMeta: PublicShareMetadata;
  signal?: AbortSignal;
  onDownloadProgress: (percent: number) => void;
  onDecryptProgress: (percent: number) => void;
  onPhaseChange: (phase: 'verifying_key' | 'downloading' | 'decrypting' | 'ready') => void;
}

export interface DecryptedDownloadOutput {
  blob: Blob;
  metadata: FileMetadata;
  remainingDownloads: number | null;
}

/**
 * Recipient workflow:
 * Validates key checksum and authenticates encryptedMetadata locally BEFORE consuming
 * a download credit on the backend, then fetches ciphertext and verifies/decrypts all chunks.
 */
export async function executeEncryptedDownload(
  params: ExecuteDecryptParams
): Promise<DecryptedDownloadOutput> {
  const {
    token,
    secretKeyInput,
    shareMeta,
    signal,
    onDownloadProgress,
    onDecryptProgress,
    onPhaseChange,
  } = params;

  onPhaseChange('verifying_key');
  const key = await decodeSecretKey(secretKeyInput, false);
  const noncePrefix = base64UrlToBytes(shareMeta.noncePrefix);
  const fileId = hexToBytes(shareMeta.fileId);

  const metadata = await decryptMetadata(
    shareMeta.encryptedMetadata,
    key,
    noncePrefix,
    fileId
  );

  onPhaseChange('downloading');
  const auth = await authorizeShareDownload(token, signal);

  const encryptedBlob = await downloadEncryptedBlob(
    auth.downloadUrl,
    auth.encryptedFileSize,
    onDownloadProgress,
    signal
  );

  onPhaseChange('decrypting');
  const { decryptedBlob } = await decryptFile(encryptedBlob, key, {
    expectedFileIdHex: shareMeta.fileId,
    expectedNoncePrefixB64: shareMeta.noncePrefix,
    mimeType: metadata.type,
    signal,
    onProgress: (p) => onDecryptProgress(p.percent),
  });

  onPhaseChange('ready');
  return {
    blob: decryptedBlob,
    metadata,
    remainingDownloads: auth.remainingDownloads,
  };
}

export function triggerBrowserDownload(blob: Blob, filename: string): void {
  const sanitizedName = filename.replace(/[/\\?%*:|"<>]/g, '_').trim() || 'decrypted-file';
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement('a');
  anchor.href = url;
  anchor.download = sanitizedName;
  anchor.rel = 'noopener noreferrer';
  document.body.appendChild(anchor);
  anchor.click();
  document.body.removeChild(anchor);
  window.setTimeout(() => URL.revokeObjectURL(url), 10_000);
}
