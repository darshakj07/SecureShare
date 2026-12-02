# SecureShare System Architecture

## High-Level Data Flow

```text
+-----------------------------------+          +------------------------------------+
|        Sender Browser             |          |        Recipient Browser           |
|  1. Generate 256-bit AES-GCM Key  |          |  1. Open /share/:token             |
|  2. Generate 256-bit Share Token  |          |  2. GET /api/shares/:token         |
|  3. Encrypt chunks + metadata     |          |  3. Enter SSK1.* secret key        |
|  4. POST /api/shares/init         |          |  4. Verify checksum & decrypt meta |
|  5. PUT ciphertext -> Signed URL  |          |  5. POST /api/shares/:token/dl     |
|  6. POST /api/shares/:t/complete  |          |  6. GET ciphertext -> Signed URL   |
|  7. Share URL & Key separately    |          |  7. Verify GCM tags & decrypt file |
+-----------------+-----------------+          +------------------+-----------------+
                  |                                               |
                  |  HTTPS (No keys, no plaintext)                |
                  v                                               v
        +---------------------------------------------------------------+
        |               Express + TypeScript Backend (Render)           |
        |  Helmet • CORS Allowlist • Rate Limit • Zod Strict Validation |
        |  SHA-256 Token Hashing • Cleanup Scheduler • Sanitized Logs   |
        +-------------------------------+-------------------------------+
                                        |
                    +-------------------+-------------------+
                    v                                       v
      +---------------------------+           +----------------------------+
      |   Supabase PostgreSQL     |           |      Supabase Storage      |
      |  public.shares (RLS ON)   |           |  Bucket: encrypted-files   |
      |  Atomic RPC download lock |           |  Private • Signed URLs     |
      +---------------------------+           +----------------------------+
```

---

## Monorepo Module Boundaries

- **`client/src/crypto/`** — Pure, UI-independent cryptographic engine (`keyGenerator`, `keyEncoding`, `fileFormat`, `metadataEncryption`, `encryptFile`, `decryptFile`).
- **`client/src/services/`** — Typed Axios client (`api.ts`) and sender/recipient workflow orchestration (`shareWorkflow.ts`).
- **`client/src/pages/`** — Route-level lazy-loaded pages (`LandingPage`, `UploadPage`, `ShareSuccessPage`, `RecipientDownloadPage`, `SecurityPage`, `LegalPage`, `NotFoundPage`).
- **`server/src/services/`** — `ShareService` business logic decoupled from `ShareRepository` (`SupabaseShareRepository`) and `StorageService` (`SupabaseStorageService`) interfaces for clean testability.
- **`server/src/jobs/`** — Background cleanup job removing expired/revoked/abandoned encrypted blobs and database records.
- **`server/supabase/migrations/`** — Version-controlled PostgreSQL schema, RLS, atomic RPC, and private storage bucket definitions.
