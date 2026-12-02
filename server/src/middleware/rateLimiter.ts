import rateLimit from 'express-rate-limit';
import { env } from '../config/env.js';

export function createApiRateLimiter(maxRequests = env.RATE_LIMIT_MAX_REQUESTS) {
  return rateLimit({
    windowMs: env.RATE_LIMIT_WINDOW_MS,
    max: maxRequests,
    standardHeaders: true,
    legacyHeaders: false,
    message: {
      code: 'RATE_LIMIT_EXCEEDED',
      message: 'Too many requests from this IP. Please try again later.',
    },
  });
}

export function createDownloadRateLimiter(maxRequests = env.DOWNLOAD_RATE_LIMIT_MAX) {
  return rateLimit({
    windowMs: env.RATE_LIMIT_WINDOW_MS,
    max: maxRequests,
    standardHeaders: true,
    legacyHeaders: false,
    message: {
      code: 'DOWNLOAD_RATE_LIMIT_EXCEEDED',
      message: 'Too many download attempts. Please wait before trying again.',
    },
  });
}
