# SecureShare Security Architecture & Threat Model

## 1. Cryptographic Design

SecureShare implements client-side authenticated encryption exclusively via the browser's native **Web Crypto API** (`window.crypto.subtle` and `window.crypto.getRandomValues`). No custom cryptographic algorithms are used, and `Math.random()` is never used for security-sensitive material.

### Key & Nonce Generation (`client/src/crypto/keyGenerator.ts`)

- **File Key**: Fresh 256-bit AES-GCM key generated per file (`generateEncryptionKey()`). Keys are never reused across files.
- **Nonce Prefix**: Fresh 8-byte (64-bit) cryptographically random prefix per file (`generateFileNoncePrefix()`).
- **File ID**: Fresh 16-byte (128-bit) random identifier bound into Additional Authenticated Data (`generateFileId()`).
- **Share Token**: Fresh 256-bit (32-byte) URL-safe Base64URL token (`generateShareToken()`).

### Chunked AES-256-GCM Container (`client/src/crypto/fileFormat.ts`, `encryptFile.ts`, `decryptFile.ts`)

- **Chunk IV construction**: `IV = noncePrefix (8 bytes) || uint32BE(chunkIndex) (4 bytes)` = 96-bit IV.
- **Chunk count cap**: Enforced at `<= 1,000,000` chunks (strictly below `0xFFFFFFFF`), guaranteeing chunk IV counters can never wrap or collide.
- **Chunk AAD**: `"SSCHK" || version (1) || fileId (16) || chunkIndex (4) || chunkCount (4)` (30 bytes). Prevents chunk reordering, chunk deletion, truncation, cross-file splicing, and version downgrade attacks.
- **Trailing-byte rejection**: Decryption verifies that cursor reaches exact container EOF after `chunkCount` chunks.
- **Metadata Encryption (`metadataEncryption.ts`)**: Encrypts `{ name, type, size, lastModified }` using reserved IV `noncePrefix || 0xFFFFFFFF` and AAD `"SSMETA" || version || fileId`.

### Versioned Secret Key Encoding (`client/src/crypto/keyEncoding.ts`)

- Format: `SSK1.<base64url(0x01 || 32-byte rawKey || sha256(0x01 || rawKey)[0..4])>`
- Validates prefix, exact decoded length (37 bytes), canonical Base64URL encoding, version byte, and constant-time 4-byte SHA-256 checksum before importing the key as non-extractable (`extractable: false`) on the recipient side.

---

## 2. Backend & Storage Security Controls

- **Zero-Key Backend**: Zod `.strict()` schema on `POST /api/shares/init` rejects unexpected properties such as `secretKey` or `encryptionKey`.
- **Hashed Tokens at Rest**: PostgreSQL stores only `SHA-256(token)` (`token_hash`) and `SHA-256(revocationToken)` (`revocation_token_hash`). Raw tokens are never stored or logged.
- **IDOR Protection**: Finalizing (`POST /api/shares/:token/complete`) and revoking (`DELETE /api/shares/:token`) require `X-Revocation-Token`, verified with `crypto.timingSafeEqual`.
- **Uniform Error Responses**: Unknown, unfinalized, or revoked tokens return uniform `404 SHARE_NOT_FOUND` to prevent token enumeration.
- **Atomic Download Limits**: Enforced via PostgreSQL `FOR UPDATE` row lock inside `public.authorize_share_download(p_token_hash)` RPC — concurrent requests cannot bypass `max_downloads`.
- **Active Expiration Enforcement**: Checked on every `GET` and `POST /download` request; never relies solely on background cleanup.
- **Private Storage (`encrypted-files`)**: `public = false`, `allowed_mime_types = ['application/octet-stream']`, short-lived signed URLs issued only by the validated backend.
- **Row Level Security (RLS)**: Enabled on `public.shares` with zero policies for `anon` or `authenticated` roles.
- **Sanitized Logging**: Share URL tokens are stripped (`[REDACTED_TOKEN]`) before writing structured logs.

---

## 3. Honest Threat Model & Known Limitations

| Asset / Metadata | Protected from Server & Storage? | Notes |
| --- | --- | --- |
| Original file contents | **Yes** | Encrypted locally with AES-256-GCM before upload |
| Original filename & MIME type | **Yes** | Encrypted inside `encrypted_metadata` |
| Secret decryption key | **Yes** | Never sent in HTTP requests, URLs, or logs |
| Encrypted blob size | **No** | Visible to API, PostgreSQL, and Supabase Storage |
| Upload/download timestamps & IP | **No** | Visible to hosting proxies, rate limiters, and CDN |
| Compromised client device/browser | **No** | Malware or malicious extensions can read plaintext locally |
| Compromised frontend delivery | **No** | Web E2EE depends on unmodified HTTPS JS bundles |

### Key Recovery

Because the server never receives or stores decryption keys, **lost secret keys cannot be recovered**.

---

## 4. Incident Response Considerations

1. **Suspected `SUPABASE_SECRET_KEY` exposure**: Immediately rotate the Supabase secret/service-role key in the Supabase Dashboard, update Render environment variables, and audit access logs. Because stored objects are AES-256-GCM encrypted with client-held keys, database/storage compromise alone does not expose plaintext file contents.
2. **Suspected compromised share link**: If the uploader still holds the revocation token, call `DELETE /api/shares/:token`; otherwise delete the row/object from Supabase directly.
3. **Production cryptographic review**: While automated unit and security tests verify encryption, integrity, tampering detection, and concurrency controls, conduct an independent third-party security audit before handling regulated high-sensitivity workloads.
