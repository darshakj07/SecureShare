# SecureShare — Share Anything. Reveal Nothing.

SecureShare is a privacy-focused, end-to-end encrypted file-sharing platform. Every file and its metadata (filename and MIME type) are encrypted locally inside the user's browser using the native **Web Crypto API (AES-256-GCM)** before a single encrypted byte is uploaded to private **Supabase Storage**.

The backend never receives plaintext documents or secret decryption keys.

---

## Core Architecture

- **Frontend (`client/`)**: React 18, Vite, TypeScript (strict), Tailwind CSS, Framer Motion, GSAP, React Router DOM, React Hook Form, Zod, Axios, Lucide React, `qrcode.react`.
- **Browser Cryptography (`client/src/crypto/`)**: Modular Web Crypto API AES-256-GCM chunked encryption with per-file random 256-bit keys, random 8-byte nonce prefixes, deterministic 96-bit chunk IVs, AAD binding (`fileId`, `version`, `chunkIndex`, `chunkCount`), encrypted metadata envelopes, and versioned SHA-256 checksummed secret keys (`SSK1.*`).
- **Backend (`server/`)**: Node.js, Express, TypeScript (strict), Supabase SDK, Zod strict validation, Helmet, CORS allowlist, Express Rate Limit.
- **Database & Storage**: Supabase PostgreSQL (`shares` table with Row Level Security enabled + atomic `authorize_share_download` RPC) and private Supabase Storage bucket (`encrypted-files`) using short-lived signed upload/download URLs.

---

## Quick Start (Local Development)

### Prerequisites

- Node.js `>= 20` (tested on Node `v22.17.0`)
- A [Supabase](https://supabase.com) project (Free tier works out of the box)

### 1. Configure Supabase Database & Private Bucket

Follow [docs/SUPABASE_SETUP.md](docs/SUPABASE_SETUP.md) and run `server/supabase/migrations/001_create_shares.sql` in the Supabase SQL Editor.

### 2. Configure Environment Variables

Copy the templates (never commit `.env` files):

```bash
cp server/.env.example server/.env
cp client/.env.example client/.env
```

Fill in your Supabase project credentials in `server/.env`:
- `SUPABASE_URL`
- `SUPABASE_SECRET_KEY` (service role / secret key — backend only, NEVER put in `client/.env`)
- `SUPABASE_BUCKET=encrypted-files`

### 3. Install Dependencies

```bash
npm run install:all
```

### 4. Run Development Servers

In two terminals:

```bash
npm run dev:server   # Starts Express API on http://localhost:5000
npm run dev:client   # Starts Vite React UI on http://localhost:5173
```

### 5. Run Tests & Production Builds

```bash
npm test             # Runs all Vitest frontend, crypto, backend & security tests
npm run build        # Typechecks and builds both server and client
```

---

## Documentation

- [Security Architecture & Threat Model](docs/SECURITY.md)
- [Supabase Database & Storage Setup](docs/SUPABASE_SETUP.md)
- [REST API Documentation](docs/API_DOCUMENTATION.md)
- [System Architecture](docs/ARCHITECTURE.md)
- [Production Deployment Guide (Vercel + Render + Supabase)](docs/DEPLOYMENT.md)
