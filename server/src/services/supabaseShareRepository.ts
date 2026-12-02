import type { SupabaseClient } from '@supabase/supabase-js';
import type {
  AtomicDownloadOutcome,
  CreateShareInput,
  ShareRecord,
  ShareRepository,
  ShareStatus,
} from '../types/share.js';
import { ConflictError, ServiceUnavailableError } from '../utils/errors.js';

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
  status: ShareStatus;
  created_at: string;
}

interface StoredMetadataEnvelope {
  v: 1;
  fileId: string;
  data: string;
  revHash: string;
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

function packMetadataEnvelope(input: CreateShareInput): string {
  const envelope: StoredMetadataEnvelope = {
    v: 1,
    fileId: input.file_id,
    data: input.encrypted_metadata,
    revHash: input.revocation_token_hash,
  };
  return JSON.stringify(envelope);
}

function parseVersionNumber(raw: string | number): number {
  if (typeof raw === 'number') return raw;
  const cleaned = raw.replace(/^v/i, '');
  const parsed = Number.parseInt(cleaned, 10);
  return Number.isFinite(parsed) ? parsed : 1;
}

function mapRawRowToShareRecord(row: RawDbShareRow): ShareRecord {
  let fileId = '';
  let encryptedMetadata = row.encrypted_metadata ?? '';
  let revocationTokenHash = '';

  if (row.encrypted_metadata && row.encrypted_metadata.startsWith('{')) {
    try {
      const parsed = JSON.parse(row.encrypted_metadata) as Partial<StoredMetadataEnvelope>;
      if (parsed.v === 1 && typeof parsed.data === 'string') {
        fileId = parsed.fileId ?? '';
        encryptedMetadata = parsed.data;
        revocationTokenHash = parsed.revHash ?? '';
      }
    } catch {
      // Fall back to raw encrypted_metadata string for legacy rows
    }
  }

  return {
    id: row.id,
    token_hash: row.token_hash,
    revocation_token_hash: revocationTokenHash,
    file_id: fileId,
    storage_path: row.storage_path,
    encrypted_metadata: encryptedMetadata,
    encryption_version: parseVersionNumber(row.encryption_version),
    nonce_prefix: row.nonce_prefix,
    encrypted_file_size: Number(row.encrypted_file_size),
    chunk_size: row.chunk_size ?? 1024 * 1024,
    chunk_count: row.chunk_count ?? 1,
    max_downloads: row.max_downloads,
    download_count: row.download_count ?? 0,
    expires_at: row.expires_at,
    status: row.status,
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
        encrypted_metadata: packMetadataEnvelope(input),
        encryption_version: `v${input.encryption_version}`,
        nonce_prefix: input.nonce_prefix,
        encrypted_file_size: input.encrypted_file_size,
        chunk_size: input.chunk_size,
        chunk_count: input.chunk_count,
        max_downloads: input.max_downloads,
        download_count: 0,
        expires_at: input.expires_at,
        status: 'pending',
      })
      .select('*')
      .single();

    if (error) {
      if (error.code === '23505') {
        throw new ConflictError('A share with this token already exists.', 'DUPLICATE_TOKEN');
      }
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
      throw new ServiceUnavailableError('Unable to query share record.');
    }

    return data ? mapRawRowToShareRecord(data as RawDbShareRow) : null;
  }

  async markActive(id: string): Promise<ShareRecord> {
    const { data, error } = await this.supabase
      .from('shares')
      .update({ status: 'active' })
      .eq('id', id)
      .eq('status', 'pending')
      .select('*')
      .single();

    if (error || !data) {
      throw new ConflictError('Share could not be finalized or is already active.');
    }

    return mapRawRowToShareRecord(data as RawDbShareRow);
  }

  async markStatus(id: string, status: ShareStatus): Promise<void> {
    const { error } = await this.supabase.from('shares').update({ status }).eq('id', id);
    if (error) {
      throw new ServiceUnavailableError('Unable to update share status.');
    }
  }

  async authorizeDownloadAtomic(tokenHash: string): Promise<AtomicDownloadOutcome> {
    // 1. Prefer PostgreSQL FOR UPDATE RPC when deployed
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

    // 2. If RPC is not yet installed (PGRST202), enforce atomic CAS update on download_count
    if (error.code !== 'PGRST202') {
      throw new ServiceUnavailableError('Unable to authorize download atomically.');
    }

    return this.authorizeDownloadWithCas(tokenHash);
  }

  /**
   * Optimistic Compare-And-Swap fallback using PostgreSQL MVCC row locking.
   * Ensures concurrent requests can never exceed max_downloads even before RPC migration runs.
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
        await this.markStatus(share.id, 'exhausted').catch(() => undefined);
        return { outcome: 'exhausted', share };
      }

      const nextCount = share.download_count + 1;
      const nextStatus: ShareStatus =
        share.max_downloads !== null && nextCount >= share.max_downloads
          ? 'exhausted'
          : 'active';

      const { data: updated, error: updateErr } = await this.supabase
        .from('shares')
        .update({ download_count: nextCount, status: nextStatus })
        .eq('id', share.id)
        .eq('status', 'active')
        .eq('download_count', share.download_count)
        .select('*')
        .maybeSingle();

      if (updateErr) {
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
      // Another concurrent request won the CAS race; loop and re-check quota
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
        `expires_at.lte.${nowIso},status.eq.revoked,status.eq.expired,and(status.eq.pending,created_at.lte.${stalePendingBeforeIso})`
      )
      .limit(limit);

    if (error) {
      throw new ServiceUnavailableError('Failed to query expired shares for cleanup.');
    }

    return ((data as RawDbShareRow[]) ?? []).map(mapRawRowToShareRecord);
  }

  async deleteByIds(ids: string[]): Promise<number> {
    if (ids.length === 0) return 0;
    const { error, count } = await this.supabase
      .from('shares')
      .delete({ count: 'exact' })
      .in('id', ids);

    if (error) {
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
