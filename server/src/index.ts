import { env } from './config/env.js';
import { getSupabaseAdmin } from './config/supabase.js';
import { createApp } from './app.js';
import { startCleanupScheduler } from './jobs/cleanupJob.js';
import { ShareService } from './services/shareService.js';
import { SupabaseShareRepository } from './services/supabaseShareRepository.js';
import { SupabaseStorageService } from './services/supabaseStorageService.js';
import { log } from './utils/logger.js';

function bootstrap(): void {
  const supabase = getSupabaseAdmin();
  const repo = new SupabaseShareRepository(supabase);
  const storage = new SupabaseStorageService(supabase, env.SUPABASE_BUCKET);
  const shareService = new ShareService(repo, storage, env.SIGNED_DOWNLOAD_TTL_SECONDS);

  const app = createApp({ shareService });
  const cleanupTimer = startCleanupScheduler(repo, storage, env.CLEANUP_INTERVAL_MS);

  const server = app.listen(env.PORT, () => {
    log('info', 'SecureShare API started', {
      port: env.PORT,
      env: env.NODE_ENV,
      bucket: env.SUPABASE_BUCKET,
      corsOrigins: env.corsOriginList,
    });
  });

  server.requestTimeout = 30_000;
  server.headersTimeout = 35_000;

  const shutdown = (signal: string) => {
    log('info', 'Graceful shutdown initiated', { signal });
    clearInterval(cleanupTimer);
    server.close(() => {
      log('info', 'HTTP server closed');
      process.exit(0);
    });
  };

  process.on('SIGINT', () => shutdown('SIGINT'));
  process.on('SIGTERM', () => shutdown('SIGTERM'));
}

bootstrap();
