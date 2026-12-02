# SecureShare Production Deployment Guide

SecureShare is designed for automated GitHub-driven deployment across **Vercel** (frontend), **Render** (backend API), and **Supabase** (PostgreSQL + private Storage).

---

## 1. Push Repository to GitHub

1. Create a new private or public repository on GitHub (do **not** initialize with README).
2. Verify no `.env` files are tracked:
   ```bash
   git status
   git log --oneline
   ```
3. Add your remote and push `main`:
   ```bash
   git remote add origin https://github.com/<your-username>/secureshare.git
   git push -u origin main
   ```

---

## 2. Provision Supabase (Database + Private Storage)

1. Create a Supabase project and run `server/supabase/migrations/001_create_shares.sql` in the SQL Editor (full steps in [SUPABASE_SETUP.md](SUPABASE_SETUP.md)).
2. Confirm `public.shares` has RLS enabled and bucket `encrypted-files` is **Private**.

---

## 3. Deploy Backend API on Render

This repository includes `render.yaml` at the root for Blueprint deployment, or you can configure a Render Web Service manually:

- **Root Directory**: `server`
- **Build Command**: `npm ci && npm run build`
- **Start Command**: `npm start`
- **Health Check Path**: `/api/health`

### Required Render Environment Variables

| Variable | Example / Description |
| --- | --- |
| `NODE_ENV` | `production` |
| `PORT` | `5000` (or Render-assigned `PORT`) |
| `TRUST_PROXY` | `1` |
| `CORS_ORIGINS` | `https://secureshare.yourdomain.com` (exact origin, comma-separated if multiple) |
| `FRONTEND_URL` | `https://secureshare.yourdomain.com` |
| `SUPABASE_URL` | `https://<project-ref>.supabase.co` |
| `SUPABASE_SECRET_KEY` | Supabase Service Role / Secret Key (**keep secret!**) |
| `SUPABASE_BUCKET` | `encrypted-files` |
| `SIGNED_DOWNLOAD_TTL_SECONDS` | `120` |
| `MAX_FILE_SIZE_BYTES` | `47185920` (45 MiB for Free tier) |
| `MAX_ENCRYPTED_FILE_SIZE_BYTES` | `52428800` (50 MiB for Free tier) |
| `CLEANUP_INTERVAL_MS` | `900000` |

Verify deployment by visiting `https://<your-render-service>.onrender.com/api/health` — it should return `{"service":"secureshare-api","status":"ok","database":"connected",...}`.

---

## 4. Deploy Frontend on Vercel

1. Import your GitHub repository into [Vercel](https://vercel.com).
2. Set **Root Directory** to `client`.
3. Vercel automatically detects Vite (`npm run build`, output directory `dist`) and applies `client/vercel.json` (SPA fallback rewrites + security headers including `Strict-Transport-Security`, `X-Frame-Options: DENY`, `Referrer-Policy: no-referrer`).

### Required Vercel Environment Variables

| Variable | Example / Description |
| --- | --- |
| `VITE_API_BASE_URL` | `https://<your-render-service>.onrender.com/api` |
| `VITE_APP_URL` | `https://secureshare.yourdomain.com` |
| `VITE_MAX_FILE_SIZE_BYTES` | `47185920` |

---

## 5. Custom Domain, HTTPS & Production CORS

1. Attach your custom domain (e.g., `secureshare.yourdomain.com`) in Vercel and optional API subdomain (`api.secureshare.yourdomain.com`) in Render. Both automatically issue TLS certificates (HTTPS is mandatory for the browser Web Crypto API).
2. Update `CORS_ORIGINS` and `FRONTEND_URL` on Render to your final HTTPS frontend origin (no trailing slash).
3. In Supabase Storage settings, ensure no public access is enabled; signed URLs already support browser CORS `PUT`/`GET` transfers over HTTPS.

---

## 6. Post-Deployment Verification Checklist

- [ ] `GET /api/health` returns `200 OK` with `"database": "connected"`.
- [ ] Upload a real test file from the deployed Vercel URL; inspect DevTools Network tab to verify zero plaintext and zero `SSK1.` keys in API requests.
- [ ] Open the generated `/share/:token` link in a separate browser or incognito window, enter the secret key, and confirm the decrypted file matches the original byte-for-byte.
- [ ] Confirm entering an incorrect key fails safely in the browser.
- [ ] Confirm a 1-download share rejects a second download with `410 DOWNLOAD_LIMIT_REACHED`.
