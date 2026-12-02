import { env } from '../config/env.js';
import type { ShareRepository, StorageService } from '../types/share.js';
import type { InitShareBody } from '../validators/shareValidators.js';
import {
  generateSecureToken,
  generateStoragePath,
  sha256Hex,
  timingSafeHexEqual,
} from '../utils/crypto.js';
import {
  BadRequestError,
  ConflictError,
  GoneError,
  NotFoundError,
  UnauthorizedError,
} from '../utils/errors.js';
import { log } from '../utils/logger.js';

export class ShareService {
  constructor(
    private readonly repo: ShareRepository,
    private readonly storage: StorageService,
    private readonly signedDownloadTtlSeconds = env.SIGNED_DOWNLOAD_TTL_SECONDS
  ) {}

  async initShare(input: InitShareBody) {
    const tokenHash = sha256Hex(input.token);
    const existing = await this.repo.findByTokenHash(tokenHash);
    if (existing) {
      throw new ConflictError('Sharing token collision detected. Please retry.', 'DUPLICATE_TOKEN');
    }

    const revocationToken = generateSecureToken();
    const revocationTokenHash = sha256Hex(revocationToken);
    const storagePath = generateStoragePath();
    const expiresAt = new Date(Date.now() + input.expiresInSeconds * 1000).toISOString();

    const record = await this.repo.create({
      token_hash: tokenHash,
      revocation_token_hash: revocationTokenHash,
      file_id: input.fileId,
      storage_path: storagePath,
      encrypted_metadata: input.encryptedMetadata,
      encryption_version: input.encryptionVersion,
      nonce_prefix: input.noncePrefix,
      encrypted_file_size: input.encryptedFileSize,
      chunk_size: input.chunkSize,
      chunk_count: input.chunkCount,
      max_downloads: input.maxDownloads,
      expires_at: expiresAt,
    });

    const upload = await this.storage.createSignedUploadUrl(storagePath);

    log('info', 'Share initialized', {
      shareId: record.id,
      encryptedFileSize: record.encrypted_file_size,
      chunkCount: record.chunk_count,
    });

    return {
      revocationToken,
      uploadUrl: upload.signedUrl,
      uploadToken: upload.token,
      uploadHeaders: {
        'Content-Type': 'application/octet-stream',
        'x-upsert': 'false',
      },
      expiresAt: record.expires_at,
      maxDownloads: record.max_downloads,
    };
  }

  async completeShare(token: string, revocationToken: string | undefined) {
    if (!revocationToken) {
      throw new UnauthorizedError('Missing revocation authorization token.');
    }

    const tokenHash = sha256Hex(token);
    const share = await this.repo.findByTokenHash(tokenHash);
    if (!share) {
      throw new NotFoundError();
    }

    const providedRevHash = sha256Hex(revocationToken);
    if (!timingSafeHexEqual(providedRevHash, share.revocation_token_hash)) {
      throw new UnauthorizedError('Invalid authorization token.');
    }

    if (share.status === 'active') {
      return {
        status: 'active' as const,
        expiresAt: share.expires_at,
        maxDownloads: share.max_downloads,
        downloadCount: share.download_count,
      };
    }

    if (share.status !== 'pending') {
      throw new ConflictError('Share cannot be finalized in its current state.');
    }

    if (new Date(share.expires_at).getTime() <= Date.now()) {
      await this.repo.markStatus(share.id, 'expired');
      throw new GoneError('Share expired before upload completed.', 'SHARE_EXPIRED');
    }

    const check = await this.storage.verifyObjectExists(share.storage_path);
    if (!check.exists) {
      throw new BadRequestError(
        'Encrypted file was not found in private storage. Please re-upload.',
        'UPLOAD_INCOMPLETE'
      );
    }

    if (
      typeof check.size === 'number' &&
      check.size > 0 &&
      check.size !== share.encrypted_file_size
    ) {
      await this.storage.removeObjects([share.storage_path]).catch(() => undefined);
      await this.repo.markStatus(share.id, 'revoked');
      throw new BadRequestError(
        'Uploaded encrypted file size did not match declared metadata.',
        'SIZE_MISMATCH'
      );
    }

    const activated = await this.repo.markActive(share.id);
    log('info', 'Share upload completed', { shareId: activated.id });

    return {
      status: 'active' as const,
      expiresAt: activated.expires_at,
      maxDownloads: activated.max_downloads,
      downloadCount: activated.download_count,
    };
  }

  async getShareMetadata(token: string) {
    const tokenHash = sha256Hex(token);
    const share = await this.repo.findByTokenHash(tokenHash);

    // Uniform 404 for unknown or unfinalized shares to prevent enumeration
    if (!share || share.status === 'pending') {
      throw new NotFoundError();
    }

    if (share.status === 'revoked') {
      throw new NotFoundError();
    }

    if (share.status === 'expired' || new Date(share.expires_at).getTime() <= Date.now()) {
      if (share.status !== 'expired') {
        await this.repo.markStatus(share.id, 'expired').catch(() => undefined);
      }
      throw new GoneError('This share link has expired.', 'SHARE_EXPIRED');
    }

    if (
      share.status === 'exhausted' ||
      (share.max_downloads !== null && share.download_count >= share.max_downloads)
    ) {
      throw new GoneError(
        'This share has reached its maximum download limit.',
        'DOWNLOAD_LIMIT_REACHED'
      );
    }

    const remainingDownloads =
      share.max_downloads === null
        ? null
        : Math.max(0, share.max_downloads - share.download_count);

    return {
      status: 'active' as const,
      fileId: share.file_id,
      encryptedMetadata: share.encrypted_metadata,
      encryptionVersion: share.encryption_version,
      noncePrefix: share.nonce_prefix,
      chunkSize: share.chunk_size,
      chunkCount: share.chunk_count,
      encryptedFileSize: share.encrypted_file_size,
      createdAt: share.created_at,
      expiresAt: share.expires_at,
      maxDownloads: share.max_downloads,
      downloadCount: share.download_count,
      remainingDownloads,
    };
  }

  async authorizeDownload(token: string) {
    const tokenHash = sha256Hex(token);
    const result = await this.repo.authorizeDownloadAtomic(tokenHash);

    switch (result.outcome) {
      case 'not_found':
      case 'pending':
      case 'revoked':
        throw new NotFoundError();
      case 'expired':
        throw new GoneError('This share link has expired.', 'SHARE_EXPIRED');
      case 'exhausted':
        throw new GoneError(
          'This share has reached its maximum download limit.',
          'DOWNLOAD_LIMIT_REACHED'
        );
      case 'authorized': {
        const downloadUrl = await this.storage.createSignedDownloadUrl(
          result.storagePath,
          this.signedDownloadTtlSeconds
        );
        const remainingDownloads =
          result.maxDownloads === null
            ? null
            : Math.max(0, result.maxDownloads - result.downloadCount);

        log('info', 'Authorized encrypted download', {
          shareId: result.shareId,
          downloadCount: result.downloadCount,
        });

        return {
          downloadUrl,
          expiresInSeconds: this.signedDownloadTtlSeconds,
          downloadCount: result.downloadCount,
          remainingDownloads,
          encryptedFileSize: result.encryptedFileSize,
        };
      }
    }
  }

  async revokeShare(token: string, revocationToken: string | undefined) {
    if (!revocationToken) {
      throw new UnauthorizedError('Missing revocation authorization token.');
    }

    const tokenHash = sha256Hex(token);
    const share = await this.repo.findByTokenHash(tokenHash);
    if (!share) {
      throw new NotFoundError();
    }

    const providedRevHash = sha256Hex(revocationToken);
    if (!timingSafeHexEqual(providedRevHash, share.revocation_token_hash)) {
      throw new UnauthorizedError('Invalid revocation authorization token.');
    }

    await this.storage.removeObjects([share.storage_path]).catch((err: unknown) => {
      log('warn', 'Storage removal warning during revoke', {
        shareId: share.id,
        reason: err instanceof Error ? err.message : 'unknown',
      });
    });

    await this.repo.markStatus(share.id, 'revoked');
    log('info', 'Share revoked', { shareId: share.id });

    return { status: 'revoked' as const };
  }

  async checkHealth() {
    const dbOk = await this.repo.ping().catch(() => false);
    return {
      status: dbOk ? 'ok' : 'degraded',
      database: dbOk ? 'connected' : 'unavailable',
      timestamp: new Date().toISOString(),
    };
  }
}
