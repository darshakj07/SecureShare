# Supabase PostgreSQL & Private Storage Setup Guide

SecureShare uses **Supabase PostgreSQL** for hashed share metadata and **Supabase Storage** (`encrypted-files` private bucket) for encrypted ciphertext containers.

---

## 1. Create a Supabase Project

1. Sign in to [Supabase](https://supabase.com) and create a new project.
2. Choose a region geographically close to your Render backend for low latency.
3. Note your **Project URL** (`SUPABASE_URL`) and **Secret / Service Role Key** (`SUPABASE_SECRET_KEY`) from **Project Settings -> API**.

> **CRITICAL:** Never expose `SUPABASE_SECRET_KEY` in `client/.env`, React code, or Vite `VITE_*` variables. It belongs exclusively in `server/.env` and Render's backend environment settings.

---

## 2. Inspect Existing Schema & Run Migration

Before running any migration on an existing database, inspect existing tables in **Supabase -> SQL Editor**:

```sql
SELECT column_name, data_type, is_nullable
FROM information_schema.columns
WHERE table_schema = 'public' AND table_name = 'shares';
```

If the `shares` table does not yet exist (or to add the atomic RPC function, indexes, RLS, and private bucket), execute the full SQL file:

`server/supabase/migrations/001_create_shares.sql`

This migration idempotently creates:

1. `public.shares` table with strict check constraints and unique `token_hash` index.
2. Row Level Security (`ALTER TABLE public.shares ENABLE ROW LEVEL SECURITY`) with all privileges revoked from `anon` and `authenticated`.
3. `public.authorize_share_download(p_token_hash TEXT)` PostgreSQL `SECURITY DEFINER` RPC using `SELECT ... FOR UPDATE` to guarantee atomic download-limit enforcement under concurrency.
4. Private storage bucket `encrypted-files` (`public = false`, `file_size_limit = 52428800`, `allowed_mime_types = ['application/octet-stream']`).

---

## 3. Verify Private Bucket Configuration

In **Supabase Dashboard -> Storage -> Buckets**:

- Confirm bucket name is exactly `encrypted-files`.
- Confirm **Public bucket** is **OFF** (Private).
- Confirm **File size limit** is `50 MB` (`52428800` bytes on the Free plan).
- Confirm no anonymous `SELECT` or `INSERT` storage policies allow public listing or downloads. All uploads/downloads use backend-issued short-lived signed URLs.

---

## 4. Supabase Free Plan File Size Limits

- Supabase Free tier caps single standard uploads at **50 MB**.
- SecureShare defaults `VITE_MAX_FILE_SIZE_BYTES` and `MAX_FILE_SIZE_BYTES` to **45 MiB** (`47,185,920` bytes) and `MAX_ENCRYPTED_FILE_SIZE_BYTES` to **50 MiB** (`52,428,800` bytes) to safely accommodate the 39-byte container header + 20 bytes of framing/GCM tag overhead per chunk.
- If you upgrade to Supabase Pro, you can raise both the bucket `file_size_limit` and the environment variables accordingly.

---

## 5. Automated Storage Cleanup

- Every API request checks `expires_at` immediately (expiration never depends solely on background cleanup).
- The Express server runs `server/src/jobs/cleanupJob.ts` every `CLEANUP_INTERVAL_MS` (default 15 minutes) to delete expired, revoked, and abandoned pending (`> 1 hour` old) blobs from `encrypted-files` and purge their rows from `public.shares`.
