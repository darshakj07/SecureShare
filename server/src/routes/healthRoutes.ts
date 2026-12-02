import { Router } from 'express';
import type { ShareService } from '../services/shareService.js';

export function createHealthRouter(shareService: ShareService): Router {
  const router = Router();

  router.get('/', async (_req, res) => {
    const health = await shareService.checkHealth();
    const statusCode = health.status === 'ok' ? 200 : 503;
    res.status(statusCode).json({
      service: 'secureshare-api',
      ...health,
    });
  });

  return router;
}
