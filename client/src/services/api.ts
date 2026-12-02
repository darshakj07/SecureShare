import axios, { AxiosError } from 'axios';

const API_BASE_URL =
  import.meta.env.VITE_API_BASE_URL?.replace(/\/$/, '') || '/api';

export const apiClient = axios.create({
  baseURL: API_BASE_URL,
  timeout: 30_000,
  headers: {
    'Content-Type': 'application/json',
    Accept: 'application/json',
  },
});

export interface InitShareRequest {
  token: string;
  fileId: string;
  encryptedMetadata: string;
  encryptionVersion: number;
  noncePrefix: string;
  chunkSize: number;
  chunkCount: number;
  encryptedFileSize: number;
  expiresInSeconds: number;
  maxDownloads: number | null;
}

export interface InitShareResponse {
  revocationToken: string;
  uploadUrl: string;
  uploadToken?: string;
  uploadHeaders: Record<string, string>;
  expiresAt: string;
  maxDownloads: number | null;
}

export interface CompleteShareResponse {
  status: 'active';
  expiresAt: string;
  maxDownloads: number | null;
  downloadCount: number;
}

export interface PublicShareMetadata {
  status: 'active' | 'expired' | 'exhausted' | 'revoked';
  fileId: string;
  encryptedMetadata: string;
  encryptionVersion: number;
  noncePrefix: string;
  chunkSize: number;
  chunkCount: number;
  encryptedFileSize: number;
  createdAt: string;
  expiresAt: string;
  maxDownloads: number | null;
  downloadCount: number;
  remainingDownloads: number | null;
}

export interface AuthorizeDownloadResponse {
  downloadUrl: string;
  expiresInSeconds: number;
  downloadCount: number;
  remainingDownloads: number | null;
  encryptedFileSize: number;
}

export interface ApiErrorShape {
  code?: string;
  message?: string;
}

export class ShareApiError extends Error {
  public readonly status: number;
  public readonly code: string;

  constructor(message: string, status: number, code: string) {
    super(message);
    this.name = 'ShareApiError';
    this.status = status;
    this.code = code;
  }
}

function handleAxiosError(error: unknown): never {
  if (axios.isCancel(error)) {
    throw new ShareApiError('Transfer was cancelled.', 0, 'ABORTED');
  }
  if (error instanceof AxiosError) {
    if (!error.response) {
      throw new ShareApiError(
        'Unable to reach the SecureShare server. Check your internet connection and try again.',
        0,
        'NETWORK_ERROR'
      );
    }
    const status = error.response.status;
    const data = error.response.data as ApiErrorShape | undefined;
    const code = data?.code || `HTTP_${status}`;
    const message =
      data?.message ||
      (status === 429
        ? 'Too many requests. Please wait a moment and try again.'
        : status >= 500
          ? 'Storage or server is temporarily unavailable. Please try again shortly.'
          : 'Request could not be completed.');
    throw new ShareApiError(message, status, code);
  }
  throw new ShareApiError('An unexpected error occurred.', 500, 'UNKNOWN_ERROR');
}

export async function initShare(
  payload: InitShareRequest,
  signal?: AbortSignal
): Promise<InitShareResponse> {
  try {
    const { data } = await apiClient.post<InitShareResponse>('/shares/init', payload, {
      signal,
    });
    return data;
  } catch (err) {
    handleAxiosError(err);
  }
}

/**
 * Uploads ciphertext directly to Supabase Storage via the backend-issued signed upload URL.
 * Uses PUT with application/octet-stream and reports real XMLHttpRequest upload progress.
 */
export async function uploadEncryptedBlob(
  uploadUrl: string,
  encryptedBlob: Blob,
  uploadHeaders: Record<string, string>,
  onProgress?: (percent: number) => void,
  signal?: AbortSignal
): Promise<void> {
  try {
    await axios.put(uploadUrl, encryptedBlob, {
      headers: {
        'Content-Type': 'application/octet-stream',
        ...uploadHeaders,
      },
      signal,
      timeout: 0,
      onUploadProgress: (evt) => {
        const total = evt.total || encryptedBlob.size;
        if (total > 0 && onProgress) {
          onProgress(Math.min(100, Math.round((evt.loaded / total) * 100)));
        }
      },
    });
  } catch (err) {
    handleAxiosError(err);
  }
}

export async function completeShare(
  token: string,
  revocationToken: string,
  signal?: AbortSignal
): Promise<CompleteShareResponse> {
  try {
    const { data } = await apiClient.post<CompleteShareResponse>(
      `/shares/${encodeURIComponent(token)}/complete`,
      {},
      {
        headers: { 'X-Revocation-Token': revocationToken },
        signal,
      }
    );
    return data;
  } catch (err) {
    handleAxiosError(err);
  }
}

export async function getShareMetadata(
  token: string,
  signal?: AbortSignal
): Promise<PublicShareMetadata> {
  try {
    const { data } = await apiClient.get<PublicShareMetadata>(
      `/shares/${encodeURIComponent(token)}`,
      { signal }
    );
    return data;
  } catch (err) {
    handleAxiosError(err);
  }
}

export async function authorizeShareDownload(
  token: string,
  signal?: AbortSignal
): Promise<AuthorizeDownloadResponse> {
  try {
    const { data } = await apiClient.post<AuthorizeDownloadResponse>(
      `/shares/${encodeURIComponent(token)}/download`,
      {},
      { signal }
    );
    return data;
  } catch (err) {
    handleAxiosError(err);
  }
}

export async function downloadEncryptedBlob(
  downloadUrl: string,
  expectedSize: number,
  onProgress?: (percent: number) => void,
  signal?: AbortSignal
): Promise<Blob> {
  try {
    const response = await axios.get<Blob>(downloadUrl, {
      responseType: 'blob',
      signal,
      timeout: 0,
      onDownloadProgress: (evt) => {
        const total = evt.total || expectedSize;
        if (total > 0 && onProgress) {
          onProgress(Math.min(100, Math.round((evt.loaded / total) * 100)));
        }
      },
    });
    return response.data;
  } catch (err) {
    handleAxiosError(err);
  }
}

export async function revokeShare(
  token: string,
  revocationToken: string
): Promise<{ status: 'revoked' }> {
  try {
    const { data } = await apiClient.delete<{ status: 'revoked' }>(
      `/shares/${encodeURIComponent(token)}`,
      {
        headers: { 'X-Revocation-Token': revocationToken },
      }
    );
    return data;
  } catch (err) {
    handleAxiosError(err);
  }
}
