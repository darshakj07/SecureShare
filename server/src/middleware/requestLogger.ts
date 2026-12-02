import type { NextFunction, Request, Response } from 'express';
import { log, sanitizePathForLog } from '../utils/logger.js';

export function requestLogger(req: Request, res: Response, next: NextFunction): void {
  const start = Date.now();
  res.on('finish', () => {
    log('info', 'HTTP request', {
      method: req.method,
      path: sanitizePathForLog(req.originalUrl || req.url),
      statusCode: res.statusCode,
      durationMs: Date.now() - start,
    });
  });
  next();
}
