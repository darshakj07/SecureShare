export type ShareStatus = 'pending' | 'active' | 'expired' | 'exhausted' | 'revoked';

export interface ShareRecord {
  id: string;
  token_hash: string;
  revocation_token_hash: string;
  file_id: string;
  storage_path: string;
  encrypted_metadata: string;
  encryption_version: number;
  nonce_prefix: string;
  encrypted_file_size: number;
  chunk_size: number;
  chunk_count: number;
  max_downloads: number | null;
  download_count: number;
  expires_at: string;
  status: ShareStatus;
  created_at: string;
}

export interface CreateShareInput {
  token_hash: string;
  revocation_token_hash: string;
  file_id: string;
  storage_path: string;
  encrypted_metadata: string;
  encryption_version: number;
  nonce_prefix: string;
  encrypted_file_size: number;
  chunk_size: number;
  chunk_count: number;
  max_downloads: number | null;
  expires_at: string;
}

export type AtomicDownloadOutcome =
  | { outcome: 'not_found' }
  | { outcome: 'pending' | 'revoked' | 'expired' | 'exhausted'; share: Partial<ShareRecord> }
  | {
      outcome: 'authorized';
      shareId: string;
      storagePath: string;
      encryptedFileSize: number;
      downloadCount: number;
      maxDownloads: number | null;
      expiresAt: string;
      status: ShareStatus;
    };

export interface ShareRepository {
  create(input: CreateShareInput): Promise<ShareRecord>;
  findByTokenHash(tokenHash: string): Promise<ShareRecord | null>;
  markActive(id: string): Promise<ShareRecord>;
  markStatus(id: string, status: ShareStatus): Promise<void>;
  authorizeDownloadAtomic(tokenHash: string): Promise<AtomicDownloadOutcome>;
  findExpiredOrStale(nowIso: string, stalePendingBeforeIso: string, limit: number): Promise<ShareRecord[]>;
  deleteByIds(ids: string[]): Promise<number>;
  ping(): Promise<boolean>;
}

export interface SignedUploadInstructions {
  signedUrl: string;
  token?: string;
  path: string;
}

export interface StorageService {
  createSignedUploadUrl(storagePath: string): Promise<SignedUploadInstructions>;
  createSignedDownloadUrl(storagePath: string, expiresInSeconds: number): Promise<string>;
  verifyObjectExists(storagePath: string, expectedMinSize?: number): Promise<{ exists: boolean; size?: number }>;
  removeObjects(storagePaths: string[]): Promise<void>;
}
