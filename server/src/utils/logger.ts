type LogLevel = 'info' | 'warn' | 'error';

/**
 * Redacts raw share tokens in paths like /api/shares/<token>/download
 * so sensitive URL credentials are NEVER written to application logs.
 */
export function sanitizePathForLog(path: string): string {
  return path.replace(/(\/api\/shares\/)([^/?#]+)/gi, '$1[REDACTED_TOKEN]');
}

export function log(level: LogLevel, message: string, meta?: Record<string, unknown>): void {
  const safeMeta = meta ? { ...meta } : undefined;
  if (safeMeta) {
    for (const forbidden of [
      'token',
      'secretKey',
      'encryptionKey',
      'revocationToken',
      'authorization',
      'SUPABASE_SECRET_KEY',
    ]) {
      if (forbidden in safeMeta) {
        safeMeta[forbidden] = '[REDACTED]';
      }
    }
  }

  const entry = {
    timestamp: new Date().toISOString(),
    level,
    message,
    ...(safeMeta ? { meta: safeMeta } : {}),
  };

  if (level === 'error') {
    console.error(JSON.stringify(entry));
  } else if (level === 'warn') {
    console.warn(JSON.stringify(entry));
  } else if (process.env.NODE_ENV !== 'test') {
    console.log(JSON.stringify(entry));
  }
}
