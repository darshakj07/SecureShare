import crypto from 'node:crypto';
import request from 'supertest';
import { beforeEach, describe, expect, it } from 'vitest';
import { createApp } from '../app.js';
import { runExpiredShareCleanup } from '../jobs/cleanupJob.js';
import { ShareService } from '../services/shareService.js';
import type {
  AtomicDownloadOutcome,
  CreateShareInput,
  ShareRecord,
  ShareRepository,
  ShareStatus,
  SignedUploadInstructions,
  StorageService,
} from '../types/share.js';
import { generateSecureToken, sha256Hex } from '../utils/crypto.js';
import { ConflictError } from '../utils/errors.js';
import { sanitizePathForLog } from '../utils/logger.js';

/**
 * Atomic in-memory repository mirroring the PostgreSQL schema & authorize_share_download RPC
 * for deterministic automated integration and concurrency tests.
 */
class InMemoryShareRepository implements ShareRepository {
  public readonly rows = new Map<string, ShareRecord>();

  async create(input: CreateShareInput): Promise<ShareRecord> {
    for (const row of this.rows.values()) {
      if (row.token_hash === input.token_hash) {
        throw new ConflictError('Duplicate token hash', 'DUPLICATE_TOKEN');
      }
    }
    const record: ShareRecord = {
      id: crypto.randomUUID(),
      ...input,
      download_count: 0,
      status: 'pending',
      created_at: new Date().toISOString(),
    };
    this.rows.set(record.id, record);
    return { ...record };
  }

  async findByTokenHash(tokenHash: string): Promise<ShareRecord | null> {
    for (const row of this.rows.values()) {
      if (row.token_hash === tokenHash) return { ...row };
    }
    return null;
  }

  async markActive(id: string): Promise<ShareRecord> {
    const row = this.rows.get(id);
    if (!row || row.status !== 'pending') {
      throw new ConflictError('Share cannot be activated.');
    }
    row.status = 'active';
    return { ...row };
  }

  async markStatus(id: string, status: ShareStatus): Promise<void> {
    const row = this.rows.get(id);
    if (row) row.status = status;
  }

  async authorizeDownloadAtomic(tokenHash: string): Promise<AtomicDownloadOutcome> {
    let target: ShareRecord | undefined;
    for (const row of this.rows.values()) {
      if (row.token_hash === tokenHash) {
        target = row;
        break;
      }
    }
    if (!target) return { outcome: 'not_found' };
    if (target.status === 'revoked') return { outcome: 'revoked', share: target };
    if (target.status === 'pending') return { outcome: 'pending', share: target };
    if (target.status === 'expired' || new Date(target.expires_at).getTime() <= Date.now()) {
      target.status = 'expired';
      return { outcome: 'expired', share: target };
    }
    if (
      target.status === 'exhausted' ||
      (target.max_downloads !== null && target.download_count >= target.max_downloads)
    ) {
      target.status = 'exhausted';
      return { outcome: 'exhausted', share: target };
    }

    target.download_count += 1;
    if (target.max_downloads !== null && target.download_count >= target.max_downloads) {
      target.status = 'exhausted';
    }

    return {
      outcome: 'authorized',
      shareId: target.id,
      storagePath: target.storage_path,
      encryptedFileSize: target.encrypted_file_size,
      downloadCount: target.download_count,
      maxDownloads: target.max_downloads,
      expiresAt: target.expires_at,
      status: target.status,
    };
  }

  async findExpiredOrStale(
    nowIso: string,
    stalePendingBeforeIso: string,
    limit: number
  ): Promise<ShareRecord[]> {
    const now = new Date(nowIso).getTime();
    const staleCutoff = new Date(stalePendingBeforeIso).getTime();
    const matches: ShareRecord[] = [];
    for (const row of this.rows.values()) {
      const isExpired = new Date(row.expires_at).getTime() <= now || row.status === 'expired';
      const isRevoked = row.status === 'revoked';
      const isStalePending =
        row.status === 'pending' && new Date(row.created_at).getTime() <= staleCutoff;
      if (isExpired || isRevoked || isStalePending) {
        matches.push({ ...row });
      }
      if (matches.length >= limit) break;
    }
    return matches;
  }

  async deleteByIds(ids: string[]): Promise<number> {
    let removed = 0;
    for (const id of ids) {
      if (this.rows.delete(id)) removed += 1;
    }
    return removed;
  }

  async ping(): Promise<boolean> {
    return true;
  }
}

class MockSupabaseStorageService implements StorageService {
  public readonly objects = new Map<string, number>();

  async createSignedUploadUrl(storagePath: string): Promise<SignedUploadInstructions> {
    return {
      signedUrl: `https://mock.supabase.co/storage/v1/object/upload/sign/encrypted-files/${storagePath}?token=signed-up`,
      token: 'signed-up',
      path: storagePath,
    };
  }

  async createSignedDownloadUrl(storagePath: string, expiresInSeconds: number): Promise<string> {
    return `https://mock.supabase.co/storage/v1/object/sign/encrypted-files/${storagePath}?exp=${expiresInSeconds}`;
  }

  async verifyObjectExists(storagePath: string): Promise<{ exists: boolean; size?: number }> {
    if (!this.objects.has(storagePath)) return { exists: false };
    return { exists: true, size: this.objects.get(storagePath) };
  }

  async removeObjects(storagePaths: string[]): Promise<void> {
    for (const path of storagePaths) {
      this.objects.delete(path);
    }
  }
}

function buildValidInitPayload(overrides: Record<string, unknown> = {}) {
  return {
    token: generateSecureToken(),
    fileId: crypto.randomBytes(16).toString('hex'),
    encryptedMetadata: crypto.randomBytes(48).toString('base64url'),
    encryptionVersion: 1,
    noncePrefix: crypto.randomBytes(8).toString('base64url'),
    chunkSize: 1024 * 1024,
    chunkCount: 1,
    encryptedFileSize: 2048,
    expiresInSeconds: 3600,
    maxDownloads: 2,
    ...overrides,
  };
}

describe('SecureShare Backend API & Security Suite', () => {
  let repo: InMemoryShareRepository;
  let storage: MockSupabaseStorageService;
  let app: ReturnType<typeof createApp>;

  beforeEach(() => {
    repo = new InMemoryShareRepository();
    storage = new MockSupabaseStorageService();
    const service = new ShareService(repo, storage, 120);
    app = createApp({ shareService: service, disableRateLimits: true });
  });

  it('returns healthy status on GET /api/health', async () => {
    const res = await request(app).get('/api/health');
    expect(res.status).toBe(200);
    expect(res.body.status).toBe('ok');
    expect(res.body.database).toBe('connected');
    expect(res.headers['cache-control']).toBe('no-store');
  });

  it('stores only SHA-256 token hash in PostgreSQL and never exposes internal fields', async () => {
    const payload = buildValidInitPayload();
    const initRes = await request(app).post('/api/shares/init').send(payload);
    expect(initRes.status).toBe(201);
    expect(initRes.body.uploadUrl).toContain('encrypted-files');
    expect(initRes.body.revocationToken).toBeTruthy();

    // Verify DB record stores only SHA-256 hash, never raw token
    const stored = Array.from(repo.rows.values())[0]!;
    expect(stored.token_hash).toBe(sha256Hex(payload.token));
    expect(JSON.stringify(stored)).not.toContain(payload.token);
    expect(JSON.stringify(stored)).not.toContain(initRes.body.revocationToken);

    // Simulate encrypted blob uploaded to private Supabase Storage
    storage.objects.set(stored.storage_path, payload.encryptedFileSize);

    // Finalize share
    const completeRes = await request(app)
      .post(`/api/shares/${payload.token}/complete`)
      .set('X-Revocation-Token', initRes.body.revocationToken);
    expect(completeRes.status).toBe(200);
    expect(completeRes.body.status).toBe('active');

    // Fetch public metadata — must never leak storage_path or token_hash
    const metaRes = await request(app).get(`/api/shares/${payload.token}`);
    expect(metaRes.status).toBe(200);
    expect(metaRes.body.storage_path).toBeUndefined();
    expect(metaRes.body.token_hash).toBeUndefined();
    expect(metaRes.body.revocation_token_hash).toBeUndefined();
    expect(metaRes.body.remainingDownloads).toBe(2);
  });

  it('rejects requests attempting to transmit encryption keys or unknown fields', async () => {
    const payload = buildValidInitPayload({
      secretKey: 'SSK1.should-never-reach-server',
    });
    const res = await request(app).post('/api/shares/init').send(payload);
    expect(res.status).toBe(400);
    expect(res.body.code).toBe('VALIDATION_ERROR');
  });

  it('rejects duplicate share initialization with the same token', async () => {
    const payload = buildValidInitPayload();
    const first = await request(app).post('/api/shares/init').send(payload);
    expect(first.status).toBe(201);

    const duplicate = await request(app).post('/api/shares/init').send(payload);
    expect(duplicate.status).toBe(409);
  });

  it('prevents IDOR by requiring valid X-Revocation-Token on /complete and DELETE', async () => {
    const payload = buildValidInitPayload();
    const initRes = await request(app).post('/api/shares/init').send(payload);
    const stored = Array.from(repo.rows.values())[0]!;
    storage.objects.set(stored.storage_path, payload.encryptedFileSize);

    const noAuthComplete = await request(app).post(`/api/shares/${payload.token}/complete`);
    expect(noAuthComplete.status).toBe(401);

    const wrongAuthComplete = await request(app)
      .post(`/api/shares/${payload.token}/complete`)
      .set('X-Revocation-Token', generateSecureToken());
    expect(wrongAuthComplete.status).toBe(401);

    await request(app)
      .post(`/api/shares/${payload.token}/complete`)
      .set('X-Revocation-Token', initRes.body.revocationToken)
      .expect(200);

    const wrongAuthDelete = await request(app)
      .delete(`/api/shares/${payload.token}`)
      .set('X-Revocation-Token', generateSecureToken());
    expect(wrongAuthDelete.status).toBe(401);

    const validDelete = await request(app)
      .delete(`/api/shares/${payload.token}`)
      .set('X-Revocation-Token', initRes.body.revocationToken);
    expect(validDelete.status).toBe(200);
    expect(storage.objects.has(stored.storage_path)).toBe(false);

    // Revoked share returns uniform 404
    const afterRevoke = await request(app).get(`/api/shares/${payload.token}`);
    expect(afterRevoke.status).toBe(404);
  });

  it('rejects upload completion when encrypted file is missing or size mismatches', async () => {
    const payload = buildValidInitPayload({ encryptedFileSize: 4096 });
    const initRes = await request(app).post('/api/shares/init').send(payload);

    // Not uploaded yet
    const missingRes = await request(app)
      .post(`/api/shares/${payload.token}/complete`)
      .set('X-Revocation-Token', initRes.body.revocationToken);
    expect(missingRes.status).toBe(400);
    expect(missingRes.body.code).toBe('UPLOAD_INCOMPLETE');

    // Uploaded with mismatched size
    const stored = Array.from(repo.rows.values())[0]!;
    storage.objects.set(stored.storage_path, 999);
    const mismatchRes = await request(app)
      .post(`/api/shares/${payload.token}/complete`)
      .set('X-Revocation-Token', initRes.body.revocationToken);
    expect(mismatchRes.status).toBe(400);
    expect(mismatchRes.body.code).toBe('SIZE_MISMATCH');
  });

  it('returns uniform 404 for unknown tokens to prevent enumeration', async () => {
    const unknownToken = generateSecureToken();
    const res = await request(app).get(`/api/shares/${unknownToken}`);
    expect(res.status).toBe(404);
    expect(res.body.code).toBe('SHARE_NOT_FOUND');
  });

  it('enforces expiration strictly on every request before cleanup runs', async () => {
    const payload = buildValidInitPayload();
    const initRes = await request(app).post('/api/shares/init').send(payload);
    const stored = Array.from(repo.rows.values())[0]!;
    storage.objects.set(stored.storage_path, payload.encryptedFileSize);

    await request(app)
      .post(`/api/shares/${payload.token}/complete`)
      .set('X-Revocation-Token', initRes.body.revocationToken)
      .expect(200);

    // Force expires_at into the past
    stored.expires_at = new Date(Date.now() - 60_000).toISOString();

    const metaRes = await request(app).get(`/api/shares/${payload.token}`);
    expect(metaRes.status).toBe(410);
    expect(metaRes.body.code).toBe('SHARE_EXPIRED');

    const dlRes = await request(app).post(`/api/shares/${payload.token}/download`);
    expect(dlRes.status).toBe(410);
    expect(dlRes.body.code).toBe('SHARE_EXPIRED');
  });

  it('enforces atomic download limits under 10 concurrent simultaneous requests', async () => {
    const payload = buildValidInitPayload({ maxDownloads: 2 });
    const initRes = await request(app).post('/api/shares/init').send(payload);
    const stored = Array.from(repo.rows.values())[0]!;
    storage.objects.set(stored.storage_path, payload.encryptedFileSize);

    await request(app)
      .post(`/api/shares/${payload.token}/complete`)
      .set('X-Revocation-Token', initRes.body.revocationToken)
      .expect(200);

    // Fire 10 simultaneous download authorization requests
    const responses = await Promise.all(
      Array.from({ length: 10 }, () =>
        request(app).post(`/api/shares/${payload.token}/download`)
      )
    );

    const authorized = responses.filter((r) => r.status === 200);
    const exhausted = responses.filter(
      (r) => r.status === 410 && r.body.code === 'DOWNLOAD_LIMIT_REACHED'
    );

    expect(authorized).toHaveLength(2);
    expect(exhausted).toHaveLength(8);
    expect(stored.download_count).toBe(2);
    expect(stored.status).toBe('exhausted');
  });

  it('purges expired and revoked shares from storage and database in cleanup job', async () => {
    const payload = buildValidInitPayload();
    const initRes = await request(app).post('/api/shares/init').send(payload);
    const stored = Array.from(repo.rows.values())[0]!;
    storage.objects.set(stored.storage_path, payload.encryptedFileSize);

    await request(app)
      .post(`/api/shares/${payload.token}/complete`)
      .set('X-Revocation-Token', initRes.body.revocationToken)
      .expect(200);

    stored.expires_at = new Date(Date.now() - 5000).toISOString();

    const stats = await runExpiredShareCleanup(repo, storage);
    expect(stats.inspected).toBe(1);
    expect(stats.deletedStorageObjects).toBe(1);
    expect(stats.deletedRecords).toBe(1);
    expect(repo.rows.size).toBe(0);
    expect(storage.objects.size).toBe(0);
  });

  it('redacts raw share tokens from request log paths', () => {
    const token = generateSecureToken();
    const sanitized = sanitizePathForLog(`/api/shares/${token}/download`);
    expect(sanitized).toBe('/api/shares/[REDACTED_TOKEN]/download');
    expect(sanitized).not.toContain(token);
  });

  it('handles CORS preflight and normalizes configured origins including wildcards', async () => {
    const service = new ShareService(repo, storage, 120);
    const corsApp = createApp({
      shareService: service,
      disableRateLimits: true,
      corsOrigins: [
        '"https://client-darshakj07.vercel.app/"',
        'secureshare.example.com/upload',
        'https://client-*.vercel.app',
      ],
    });

    const exactPreflight = await request(corsApp)
      .options('/api/shares/init')
      .set('Origin', 'https://client-darshakj07.vercel.app')
      .set('Access-Control-Request-Method', 'POST')
      .set('Access-Control-Request-Headers', 'content-type');

    expect(exactPreflight.status).toBe(204);
    expect(exactPreflight.headers['access-control-allow-origin']).toBe(
      'https://client-darshakj07.vercel.app'
    );
    expect(exactPreflight.headers['cross-origin-resource-policy']).toBe('cross-origin');

    const normalizedPreflight = await request(corsApp)
      .options('/api/shares/init')
      .set('Origin', 'https://secureshare.example.com')
      .set('Access-Control-Request-Method', 'POST');

    expect(normalizedPreflight.status).toBe(204);
    expect(normalizedPreflight.headers['access-control-allow-origin']).toBe(
      'https://secureshare.example.com'
    );

    const wildcardPreflight = await request(corsApp)
      .options('/api/shares/init')
      .set('Origin', 'https://client-git-main-darshakj07.vercel.app')
      .set('Access-Control-Request-Method', 'POST');

    expect(wildcardPreflight.status).toBe(204);
    expect(wildcardPreflight.headers['access-control-allow-origin']).toBe(
      'https://client-git-main-darshakj07.vercel.app'
    );

    const disallowedPreflight = await request(corsApp)
      .options('/api/shares/init')
      .set('Origin', 'https://evil-site.vercel.app')
      .set('Access-Control-Request-Method', 'POST');

    expect(disallowedPreflight.headers['access-control-allow-origin']).toBeUndefined();
  });
});
