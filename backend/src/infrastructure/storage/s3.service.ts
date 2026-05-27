import {
  S3Client,
  PutObjectCommand,
  HeadObjectCommand,
  GetObjectCommand,
  DeleteObjectCommand,
} from '@aws-sdk/client-s3';
import { getSignedUrl } from '@aws-sdk/s3-request-presigner';
import fs from 'fs';
import path from 'path';
import { pipeline } from 'stream/promises';
import { config } from '../../config/env.js';
import { IStorageService, ObjectMetadata } from './storage.interface.js';

export class S3StorageService implements IStorageService {
  private s3: S3Client;
  private bucket: string;

  constructor() {
    this.bucket = config.storage.bucket;
    this.s3 = new S3Client({
      region: config.storage.region,
      credentials: {
        accessKeyId: config.storage.accessKeyId,
        secretAccessKey: config.storage.secretAccessKey,
      },
      endpoint: config.storage.endpoint,
      forcePathStyle: config.storage.forcePathStyle,
    });
  }

  async getPresignedUploadUrl(key: string, contentType: string, expiresInSeconds = 900): Promise<string> {
    const command = new PutObjectCommand({
      Bucket: this.bucket,
      Key: key,
      ContentType: contentType,
    });
    return await getSignedUrl(this.s3, command, { expiresIn: expiresInSeconds });
  }

  async headObject(key: string): Promise<ObjectMetadata | null> {
    try {
      const command = new HeadObjectCommand({
        Bucket: this.bucket,
        Key: key,
      });
      const response = await this.s3.send(command);
      return {
        contentLength: response.ContentLength || 0,
        contentType: response.ContentType,
        etag: response.ETag,
        lastModified: response.LastModified,
      };
    } catch (err: any) {
      if (err.name === 'NotFound' || err.$metadata?.httpStatusCode === 404) {
        return null;
      }
      throw err;
    }
  }

  async uploadFile(key: string, filePath: string, contentType?: string): Promise<string> {
    const fileStream = fs.createReadStream(filePath);
    const command = new PutObjectCommand({
      Bucket: this.bucket,
      Key: key,
      Body: fileStream,
      ContentType: contentType || 'application/octet-stream',
    });
    await this.s3.send(command);
    return this.getPublicUrl(key);
  }

  async downloadFile(key: string, destinationPath: string): Promise<void> {
    const command = new GetObjectCommand({
      Bucket: this.bucket,
      Key: key,
    });
    const response = await this.s3.send(command);
    if (!response.Body) {
      throw new Error(`Empty body returned for S3 object ${key}`);
    }
    fs.mkdirSync(path.dirname(destinationPath), { recursive: true });
    const writeStream = fs.createWriteStream(destinationPath);
    await pipeline(response.Body as any, writeStream);
  }

  getPublicUrl(key: string): string {
    if (config.storage.endpoint) {
      return `${config.storage.endpoint}/${this.bucket}/${key}`;
    }
    return `https://${this.bucket}.s3.${config.storage.region}.amazonaws.com/${key}`;
  }

  async deleteObject(key: string): Promise<void> {
    const command = new DeleteObjectCommand({
      Bucket: this.bucket,
      Key: key,
    });
    await this.s3.send(command);
  }
}

/**
 * Local file storage emulator
 * Provides the same S3 semantics (direct upload endpoint, headObject, download, publicUrl)
 * allowing full functionality without requiring live AWS credentials.
 */
export class LocalStorageService implements IStorageService {
  private baseDir: string;

  constructor() {
    this.baseDir = config.storage.localStorageDir;
    fs.mkdirSync(this.baseDir, { recursive: true });
  }

  private resolvePath(key: string): string {
    return path.join(this.baseDir, ...key.split('/'));
  }

  async getPresignedUploadUrl(key: string, _contentType: string, _expiresInSeconds = 900): Promise<string> {
    // Points directly to the Express direct-storage upload endpoint
    return `${config.apiUrl}/api/storage/upload/${encodeURIComponent(key)}`;
  }

  async headObject(key: string): Promise<ObjectMetadata | null> {
    const filePath = this.resolvePath(key);
    if (!fs.existsSync(filePath)) {
      return null;
    }
    const stats = fs.statSync(filePath);
    return {
      contentLength: stats.size,
      lastModified: stats.mtime,
    };
  }

  async uploadFile(key: string, sourcePath: string, _contentType?: string): Promise<string> {
    const destinationPath = this.resolvePath(key);
    fs.mkdirSync(path.dirname(destinationPath), { recursive: true });
    fs.copyFileSync(sourcePath, destinationPath);
    return this.getPublicUrl(key);
  }

  async downloadFile(key: string, destinationPath: string): Promise<void> {
    const filePath = this.resolvePath(key);
    if (!fs.existsSync(filePath)) {
      throw new Error(`File does not exist in local storage: ${key}`);
    }
    fs.mkdirSync(path.dirname(destinationPath), { recursive: true });
    fs.copyFileSync(filePath, destinationPath);
  }

  getPublicUrl(key: string): string {
    return `${config.apiUrl}/storage/${key}`;
  }

  async deleteObject(key: string): Promise<void> {
    const filePath = this.resolvePath(key);
    if (fs.existsSync(filePath)) {
      fs.unlinkSync(filePath);
    }
  }
}

export const storageService: IStorageService =
  config.storage.provider === 's3' ? new S3StorageService() : new LocalStorageService();
