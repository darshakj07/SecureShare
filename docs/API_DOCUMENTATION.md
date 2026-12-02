# SecureShare REST API Documentation

Base URL:
- Local development: `http://localhost:5000/api`
- Production: `https://<your-render-api-domain>/api`

All responses set `Cache-Control: no-store`. Secret decryption keys are **never** accepted, transmitted, stored, or logged by any endpoint.

---

## Endpoints

### 1. Health Check

`GET /api/health`

Verifies API availability and Supabase PostgreSQL connectivity.

**Response `200 OK`:**
```json
{
  "service": "secureshare-api",
  "status": "ok",
  "database": "connected",
  "timestamp": "2026-12-02T16:30:00.000Z"
}
```

---

### 2. Initialize Encrypted Share

`POST /api/shares/init`

Creates a `pending` share record using only the SHA-256 hash of `token`, and returns a signed upload URL for the private `encrypted-files` bucket plus a one-time `revocationToken`.

Uses strict schema validation — unexpected fields (including `secretKey`) return `400 VALIDATION_ERROR`.

**Request Body:**
```json
{
  "token": "<43+ char Base64URL 256-bit random token>",
  "fileId": "<32-char lowercase hex 16-byte file ID>",
  "encryptedMetadata": "<Base64URL AES-256-GCM encrypted metadata>",
  "encryptionVersion": 1,
  "noncePrefix": "<Base64URL 8-byte nonce prefix>",
  "chunkSize": 1048576,
  "chunkCount": 4,
  "encryptedFileSize": 3912040,
  "expiresInSeconds": 86400,
  "maxDownloads": 5
}
```

**Response `201 Created`:**
```json
{
  "revocationToken": "<256-bit Base64URL revocation token>",
  "uploadUrl": "<short-lived Supabase signed upload URL>",
  "uploadToken": "<signed upload token>",
  "uploadHeaders": {
    "Content-Type": "application/octet-stream",
    "x-upsert": "false"
  },
  "expiresAt": "2026-12-03T16:30:00.000Z",
  "maxDownloads": 5
}
```

---

### 3. Complete Encrypted Upload

`POST /api/shares/:token/complete`

**Headers:** `X-Revocation-Token: <revocationToken>`

Verifies authorization, confirms the encrypted object exists in Supabase Storage and matches `encryptedFileSize`, and transitions the share to `active`.

**Response `200 OK`:**
```json
{
  "status": "active",
  "expiresAt": "2026-12-03T16:30:00.000Z",
  "maxDownloads": 5,
  "downloadCount": 0
}
```

**Error Codes:** `401 UNAUTHORIZED`, `404 SHARE_NOT_FOUND`, `400 UPLOAD_INCOMPLETE`, `400 SIZE_MISMATCH`, `410 SHARE_EXPIRED`.

---

### 4. Fetch Safe Share Metadata

`GET /api/shares/:token`

Returns safe encrypted metadata and quota information for the recipient download screen. Never returns `storage_path`, `token_hash`, or `revocation_token_hash`.

**Response `200 OK`:**
```json
{
  "status": "active",
  "fileId": "a1b2c3d4...",
  "encryptedMetadata": "...",
  "encryptionVersion": 1,
  "noncePrefix": "...",
  "chunkSize": 1048576,
  "chunkCount": 4,
  "encryptedFileSize": 3912040,
  "createdAt": "2026-12-02T16:30:00.000Z",
  "expiresAt": "2026-12-03T16:30:00.000Z",
  "maxDownloads": 5,
  "downloadCount": 0,
  "remainingDownloads": 5
}
```

**Error Codes:** `404 SHARE_NOT_FOUND` (uniform for unknown/pending/revoked), `410 SHARE_EXPIRED`, `410 DOWNLOAD_LIMIT_REACHED`.

---

### 5. Authorize Encrypted Download

`POST /api/shares/:token/download`

Atomically verifies status, expiration, and download quota via PostgreSQL `authorize_share_download` RPC, increments `download_count`, and issues a short-lived signed download URL (`120s` default).

**Response `200 OK`:**
```json
{
  "downloadUrl": "<short-lived Supabase signed download URL>",
  "expiresInSeconds": 120,
  "downloadCount": 1,
  "remainingDownloads": 4,
  "encryptedFileSize": 3912040
}
```

**Error Codes:** `404 SHARE_NOT_FOUND`, `410 SHARE_EXPIRED`, `410 DOWNLOAD_LIMIT_REACHED`, `429 DOWNLOAD_RATE_LIMIT_EXCEEDED`.

---

### 6. Revoke Share

`DELETE /api/shares/:token`

**Headers:** `X-Revocation-Token: <revocationToken>`

Immediately deletes the encrypted object from private Supabase Storage and marks the share `revoked`.

**Response `200 OK`:**
```json
{
  "status": "revoked"
}
```
