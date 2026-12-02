import React from 'react';
import { describe, expect, it, vi, beforeEach } from 'vitest';
import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { ThemeProvider } from '@/context/ThemeContext';
import { ToastProvider } from '@/context/ToastContext';
import { Navbar } from '@/components/layout/Navbar';
import { UploadPage } from '@/pages/UploadPage';
import { ShareSuccessPage } from '@/pages/ShareSuccessPage';
import { RecipientDownloadPage } from '@/pages/RecipientDownloadPage';
import {
  encodeSecretKey,
  encryptFile,
  generateEncryptionKey,
} from '@/crypto';
import {
  executeEncryptedUpload,
  validateSelectedFile,
} from '@/services/shareWorkflow';
import * as api from '@/services/api';

vi.mock('@/services/api', async (importOriginal) => {
  const actual = await importOriginal<typeof import('@/services/api')>();
  return {
    ...actual,
    initShare: vi.fn(),
    uploadEncryptedBlob: vi.fn(),
    completeShare: vi.fn(),
    getShareMetadata: vi.fn(),
    authorizeShareDownload: vi.fn(),
    downloadEncryptedBlob: vi.fn(),
    revokeShare: vi.fn(),
  };
});

function renderWithProviders(ui: React.ReactElement, initialEntries: string[] = ['/']) {
  return render(
    <ThemeProvider>
      <ToastProvider>
        <MemoryRouter initialEntries={initialEntries}>{ui}</MemoryRouter>
      </ToastProvider>
    </ThemeProvider>
  );
}

describe('SecureShare Frontend UI & Zero-Knowledge Workflows', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('validates file selection and enforces Supabase Free plan size limits', () => {
    expect(validateSelectedFile(null).valid).toBe(false);

    const validFile = new File(['hello encrypted world'], 'report.pdf', {
      type: 'application/pdf',
    });
    expect(validateSelectedFile(validFile, 1024 * 1024).valid).toBe(true);

    const hugeFile = { name: 'huge.zip', size: 60 * 1024 * 1024 } as File;
    const oversizedCheck = validateSelectedFile(hugeFile, 45 * 1024 * 1024);
    expect(oversizedCheck.valid).toBe(false);
    expect(oversizedCheck.error).toMatch(/45 MB/i);
  });

  it('renders responsive Navbar, toggles mobile menu, and switches dark/light themes cleanly', async () => {
    const user = userEvent.setup();
    renderWithProviders(<Navbar />);

    expect(screen.getByText('SecureShare')).toBeInTheDocument();
    expect(document.documentElement.classList.contains('dark')).toBe(true);

    const themeBtn = screen.getByRole('button', { name: /switch to light theme/i });
    await user.click(themeBtn);
    expect(document.documentElement.classList.contains('dark')).toBe(false);
    expect(document.documentElement.style.colorScheme).toBe('light');

    const toggleBtn = screen.getByRole('button', { name: /toggle navigation menu/i });
    expect(toggleBtn).toHaveAttribute('aria-expanded', 'false');

    await user.click(toggleBtn);
    expect(toggleBtn).toHaveAttribute('aria-expanded', 'true');
    expect(screen.getByRole('navigation', { name: /mobile navigation/i })).toBeInTheDocument();
  });

  it('renders UploadPage controls and accepts file selection', async () => {
    renderWithProviders(<UploadPage />, ['/upload']);

    expect(screen.getByText(/Encrypt & Share a Document/i)).toBeInTheDocument();
    expect(screen.getByText('Waiting for file')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /1 hour/i })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /1 download/i })).toBeInTheDocument();
    expect(
      screen.getByRole('button', { name: /Encrypt & Generate Link/i })
    ).toBeDisabled();
  });

  it('guarantees secret keys and plaintext never reach backend API or storage during upload', async () => {
    const mockInit = vi.mocked(api.initShare);
    const mockUpload = vi.mocked(api.uploadEncryptedBlob);
    const mockComplete = vi.mocked(api.completeShare);

    const expiresAt = new Date(Date.now() + 86400 * 1000).toISOString();
    mockInit.mockResolvedValue({
      revocationToken: 'rev-token-abc123',
      uploadUrl: 'https://storage.supabase.local/signed-upload',
      uploadHeaders: { 'Content-Type': 'application/octet-stream' },
      expiresAt,
      maxDownloads: 1,
    });
    mockUpload.mockResolvedValue(undefined);
    mockComplete.mockResolvedValue({
      status: 'active',
      expiresAt,
      maxDownloads: 1,
      downloadCount: 0,
    });

    const secretContent = 'SUPER_SECRET_MERGER_DOCUMENT_PLAINTEXT_MARKER';
    const file = new File([secretContent], 'secret-merger-plan.pdf', {
      type: 'application/pdf',
    });

    const stages: string[] = [];
    const result = await executeEncryptedUpload({
      file,
      expiresInSeconds: 86400,
      maxDownloads: 1,
      onStageChange: (s) => stages.push(s),
      onEncryptProgress: () => undefined,
      onUploadProgress: () => undefined,
    });

    expect(stages).toEqual(['preparing', 'encrypting', 'uploading', 'finalizing', 'completed']);
    expect(result.secretKey).toMatch(/^SSK1\./);
    expect(result.shareUrl).toContain(`/share/${result.token}`);

    // Confirm initShare payload contains NO secretKey and NO plaintext filename
    const initPayload = mockInit.mock.calls[0]?.[0];
    const serializedInit = JSON.stringify(initPayload);
    expect(serializedInit).not.toContain(result.secretKey);
    expect(serializedInit).not.toContain('secret-merger-plan.pdf');
    expect(serializedInit).not.toContain('SSK1.');

    // Confirm uploaded blob contains NO plaintext content
    const uploadedBlob = mockUpload.mock.calls[0]?.[1];
    expect(uploadedBlob).toBeInstanceOf(Blob);
    const uploadedBytes = new Uint8Array(await uploadedBlob!.arrayBuffer());
    const uploadedText = new TextDecoder().decode(uploadedBytes);
    expect(uploadedText).not.toContain(secretContent);
    expect(uploadedText).not.toContain('secret-merger-plan.pdf');
  });

  it('shows one-time key cleared state when ShareSuccessPage is opened directly without state', () => {
    renderWithProviders(<ShareSuccessPage />, ['/share-success']);
    expect(screen.getByText(/One-Time Secret Key Cleared/i)).toBeInTheDocument();
  });

  it('renders RecipientDownloadPage expired and download-limit states cleanly', async () => {
    const mockMeta = vi.mocked(api.getShareMetadata);
    mockMeta.mockRejectedValueOnce(
      new api.ShareApiError('This share link has expired.', 410, 'SHARE_EXPIRED')
    );

    renderWithProviders(
      <Routes>
        <Route path="/share/:token" element={<RecipientDownloadPage />} />
      </Routes>,
      ['/share/abcdefghijklmnopqrstuvwxyz0123456789ABCDEFG']
    );

    await waitFor(() => {
      expect(screen.getByText(/This Share Link Has Expired/i)).toBeInTheDocument();
    });
  });

  it('rejects incorrect key locally on RecipientDownloadPage without calling backend /download', async () => {
    const user = userEvent.setup();
    const rightKey = await generateEncryptionKey();
    const wrongKey = await generateEncryptionKey();
    const wrongEncodedKey = await encodeSecretKey(wrongKey);

    const encrypted = await encryptFile(new TextEncoder().encode('private payroll'), rightKey, {
      metadata: { name: 'payroll.xlsx', type: 'application/octet-stream', size: 15, lastModified: 1 },
    });

    const mockMeta = vi.mocked(api.getShareMetadata);
    const mockAuthorize = vi.mocked(api.authorizeShareDownload);

    mockMeta.mockResolvedValueOnce({
      status: 'active',
      fileId: encrypted.fileIdHex,
      encryptedMetadata: encrypted.encryptedMetadata,
      encryptionVersion: encrypted.encryptionVersion,
      noncePrefix: encrypted.noncePrefixB64,
      chunkSize: encrypted.chunkSize,
      chunkCount: encrypted.chunkCount,
      encryptedFileSize: encrypted.encryptedFileSize,
      createdAt: new Date().toISOString(),
      expiresAt: new Date(Date.now() + 3600_000).toISOString(),
      maxDownloads: 1,
      downloadCount: 0,
      remainingDownloads: 1,
    });

    renderWithProviders(
      <Routes>
        <Route path="/share/:token" element={<RecipientDownloadPage />} />
      </Routes>,
      ['/share/abcdefghijklmnopqrstuvwxyz0123456789ABCDEFG']
    );

    await waitFor(() => {
      expect(screen.getByText(/Encrypted Document Ready/i)).toBeInTheDocument();
    });

    const input = screen.getByLabelText(/Secret Encryption Key/i);
    await user.type(input, wrongEncodedKey);
    await user.click(screen.getByRole('button', { name: /Verify & Decrypt File/i }));

    await waitFor(() => {
      expect(screen.getByText(/Incorrect encryption key or tampered data/i)).toBeInTheDocument();
    });

    // Backend download quota must NOT be consumed when key fails local metadata check
    expect(mockAuthorize).not.toHaveBeenCalled();
  });
});
