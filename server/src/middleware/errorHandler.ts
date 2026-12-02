import type { NextFunction, Request, Response } from 'express';
import { AppError } from '../utils/errors.js';
import { log, sanitizePathForLog } from '../utils/logger.js';

export function notFoundHandler(_req: Request, res: Response): void {
  res.status(404).json({
    code: 'NOT_FOUND',
    message: 'The requested API endpoint does not exist.',
  });
}

export function errorHandler(
  err: unknown,
  req: Request,
  res: Response,
  _next: NextFunction
): void {
  if (err instanceof AppError) {
    res.status(err.statusCode).json({
      code: err.code,
      message: err.message,
    });
    return;
  }

  // Handle malformed JSON payload from express.json()
  if (err instanceof SyntaxError && 'status' in err && (err as { status?: number }).status === 400) {
    res.status(400).json({
      code: 'INVALID_JSON',
      message: 'Request body contains invalid JSON.',
    });
    return;
  }

  log('error', 'Unhandled server error', {
    method: req.method,
    path: sanitizePathForLog(req.originalUrl || req.url),
    reason: err instanceof Error ? err.message : 'Unknown internal error',
  });

  res.status(500).json({
    code: 'INTERNAL_SERVER_ERROR',
    message: 'An internal error occurred. Please try again later.',
  });
}
