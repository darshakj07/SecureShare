import type { SupabaseClient } from '@supabase/supabase-js';
import type {
  AtomicDownloadOutcome,
  CreateShareInput,
  ShareRecord,
  ShareRepository,
  ShareStatus,
} from '../types/share.js';
import { ConflictError, ServiceUnavailableError } from '../utils/errors.js';
import { log } from '../utils/logger.js';

type DbShareStatus = 'active' | 'expired' | 'deleted';

interface RawDbShareRow {
  id: string;
  token_hash: string;
  storage_path: string;
  encrypted_metadata: string | null;
  encryption_version: string | number;
  nonce_prefix: string;
  encrypted_file_size: number;
  chunk_size: number | null;
  chunk_count: number | null;
  max_downloads: number | null;
  download_count: number;
  expires_at: string;
  status: string;
  created_at: string;
}

interface StoredMetadataEnvelope {
  v: 1;
  fileId: string;
  data: string;
  revHash: string;
  uploadDone?: boolean;
}

interface RpcDownloadRow {
  outcome: 'not_found' | 'pending' | 'revoked' | 'expired' | 'exhausted' | 'authorized';
  share_id: string | null;
  storage_path: string | null;
  encrypted_file_size: number | null;
  download_count: number | null;
  max_downloads: number | null;
  expires_at: string | null;
  status: ShareStatus | null;
}

function packMetadataEnvelope(
  fileId: string,
  encryptedMetadata: string,
  revocationTokenHash: string,
  uploadDone: boolean
): string {
  const envelope: StoredMetadataEnvelope = {
    v: 1,
    fileId,
    data: encryptedMetadata,
    revHash: revocationTokenHash,
    uploadDone,
  };
  return JSON.stringify(envelope);
}

function unpackMetadataEnvelope(raw: string | null): {
  fileId: string;
  encryptedMetadata: string;
  revocationTokenHash: string;
  uploadDone: boolean;
} {
  if (raw && raw.startsWith('{')) {
    try {
      const parsed = JSON.parse(raw) as Partial<StoredMetadataEnvelope>;
      if (parsed.v === 1 && typeof parsed.data === 'string') {
        return {
          fileId: parsed.fileId ?? '',
          encryptedMetadata: parsed.data,
          revocationTokenHash: parsed.revHash ?? '',
          uploadDone: parsed.uploadDone !== false,
        };
      }
    } catch {
      // Fallback for plain string legacy rows
    }
  }
  return {
    fileId: '',
    encryptedMetadata: raw ?? '',
    revocationTokenHash: '',
    uploadDone: true,
  };
}

function parseVersionNumber(raw: string | number): number {
  if (typeof raw === 'number') return raw;
  const cleaned = raw.replace(/^v/i, '');
  const parsed = Number.parseInt(cleaned, 10);
  return Number.isFinite(parsed) ? parsed : 1;
}

function toDbStatus(status: ShareStatus): DbShareStatus {
  switch (status) {
    case 'revoked':
      return 'deleted';
    case 'expired':
      return 'expired';
    case 'pending':
    case 'active':
    case 'exhausted':
    default:
      return 'active';
  }
}

function mapRawRowToShareRecord(row: RawDbShareRow): ShareRecord {
  const meta = unpackMetadataEnvelope(row.encrypted_metadata);
  const downloadCount = row.download_count ?? 0;

  let appStatus: ShareStatus;
  if (row.status === 'deleted' || row.status === 'revoked') {
    appStatus = 'revoked';
  } else if (row.status === 'expired') {
    appStatus = 'expired';
  } else if (row.status === 'pending' || !meta.uploadDone) {
    appStatus = 'pending';
  } else if (
    row.status === 'exhausted' ||
    (row.max_downloads !== null && downloadCount >= row.max_downloads)
  ) {
    appStatus = 'exhausted';
  } else {
    appStatus = 'active';
  }

  return {
    id: row.id,
    token_hash: row.token_hash,
    revocation_token_hash: meta.revocationTokenHash,
    file_id: meta.fileId,
    storage_path: row.storage_path,
    encrypted_metadata: meta.encryptedMetadata,
    encryption_version: parseVersionNumber(row.encryption_version),
    nonce_prefix: row.nonce_prefix,
    encrypted_file_size: Number(row.encrypted_file_size),
    chunk_size: row.chunk_size ?? 1024 * 1024,
    chunk_count: row.chunk_count ?? 1,
    max_downloads: row.max_downloads,
    download_count: downloadCount,
    expires_at: row.expires_at,
    status: appStatus,
    created_at: row.created_at,
  };
}

export class SupabaseShareRepository implements ShareRepository {
  constructor(private readonly supabase: SupabaseClient) {}

  async create(input: CreateShareInput): Promise<ShareRecord> {
    const { data, error } = await this.supabase
      .from('shares')
      .insert({
        token_hash: input.token_hash,
        storage_path: input.storage_path,
        encrypted_metadata: packMetadataEnvelope(
          input.file_id,
          input.encrypted_metadata,
          input.revocation_token_hash,
          false
        ),
        encryption_version: `v${input.encryption_version}`,
        nonce_prefix: input.nonce_prefix,
        encrypted_file_size: input.encrypted_file_size,
        chunk_size: input.chunk_size,
        chunk_count: input.chunk_count,
        max_downloads: input.max_downloads,
        download_count: 0,
        expires_at: input.expires_at,
        status: 'active',
      })
      .select('*')
      .single();

    if (error) {
      if (error.code === '23505') {
        throw new ConflictError('A share with this token already exists.', 'DUPLICATE_TOKEN');
      }
      log('error', 'Supabase create share failed', { pgCode: error.code });
      throw new ServiceUnavailableError('Unable to create share record in database.');
    }

    return mapRawRowToShareRecord(data as RawDbShareRow);
  }

  async findByTokenHash(tokenHash: string): Promise<ShareRecord | null> {
    const { data, error } = await this.supabase
      .from('shares')
      .select('*')
      .eq('token_hash', tokenHash)
      .maybeSingle();

    if (error) {
      log('error', 'Supabase findByTokenHash failed', { pgCode: error.code });
      throw new ServiceUnavailableError('Unable to query share record.');
    }

    return data ? mapRawRowToShareRecord(data as RawDbShareRow) : null;
  }

  async markActive(id: string): Promise<ShareRecord> {
    const { data: existing, error: fetchErr } = await this.supabase
      .from('shares')
      .select('*')
      .eq('id', id)
      .single();

    if (fetchErr || !existing) {
      throw new ConflictError('Share could not be finalized.');
    }

    const row = existing as RawDbShareRow;
    const meta = unpackMetadataEnvelope(row.encrypted_metadata);
    const updatedMetadata = packMetadataEnvelope(
      meta.fileId,
      meta.encryptedMetadata,
      meta.revocationTokenHash,
      true
    );

    const { data, error } = await this.supabase
      .from('shares')
      .update({ status: 'active', encrypted_metadata: updatedMetadata })
      .eq('id', id)
      .select('*')
      .single();

    if (error || !data) {
      log('error', 'Supabase markActive failed', { pgCode: error?.code });
      throw new ConflictError('Share could not be finalized or is already active.');
    }

    return mapRawRowToShareRecord(data as RawDbShareRow);
  }

  async markStatus(id: string, status: ShareStatus): Promise<void> {
    const { error } = await this.supabase
      .from('shares')
      .update({ status: toDbStatus(status) })
      .eq('id', id);

    if (error) {
      log('error', 'Supabase markStatus failed', { pgCode: error.code });
      throw new ServiceUnavailableError('Unable to update share status.');
    }
  }

  async authorizeDownloadAtomic(tokenHash: string): Promise<AtomicDownloadOutcome> {
    const { data, error } = await this.supabase.rpc('authorize_share_download', {
      p_token_hash: tokenHash,
    });

    if (!error) {
      const row = Array.isArray(data)
        ? (data[0] as RpcDownloadRow | undefined)
        : (data as RpcDownloadRow | null);
      if (!row || row.outcome === 'not_found') {
        return { outcome: 'not_found' };
      }

      if (row.outcome !== 'authorized') {
        return {
          outcome: row.outcome,
          share: {
            id: row.share_id ?? undefined,
            status: row.status ?? undefined,
            download_count: row.download_count ?? undefined,
            max_downloads: row.max_downloads,
            expires_at: row.expires_at ?? undefined,
          },
        };
      }

      return {
        outcome: 'authorized',
        shareId: row.share_id!,
        storagePath: row.storage_path!,
        encryptedFileSize: Number(row.encrypted_file_size ?? 0),
        downloadCount: row.download_count ?? 1,
        maxDownloads: row.max_downloads,
        expiresAt: row.expires_at!,
        status: row.status ?? 'active',
      };
    }

    if (error.code !== 'PGRST202') {
      log('error', 'Supabase authorize_share_download RPC failed', { pgCode: error.code });
      throw new ServiceUnavailableError('Unable to authorize download atomically.');
    }

    return this.authorizeDownloadWithCas(tokenHash);
  }

  /**
   * Optimistic Compare-And-Swap fallback using PostgreSQL MVCC row locking.
   * Ensures concurrent requests can never exceed max_downloads while staying compatible
   * with tables constrained to status IN ('active', 'expired', 'deleted').
   */
  private async authorizeDownloadWithCas(tokenHash: string): Promise<AtomicDownloadOutcome> {
    const maxAttempts = 5;

    for (let attempt = 0; attempt < maxAttempts; attempt++) {
      const share = await this.findByTokenHash(tokenHash);
      if (!share) return { outcome: 'not_found' };
      if (share.status === 'revoked') return { outcome: 'revoked', share };
      if (share.status === 'pending') return { outcome: 'pending', share };

      if (share.status === 'expired' || new Date(share.expires_at).getTime() <= Date.now()) {
        await this.markStatus(share.id, 'expired').catch(() => undefined);
        return { outcome: 'expired', share };
      }

      if (
        share.status === 'exhausted' ||
        (share.max_downloads !== null && share.download_count >= share.max_downloads)
      ) {
        return { outcome: 'exhausted', share };
      }

      const nextCount = share.download_count + 1;

      const { data: updated, error: updateErr } = await this.supabase
        .from('shares')
        .update({ download_count: nextCount })
        .eq('id', share.id)
        .eq('status', 'active')
        .eq('download_count', share.download_count)
        .select('*')
        .maybeSingle();

      if (updateErr) {
        log('error', 'Supabase atomic download counter update failed', {
          pgCode: updateErr.code,
        });
        throw new ServiceUnavailableError('Unable to update download counter atomically.');
      }

      if (updated) {
        const mapped = mapRawRowToShareRecord(updated as RawDbShareRow);
        return {
          outcome: 'authorized',
          shareId: mapped.id,
          storagePath: mapped.storage_path,
          encryptedFileSize: mapped.encrypted_file_size,
          downloadCount: mapped.download_count,
          maxDownloads: mapped.max_downloads,
          expiresAt: mapped.expires_at,
          status: mapped.status,
        };
      }
    }

    throw new ConflictError('High concurrency on this share. Please retry.', 'CONCURRENCY_RETRY');
  }

  async findExpiredOrStale(
    nowIso: string,
    stalePendingBeforeIso: string,
    limit: number
  ): Promise<ShareRecord[]> {
    const { data, error } = await this.supabase
      .from('shares')
      .select('*')
      .or(
        `expires_at.lte.${nowIso},status.eq.deleted,status.eq.expired,created_at.lte.${stalePendingBeforeIso}`
      )
      .limit(limit);

    if (error) {
      log('error', 'Supabase cleanup query failed', { pgCode: error.code });
      throw new ServiceUnavailableError('Failed to query expired shares for cleanup.');
    }

    const nowMs = new Date(nowIso).getTime();
    const staleCutoffMs = new Date(stalePendingBeforeIso).getTime();

    return ((data as RawDbShareRow[]) ?? [])
      .map(mapRawRowToShareRecord)
      .filter((row) => {
        const isExpired = row.status === 'expired' || new Date(row.expires_at).getTime() <= nowMs;
        const isRevoked = row.status === 'revoked';
        const isStalePending =
          row.status === 'pending' && new Date(row.created_at).getTime() <= staleCutoffMs;
        return isExpired || isRevoked || isStalePending;
      });
  }

  async deleteByIds(ids: string[]): Promise<number> {
    if (ids.length === 0) return 0;
    const { error, count } = await this.supabase
      .from('shares')
      .delete({ count: 'exact' })
      .in('id', ids);

    if (error) {
      log('error', 'Supabase deleteByIds failed', { pgCode: error.code });
      throw new ServiceUnavailableError('Failed to purge expired share records.');
    }

    return count ?? ids.length;
  }

  async ping(): Promise<boolean> {
    const { error } = await this.supabase
      .from('shares')
      .select('id', { count: 'exact', head: true })
      .limit(1);
    return !error;
  }
}
