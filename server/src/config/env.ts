import dotenv from 'dotenv';
import { z } from 'zod';

dotenv.config();

const envSchema = z.object({
  NODE_ENV: z.enum(['development', 'test', 'production']).default('development'),
  PORT: z.coerce.number().int().min(1).max(65535).default(5000),
  CORS_ORIGINS: z.string().default('http://localhost:5173'),
  FRONTEND_URL: z.string().url().default('http://localhost:5173'),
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

export const env = {
  ...parsed.data,
  corsOriginList: parsed.data.CORS_ORIGINS.split(',')
    .map((origin) => origin.trim())
    .filter(Boolean),
};

export function assertSupabaseConfigured(): void {
  if (!env.SUPABASE_URL || !env.SUPABASE_SECRET_KEY) {
    throw new Error(
      'Missing SUPABASE_URL or SUPABASE_SECRET_KEY. Configure server/.env using .env.example before starting the server.'
    );
  }
}
