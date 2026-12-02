import { Router } from 'express';
import { createShareController } from '../controllers/shareController.js';
import { createDownloadRateLimiter } from '../middleware/rateLimiter.js';
import { validateBody, validateParams } from '../middleware/validateRequest.js';
import type { ShareService } from '../services/shareService.js';
import { initShareBodySchema, tokenParamSchema } from '../validators/shareValidators.js';

export function createShareRouter(shareService: ShareService, disableRateLimits = false): Router {
  const router = Router();
  const controller = createShareController(shareService);
  const downloadLimiter = createDownloadRateLimiter();

  router.post('/init', validateBody(initShareBodySchema), controller.initShare);

  router.post(
    '/:token/complete',
    validateParams(tokenParamSchema),
    controller.completeShare
  );

  router.get('/:token', validateParams(tokenParamSchema), controller.getShareMetadata);

  if (disableRateLimits) {
    router.post(
      '/:token/download',
      validateParams(tokenParamSchema),
      controller.authorizeDownload
    );
  } else {
    router.post(
      '/:token/download',
      downloadLimiter,
      validateParams(tokenParamSchema),
      controller.authorizeDownload
    );
  }

  router.delete('/:token', validateParams(tokenParamSchema), controller.revokeShare);

  return router;
}
