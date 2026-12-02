-- ============================================================================
-- SecureShare — Supabase PostgreSQL Schema & Private Storage Setup
-- Migration: 001_create_shares.sql
-- Verified against live public.shares schema (encryption_version TEXT = 'v1').
-- Safe to run idempotently in Supabase SQL Editor.
-- ============================================================================

-- 1. Create shares table if not already present
CREATE TABLE IF NOT EXISTS public.shares (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  token_hash TEXT NOT NULL UNIQUE,
  storage_path TEXT NOT NULL UNIQUE,
  encrypted_metadata TEXT,
  encryption_version TEXT NOT NULL DEFAULT 'v1',
  nonce_prefix TEXT NOT NULL,
  encrypted_file_size BIGINT NOT NULL CHECK (encrypted_file_size > 0),
  chunk_size INTEGER CHECK (chunk_size IS NULL OR (chunk_size >= 16384 AND chunk_size <= 16777216)),
  chunk_count INTEGER CHECK (chunk_count IS NULL OR (chunk_count >= 1 AND chunk_count <= 1000000)),
  max_downloads INTEGER NULL DEFAULT 5 CHECK (max_downloads IS NULL OR max_downloads >= 1),
  download_count INTEGER NOT NULL DEFAULT 0 CHECK (download_count >= 0),
  expires_at TIMESTAMPTZ NOT NULL,
  status TEXT NOT NULL DEFAULT 'pending',
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 2. Indexes for fast hashed token lookup and expiration cleanup
CREATE UNIQUE INDEX IF NOT EXISTS idx_shares_token_hash ON public.shares (token_hash);
CREATE INDEX IF NOT EXISTS idx_shares_expires_at ON public.shares (expires_at);
CREATE INDEX IF NOT EXISTS idx_shares_status_expires ON public.shares (status, expires_at);

-- 3. Enable Row Level Security (RLS) with ZERO public/anon policies,
-- and explicitly grant privileges strictly to service_role (used by backend secret key).
ALTER TABLE public.shares ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON TABLE public.shares FROM PUBLIC, anon, authenticated;
GRANT USAGE ON SCHEMA public TO service_role;
GRANT SELECT, INSERT, UPDATE, DELETE ON TABLE public.shares TO service_role;

-- 4. Atomic download-limit authorization RPC (FOR UPDATE row lock)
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
GRANT EXECUTE ON FUNCTION public.authorize_share_download(TEXT) TO service_role;

-- 5. Ensure encrypted-files bucket stays private with 50 MB object limit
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
