export const ENCRYPTION_MAGIC = new Uint8Array([0x53, 0x53, 0x45, 0x4e, 0x43]); // "SSENC"
export const CHUNK_AAD_PREFIX = new Uint8Array([0x53, 0x53, 0x43, 0x48, 0x4b]); // "SSCHK"
export const META_AAD_PREFIX = new Uint8Array([0x53, 0x53, 0x4d, 0x45, 0x54, 0x41]); // "SSMETA"

export const ENCRYPTION_VERSION = 1;
export const KEY_FORMAT_VERSION = 1;
export const KEY_PREFIX = 'SSK1.';

export const HEADER_SIZE_BYTES = 39;
export const FILE_ID_BYTES = 16;
export const NONCE_PREFIX_BYTES = 8;
export const IV_BYTES = 12;
export const AES_KEY_BYTES = 32;
export const SHARE_TOKEN_BYTES = 32;
export const GCM_TAG_BYTES = 16;
export const KEY_CHECKSUM_BYTES = 4;

/** Reserved 32-bit counter used exclusively for metadata IVs so chunk IVs can never collide. */
export const METADATA_COUNTER = 0xffffffff;

/** Conservative 1 MiB plaintext chunk size compatible with browser memory and Supabase uploads. */
export const DEFAULT_CHUNK_SIZE = 1024 * 1024;
export const MIN_CHUNK_SIZE = 16 * 1024;
export const MAX_CHUNK_SIZE = 16 * 1024 * 1024;

/** Hard cap strictly below METADATA_COUNTER to guarantee zero IV reuse. */
export const MAX_CHUNK_COUNT = 1_000_000;

/** Default client-side max plaintext file size (45 MiB, leaving headroom within Supabase Free 50 MB limit). */
export const DEFAULT_MAX_FILE_SIZE_BYTES = Number(
  import.meta.env?.VITE_MAX_FILE_SIZE_BYTES || 47_185_920
);
