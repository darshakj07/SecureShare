import type { ShareRepository, StorageService } from '../types/share.js';
import { log } from '../utils/logger.js';

export interface CleanupStats {
  inspected: number;
  deletedStorageObjects: number;
  deletedRecords: number;
}

/**
 * Purges expired shares, revoked shares, and abandoned pending uploads (> 1 hour old)
 * from both Supabase Storage (encrypted-files) and PostgreSQL.
 */
export async function runExpiredShareCleanup(
  repo: ShareRepository,
  storage: StorageService,
  batchSize = 100
): Promise<CleanupStats> {
  const nowIso = new Date().toISOString();
  const stalePendingBeforeIso = new Date(Date.now() - 60 * 60 * 1000).toISOString();

  const expiredRows = await repo.findExpiredOrStale(nowIso, stalePendingBeforeIso, batchSize);
  if (expiredRows.length === 0) {
    return { inspected: 0, deletedStorageObjects: 0, deletedRecords: 0 };
  }

  const storagePaths = expiredRows.map((row) => row.storage_path).filter(Boolean);
  let deletedStorageObjects = 0;

  if (storagePaths.length > 0) {
    try {
      await storage.removeObjects(storagePaths);
      deletedStorageObjects = storagePaths.length;
    } catch (err) {
      log('warn', 'Cleanup storage removal partially failed', {
        count: storagePaths.length,
        reason: err instanceof Error ? err.message : 'unknown',
      });
    }
  }

  const ids = expiredRows.map((row) => row.id);
  const deletedRecords = await repo.deleteByIds(ids);

  log('info', 'Expired share cleanup completed', {
    inspected: expiredRows.length,
    deletedStorageObjects,
    deletedRecords,
  });

  return {
    inspected: expiredRows.length,
    deletedStorageObjects,
    deletedRecords,
  };
}

export function startCleanupScheduler(
  repo: ShareRepository,
  storage: StorageService,
  intervalMs: number
): NodeJS.Timeout {
  const timer = setInterval(() => {
    void runExpiredShareCleanup(repo, storage).catch((err: unknown) => {
      log('error', 'Scheduled cleanup job failed', {
        reason: err instanceof Error ? err.message : 'unknown',
      });
    });
  }, intervalMs);
  timer.unref();
  return timer;
}
