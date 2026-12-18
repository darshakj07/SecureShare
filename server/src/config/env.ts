import dotenv from 'dotenv';
import { z } from 'zod';

dotenv.config();

export function normalizeOrigin(raw: string): string | null {
  const unquoted = raw.trim().replace(/^['"]+|['"]+$/g, '').trim();
  if (!unquoted) return null;
  if (unquoted === '*') return '*';

  const hasScheme = /^https?:\/\//i.test(unquoted);
  const defaultScheme = /^(localhost|127\.0\.0\.1)(:\d+)?(\/|$)/i.test(unquoted)
    ? 'http://'
    : 'https://';
  const withScheme = hasScheme ? unquoted : `${defaultScheme}${unquoted}`;

  // Support explicit wildcard host patterns (e.g., https://client-*.vercel.app)
  if (withScheme.includes('*')) {
    const match = withScheme.match(/^(https?):\/\/([^/?#]+)/i);
    if (!match) return null;
    const scheme = match[1]!.toLowerCase();
    const host = match[2]!.toLowerCase();
    return `${scheme}://${host}`;
  }

  try {
    return new URL(withScheme).origin.toLowerCase();
  } catch {
    return null;
  }
}

export function isOriginAllowed(origin: string, allowedOrigins: string[]): boolean {
  const normalizedIncoming = normalizeOrigin(origin);
  if (!normalizedIncoming || normalizedIncoming === '*') return false;

  for (const entry of allowedOrigins) {
    const allowed = normalizeOrigin(entry);
    if (!allowed) continue;
    if (allowed === '*' || allowed === normalizedIncoming) {
      return true;
    }
    if (allowed.includes('*')) {
      const escaped: string = allowed
        .replace(/[.+?^${}()|[\]\\]/g, '\\$&')
        .replace(/\*/g, '[a-z0-9.-]+');
      if (new RegExp(`^${escaped}$`).test(normalizedIncoming)) {
        return true;
      }
    }
  }

  return false;
}

const optionalUrl = z.preprocess(
  (val) => {
    if (typeof val !== 'string') return undefined;
    const normalized = normalizeOrigin(val);
    if (!normalized || normalized === '*' || normalized.includes('*')) return undefined;
    return normalized;
  },
  z.string().url().optional()
);

const envSchema = z.object({
  NODE_ENV: z.enum(['development', 'test', 'production']).default('development'),
  PORT: z.coerce.number().int().min(1).max(65535).default(5000),
  CORS_ORIGINS: z.string().default('http://localhost:5173'),
  FRONTEND_URL: optionalUrl,
  SUPABASE_URL: z.string().optional().default(''),
  SUPABASE_SECRET_KEY: z.string().optional().default(''),
  SUPABASE_PUBLISHABLE_KEY: z.string().optional().default(''),
  SUPABASE_BUCKET: z.string().min(1).default('encrypted-files'),
  SIGNED_DOWNLOAD_TTL_SECONDS: z.coerce.number().int().min(30).max(900).default(120),
  MAX_FILE_SIZE_BYTES: z.coerce.number().int().positive().default(47_185_920),
  MAX_ENCRYPTED_FILE_SIZE_BYTES: z.coerce.number().int().positive().default(52_428_800),
  RATE_LIMIT_WINDOW_MS: z.coerce.number().int().positive().default(900_000),
  RATE_LIMIT_MAX_REQUESTS: z.coerce.number().int().positive().default(100),
  DOWNLOAD_RATE_LIMIT_MAX: z.coerce.number().int().positive().default(30),
  CLEANUP_INTERVAL_MS: z.coerce.number().int().min(60_000).default(900_000),
  TRUST_PROXY: z.coerce.number().int().min(0).max(5).default(1),
});

const parsed = envSchema.safeParse(process.env);
if (!parsed.success) {
  throw new Error(`Invalid environment configuration: ${parsed.error.message}`);
}

const normalizedCorsOrigins = Array.from(
  new Set(
    parsed.data.CORS_ORIGINS.split(',')
      .map((origin) => normalizeOrigin(origin))
      .filter((origin): origin is string => Boolean(origin))
  )
);

const firstConcreteOrigin = normalizedCorsOrigins.find((origin) => !origin.includes('*'));
const frontendUrl = parsed.data.FRONTEND_URL ?? firstConcreteOrigin ?? 'http://localhost:5173';

if (frontendUrl && !normalizedCorsOrigins.includes(frontendUrl)) {
  normalizedCorsOrigins.push(frontendUrl);
}

export const env = {
  ...parsed.data,
  FRONTEND_URL: frontendUrl,
  corsOriginList: normalizedCorsOrigins,
};

export function assertSupabaseConfigured(): void {
  if (!env.SUPABASE_URL || !env.SUPABASE_SECRET_KEY) {
    throw new Error(
      'Missing SUPABASE_URL or SUPABASE_SECRET_KEY. Configure server/.env using .env.example before starting the server.'
    );
  }
}
