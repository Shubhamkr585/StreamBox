export interface ObjectMetadata {
  contentLength: number;
  contentType?: string;
  etag?: string;
  lastModified?: Date;
}

export interface IStorageService {
  getPresignedUploadUrl(key: string, contentType: string, expiresInSeconds?: number): Promise<string>;
  headObject(key: string): Promise<ObjectMetadata | null>;
  uploadFile(key: string, filePath: string, contentType?: string): Promise<string>;
  downloadFile(key: string, destinationPath: string): Promise<void>;
  getPublicUrl(key: string): string;
  deleteObject(key: string): Promise<void>;
}
