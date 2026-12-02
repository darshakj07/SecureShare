import type { SupabaseClient } from '@supabase/supabase-js';
import type {
  AtomicDownloadOutcome,
  CreateShareInput,
  ShareRecord,
  ShareRepository,
  ShareStatus,
} from '../types/share.js';
import { ConflictError, ServiceUnavailableError } from '../utils/errors.js';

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

export class SupabaseShareRepository implements ShareRepository {
  constructor(private readonly supabase: SupabaseClient) {}

  async create(input: CreateShareInput): Promise<ShareRecord> {
    const { data, error } = await this.supabase
      .from('shares')
      .insert({
        token_hash: input.token_hash,
        revocation_token_hash: input.revocation_token_hash,
        file_id: input.file_id,
        storage_path: input.storage_path,
        encrypted_metadata: input.encrypted_metadata,
        encryption_version: input.encryption_version,
        nonce_prefix: input.nonce_prefix,
        encrypted_file_size: input.encrypted_file_size,
        chunk_size: input.chunk_size,
        chunk_count: input.chunk_count,
        max_downloads: input.max_downloads,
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

    return data as ShareRecord;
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

    return (data as ShareRecord | null) ?? null;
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

    return data as ShareRecord;
  }

  async markStatus(id: string, status: ShareStatus): Promise<void> {
    const { error } = await this.supabase.from('shares').update({ status }).eq('id', id);
    if (error) {
      throw new ServiceUnavailableError('Unable to update share status.');
    }
  }

  async authorizeDownloadAtomic(tokenHash: string): Promise<AtomicDownloadOutcome> {
    const { data, error } = await this.supabase.rpc('authorize_share_download', {
      p_token_hash: tokenHash,
    });

    if (error) {
      throw new ServiceUnavailableError('Unable to authorize download atomically.');
    }

    const row = Array.isArray(data) ? (data[0] as RpcDownloadRow | undefined) : (data as RpcDownloadRow | null);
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

    return (data as ShareRecord[]) ?? [];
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
