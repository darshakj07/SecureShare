import { describe, expect, it } from 'vitest';
import {
  decodeSecretKey,
  decryptFile,
  decryptMetadata,
  encodeSecretKey,
  encryptFile,
  encryptMetadata,
  generateEncryptionKey,
  generateFileId,
  generateFileNoncePrefix,
  generateShareToken,
  readBlobAsUint8Array,
  verifyEncryptedFile,
} from './index';

describe('SecureShare Modular Web Crypto Engine (AES-256-GCM)', () => {
  it('generates unique 256-bit keys and 256-bit URL-safe sharing tokens', async () => {
    const keyA = await generateEncryptionKey();
    const keyB = await generateEncryptionKey();
    const encodedA = await encodeSecretKey(keyA);
    const encodedB = await encodeSecretKey(keyB);

    expect(encodedA).toMatch(/^SSK1\.[A-Za-z0-9\-_]+$/);
    expect(encodedA).not.toBe(encodedB);

    const decodedA = await decodeSecretKey(encodedA);
    expect(decodedA.algorithm.name).toBe('AES-GCM');
    expect(decodedA.extractable).toBe(false);

    const tokenA = generateShareToken();
    const tokenB = generateShareToken();
    expect(tokenA).toMatch(/^[A-Za-z0-9\-_]{43}$/); // 32 bytes Base64URL without padding
    expect(tokenA).not.toBe(tokenB);
  });

  it('rejects malformed keys and single-character typos via SHA-256 checksum', async () => {
    const key = await generateEncryptionKey();
    const encoded = await encodeSecretKey(key);

    await expect(decodeSecretKey('INVALID_KEY')).rejects.toMatchObject({
      code: 'INVALID_KEY_FORMAT',
    });

    const lastChar = encoded.slice(-1);
    const tampered = encoded.slice(0, -1) + (lastChar === 'A' ? 'B' : 'A');
    await expect(decodeSecretKey(tampered)).rejects.toMatchObject({
      code: 'INVALID_KEY_CHECKSUM',
    });
  });

  it('encrypts and decrypts file metadata with AAD binding and rejects wrong key or fileId', async () => {
    const key = await generateEncryptionKey();
    const wrongKey = await generateEncryptionKey();
    const noncePrefix = generateFileNoncePrefix();
    const fileId = generateFileId();

    const originalMeta = {
      name: 'quarterly-financial-audit.pdf',
      type: 'application/pdf',
      size: 51200,
      lastModified: 1735689600000,
    };

    const encrypted = await encryptMetadata(originalMeta, key, noncePrefix, fileId);
    expect(encrypted).not.toContain('quarterly-financial-audit.pdf');

    const decrypted = await decryptMetadata(encrypted, key, noncePrefix, fileId);
    expect(decrypted).toEqual(originalMeta);

    await expect(
      decryptMetadata(encrypted, wrongKey, noncePrefix, fileId)
    ).rejects.toMatchObject({ code: 'AUTHENTICATION_FAILED' });

    await expect(
      decryptMetadata(encrypted, key, noncePrefix, generateFileId())
    ).rejects.toMatchObject({ code: 'AUTHENTICATION_FAILED' });
  });

  it('performs chunked encryption, full tag verification, and bit-exact decryption', async () => {
    const key = await generateEncryptionKey();
    const payload = new Uint8Array(50 * 1024);
    for (let i = 0; i < payload.length; i++) {
      payload[i] = (i * 31 + 17) & 0xff;
    }

    const progressUpdates: number[] = [];
    const encrypted = await encryptFile(payload, key, {
      chunkSize: 16 * 1024,
      metadata: {
        name: 'multi-chunk.bin',
        type: 'application/octet-stream',
        size: payload.byteLength,
        lastModified: 1700000000000,
      },
      onProgress: (p) => progressUpdates.push(p.percent),
    });

    expect(encrypted.chunkCount).toBe(4);
    expect(progressUpdates).toEqual([25, 50, 75, 100]);

    const verification = await verifyEncryptedFile(encrypted.encryptedBlob, key, {
      expectedFileIdHex: encrypted.fileIdHex,
      expectedNoncePrefixB64: encrypted.noncePrefixB64,
    });
    expect(verification.valid).toBe(true);

    const { decryptedBlob } = await decryptFile(encrypted.encryptedBlob, key, {
      expectedFileIdHex: encrypted.fileIdHex,
      expectedNoncePrefixB64: encrypted.noncePrefixB64,
    });
    const decryptedBytes = await readBlobAsUint8Array(decryptedBlob);
    expect(decryptedBytes).toEqual(payload);
  });

  it('handles zero-byte files cleanly', async () => {
    const key = await generateEncryptionKey();
    const encrypted = await encryptFile(new Uint8Array(0), key, {
      metadata: { name: 'empty.txt', type: 'text/plain', size: 0, lastModified: 1 },
    });

    expect(encrypted.chunkCount).toBe(1);
    const { decryptedBlob } = await decryptFile(encrypted.encryptedBlob, key);
    expect(decryptedBlob.size).toBe(0);
  });

  it('fails safely with a valid-format wrong key', async () => {
    const rightKey = await generateEncryptionKey();
    const wrongKey = await generateEncryptionKey();
    const data = new TextEncoder().encode('Confidential board resolution');

    const encrypted = await encryptFile(data, rightKey);
    await expect(decryptFile(encrypted.encryptedBlob, wrongKey)).rejects.toMatchObject({
      code: 'AUTHENTICATION_FAILED',
    });

    const verification = await verifyEncryptedFile(encrypted.encryptedBlob, wrongKey);
    expect(verification.valid).toBe(false);
    expect(verification.errorCode).toBe('AUTHENTICATION_FAILED');
  });

  it('detects single-bit ciphertext tampering, truncation, and trailing bytes', async () => {
    const key = await generateEncryptionKey();
    const data = new TextEncoder().encode('Integrity-critical ledger document');
    const encrypted = await encryptFile(data, key);
    const originalCipher = await readBlobAsUint8Array(encrypted.encryptedBlob);

    // 1. Flip a single bit in ciphertext
    const tampered = originalCipher.slice();
    const flipIdx = tampered.length - 5;
    tampered[flipIdx] = (tampered[flipIdx] ?? 0) ^ 0x01;
    await expect(decryptFile(tampered, key)).rejects.toMatchObject({
      code: 'AUTHENTICATION_FAILED',
    });

    // 2. Truncate ciphertext
    const truncated = originalCipher.slice(0, originalCipher.length - 4);
    await expect(decryptFile(truncated, key)).rejects.toMatchObject({
      code: 'CORRUPTED_CIPHERTEXT',
    });

    // 3. Append trailing garbage byte
    const withTrailing = new Uint8Array(originalCipher.length + 1);
    withTrailing.set(originalCipher, 0);
    withTrailing[originalCipher.length] = 0x42;
    await expect(decryptFile(withTrailing, key)).rejects.toMatchObject({
      code: 'CORRUPTED_CIPHERTEXT',
    });
  });

  it('detects chunk reordering attack via AAD chunkIndex binding', async () => {
    const key = await generateEncryptionKey();
    const payload = new Uint8Array(32 * 1024);
    payload.fill(0x11, 0, 16 * 1024);
    payload.fill(0x22, 16 * 1024, 32 * 1024);

    const encrypted = await encryptFile(payload, key, { chunkSize: 16 * 1024 });
    const cipherBytes = await readBlobAsUint8Array(encrypted.encryptedBlob);

    const headerLen = 39;
    const framedChunkLen = 4 + 16 * 1024 + 16;
    const chunk0 = cipherBytes.slice(headerLen, headerLen + framedChunkLen);
    const chunk1 = cipherBytes.slice(headerLen + framedChunkLen, headerLen + framedChunkLen * 2);

    const swapped = new Uint8Array(cipherBytes.length);
    swapped.set(cipherBytes.slice(0, headerLen), 0);
    swapped.set(chunk1, headerLen);
    swapped.set(chunk0, headerLen + framedChunkLen);

    await expect(decryptFile(swapped, key)).rejects.toMatchObject({
      code: 'AUTHENTICATION_FAILED',
    });
  });

  it('rejects mismatched fileId or noncePrefix against container header', async () => {
    const key = await generateEncryptionKey();
    const encrypted = await encryptFile(new TextEncoder().encode('hello'), key);

    await expect(
      decryptFile(encrypted.encryptedBlob, key, {
        expectedFileIdHex: '00'.repeat(16),
      })
    ).rejects.toMatchObject({ code: 'METADATA_MISMATCH' });
  });

  it('supports aborting encryption via AbortSignal', async () => {
    const key = await generateEncryptionKey();
    const controller = new AbortController();
    controller.abort();

    await expect(
      encryptFile(new Uint8Array(1024), key, { signal: controller.signal })
    ).rejects.toMatchObject({ code: 'ABORTED' });
  });
});
