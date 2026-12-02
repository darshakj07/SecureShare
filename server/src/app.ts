import cors from 'cors';
import express, { type Express } from 'express';
import helmet from 'helmet';
import { env } from './config/env.js';
import { errorHandler, notFoundHandler } from './middleware/errorHandler.js';
import { createApiRateLimiter } from './middleware/rateLimiter.js';
import { requestLogger } from './middleware/requestLogger.js';
import { createHealthRouter } from './routes/healthRoutes.js';
import { createShareRouter } from './routes/shareRoutes.js';
import type { ShareService } from './services/shareService.js';

export interface CreateAppOptions {
  shareService: ShareService;
  disableRateLimits?: boolean;
  corsOrigins?: string[];
}

export function createApp({
  shareService,
  disableRateLimits = false,
  corsOrigins = env.corsOriginList,
}: CreateAppOptions): Express {
  const app = express();

  app.set('trust proxy', env.TRUST_PROXY);
  app.disable('x-powered-by');

  app.use(
    helmet({
      contentSecurityPolicy: false,
      crossOriginResourcePolicy: { policy: 'same-site' },
      hsts: env.NODE_ENV === 'production' ? { maxAge: 31536000, includeSubDomains: true } : false,
    })
  );

  app.use(
    cors({
      origin: (origin, callback) => {
        if (!origin) {
          callback(null, true);
          return;
        }
        if (corsOrigins.includes(origin)) {
          callback(null, true);
          return;
        }
        callback(null, false);
      },
      methods: ['GET', 'POST', 'DELETE', 'OPTIONS'],
      allowedHeaders: ['Content-Type', 'Authorization', 'X-Revocation-Token'],
      credentials: false,
      maxAge: 600,
    })
  );

  // Small JSON limit since encrypted file blobs go directly to Supabase Storage, never through API
  app.use(express.json({ limit: '64kb' }));
  app.use(requestLogger);

  // Prevent caching of sensitive share authorization responses
  app.use((_req, res, next) => {
    res.setHeader('Cache-Control', 'no-store');
    next();
  });

  if (!disableRateLimits) {
    app.use('/api', createApiRateLimiter());
  }

  app.use('/api/health', createHealthRouter(shareService));
  app.use('/api/shares', createShareRouter(shareService, disableRateLimits));

  app.use(notFoundHandler);
  app.use(errorHandler);

  return app;
}
