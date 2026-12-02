-- ============================================================================
-- SecureShare — Supabase PostgreSQL Schema & Private Storage Setup
-- Migration: 001_create_shares.sql
-- Safe to inspect and run in Supabase SQL Editor.
-- ============================================================================

-- 1. Create shares table (zero plaintext filenames, zero raw tokens, zero encryption keys)
CREATE TABLE IF NOT EXISTS public.shares (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  token_hash TEXT NOT NULL UNIQUE,
  revocation_token_hash TEXT NOT NULL,
  file_id TEXT NOT NULL,
  storage_path TEXT NOT NULL UNIQUE,
  encrypted_metadata TEXT NOT NULL,
  encryption_version SMALLINT NOT NULL DEFAULT 1 CHECK (encryption_version = 1),
  nonce_prefix TEXT NOT NULL,
  encrypted_file_size BIGINT NOT NULL CHECK (encrypted_file_size > 0),
  chunk_size INTEGER NOT NULL CHECK (chunk_size >= 16384 AND chunk_size <= 16777216),
  chunk_count INTEGER NOT NULL CHECK (chunk_count >= 1 AND chunk_count <= 1000000),
  max_downloads INTEGER NULL CHECK (max_downloads IS NULL OR max_downloads >= 1),
  download_count INTEGER NOT NULL DEFAULT 0 CHECK (download_count >= 0),
  expires_at TIMESTAMPTZ NOT NULL,
  status TEXT NOT NULL DEFAULT 'pending' CHECK (status IN ('pending', 'active', 'expired', 'exhausted', 'revoked')),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 2. Indexes for O(1) hashed token lookup and efficient expiration cleanup
CREATE UNIQUE INDEX IF NOT EXISTS idx_shares_token_hash ON public.shares (token_hash);
CREATE INDEX IF NOT EXISTS idx_shares_expires_at ON public.shares (expires_at);
CREATE INDEX IF NOT EXISTS idx_shares_status_expires ON public.shares (status, expires_at);

-- 3. Enable Row Level Security (RLS) with ZERO public/anon policies.
-- All database operations execute strictly through the validated Express backend
-- using the Supabase Secret / Service Role key.
ALTER TABLE public.shares ENABLE ROW LEVEL SECURITY;

REVOKE ALL ON TABLE public.shares FROM anon, authenticated;

-- 4. Atomic download-limit authorization RPC
-- Prevents race conditions when multiple recipients download simultaneously.
CREATE OR REPLACE FUNCTION public.authorize_share_download(p_token_hash TEXT)
RETURNS TABLE (
  outcome TEXT,
  share_id UUID,
  storage_path TEXT,
  encrypted_file_size BIGINT,
  download_count INTEGER,
  max_downloads INTEGER,
  expires_at TIMESTAMPTZ,
  status TEXT
)
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_share public.shares%ROWTYPE;
  v_next_count INTEGER;
  v_next_status TEXT;
BEGIN
  -- Lock target row exclusively for the duration of this transaction
  SELECT * INTO v_share
  FROM public.shares
  WHERE token_hash = p_token_hash
  FOR UPDATE;

  IF NOT FOUND THEN
    RETURN QUERY SELECT 'not_found'::TEXT, NULL::UUID, NULL::TEXT, NULL::BIGINT, NULL::INTEGER, NULL::INTEGER, NULL::TIMESTAMPTZ, NULL::TEXT;
    RETURN;
  END IF;

  IF v_share.status = 'revoked' THEN
    RETURN QUERY SELECT 'revoked'::TEXT, v_share.id, v_share.storage_path, v_share.encrypted_file_size, v_share.download_count, v_share.max_downloads, v_share.expires_at, v_share.status;
    RETURN;
  END IF;

  IF v_share.status = 'pending' THEN
    RETURN QUERY SELECT 'pending'::TEXT, v_share.id, v_share.storage_path, v_share.encrypted_file_size, v_share.download_count, v_share.max_downloads, v_share.expires_at, v_share.status;
    RETURN;
  END IF;

  IF v_share.status = 'expired' OR v_share.expires_at <= NOW() THEN
    UPDATE public.shares SET status = 'expired' WHERE id = v_share.id;
    RETURN QUERY SELECT 'expired'::TEXT, v_share.id, v_share.storage_path, v_share.encrypted_file_size, v_share.download_count, v_share.max_downloads, v_share.expires_at, 'expired'::TEXT;
    RETURN;
  END IF;

  IF v_share.status = 'exhausted' OR (v_share.max_downloads IS NOT NULL AND v_share.download_count >= v_share.max_downloads) THEN
    UPDATE public.shares SET status = 'exhausted' WHERE id = v_share.id;
    RETURN QUERY SELECT 'exhausted'::TEXT, v_share.id, v_share.storage_path, v_share.encrypted_file_size, v_share.download_count, v_share.max_downloads, v_share.expires_at, 'exhausted'::TEXT;
    RETURN;
  END IF;

  v_next_count := v_share.download_count + 1;
  v_next_status := CASE
    WHEN v_share.max_downloads IS NOT NULL AND v_next_count >= v_share.max_downloads THEN 'exhausted'
    ELSE 'active'
  END;

  UPDATE public.shares
  SET download_count = v_next_count,
      status = v_next_status
  WHERE id = v_share.id;

  RETURN QUERY SELECT
    'authorized'::TEXT,
    v_share.id,
    v_share.storage_path,
    v_share.encrypted_file_size,
    v_next_count,
    v_share.max_downloads,
    v_share.expires_at,
    v_next_status;
END;
$$;

REVOKE ALL ON FUNCTION public.authorize_share_download(TEXT) FROM PUBLIC, anon, authenticated;

-- 5. Create Private Storage Bucket (encrypted-files)
-- Safe to run once; ensures bucket is private with a 50 MB object cap (Supabase Free tier).
INSERT INTO storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
VALUES (
  'encrypted-files',
  'encrypted-files',
  false,
  52428800,
  ARRAY['application/octet-stream']
)
ON CONFLICT (id) DO UPDATE
SET public = false,
    file_size_limit = EXCLUDED.file_size_limit,
    allowed_mime_types = EXCLUDED.allowed_mime_types;
