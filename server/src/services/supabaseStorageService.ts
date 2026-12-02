import type { SupabaseClient } from '@supabase/supabase-js';
import type { SignedUploadInstructions, StorageService } from '../types/share.js';
import { ServiceUnavailableError } from '../utils/errors.js';

export class SupabaseStorageService implements StorageService {
  constructor(
    private readonly supabase: SupabaseClient,
    private readonly bucketName: string
  ) {}

  async createSignedUploadUrl(storagePath: string): Promise<SignedUploadInstructions> {
    const { data, error } = await this.supabase.storage
      .from(this.bucketName)
      .createSignedUploadUrl(storagePath);

    if (error || !data?.signedUrl) {
      throw new ServiceUnavailableError(
        'Unable to issue signed upload authorization for private storage.'
      );
    }

    return {
      signedUrl: data.signedUrl,
      token: data.token,
      path: data.path,
    };
  }

  async createSignedDownloadUrl(
    storagePath: string,
    expiresInSeconds: number
  ): Promise<string> {
    const { data, error } = await this.supabase.storage
      .from(this.bucketName)
      .createSignedUrl(storagePath, expiresInSeconds);

    if (error || !data?.signedUrl) {
      throw new ServiceUnavailableError(
        'Unable to issue signed download authorization from private storage.'
      );
    }

    return data.signedUrl;
  }

  async verifyObjectExists(
    storagePath: string
  ): Promise<{ exists: boolean; size?: number }> {
    const lastSlash = storagePath.lastIndexOf('/');
    const folder = lastSlash >= 0 ? storagePath.slice(0, lastSlash) : '';
    const fileName = lastSlash >= 0 ? storagePath.slice(lastSlash + 1) : storagePath;

    const { data, error } = await this.supabase.storage.from(this.bucketName).list(folder, {
      limit: 10,
      search: fileName,
    });

    if (error) {
      throw new ServiceUnavailableError('Unable to verify encrypted object in private storage.');
    }

    const match = (data ?? []).find((item) => item.name === fileName);
    if (!match) {
      return { exists: false };
    }

    const size =
      typeof match.metadata?.size === 'number' ? match.metadata.size : undefined;
    return { exists: true, size };
  }

  async removeObjects(storagePaths: string[]): Promise<void> {
    if (storagePaths.length === 0) return;
    const { error } = await this.supabase.storage.from(this.bucketName).remove(storagePaths);
    if (error) {
      throw new ServiceUnavailableError('Unable to delete encrypted objects from private storage.');
    }
  }
}
