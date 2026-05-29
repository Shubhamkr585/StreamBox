import { v4 as uuidv4 } from 'uuid';
import { query } from '../../infrastructure/database/index.js';
import { storageService } from '../../infrastructure/storage/s3.service.js';
import { enqueueVideoTranscode } from '../../queues/video.queue.js';

const ALLOWED_CONTENT_TYPES = [
  'video/mp4',
  'video/webm',
  'video/quicktime',
  'video/x-matroska',
  'video/mpeg',
];

const MAX_FILE_SIZE = 1024 * 1024 * 1024; // 1 GB limit

export interface UploadUrlRequest {
  title: string;
  description?: string;
  fileName: string;
  contentType: string;
  sizeBytes: number;
}

export class UploadService {
  /**
   * API 1: Generate direct upload presigned URL (Milestone 2.3)
   */
  static async generateUploadUrl(userId: string, input: UploadUrlRequest) {
    if (!input.title || input.title.trim().length === 0) {
      throw { status: 400, message: 'Video title is required' };
    }

    if (!ALLOWED_CONTENT_TYPES.includes(input.contentType.toLowerCase())) {
      throw {
        status: 400,
        message: `Unsupported content type '${input.contentType}'. Allowed types: ${ALLOWED_CONTENT_TYPES.join(', ')}`,
      };
    }

    if (input.sizeBytes <= 0 || input.sizeBytes > MAX_FILE_SIZE) {
      throw {
        status: 400,
        message: `File size must be between 1 byte and 1GB (received: ${input.sizeBytes} bytes)`,
      };
    }

    const videoId = uuidv4();
    const objectKey = `originals/${userId}/${videoId}/source.mp4`;

    // Create database record with UPLOAD_PENDING status
    await query(
      `INSERT INTO videos (
        id, owner_id, title, description, status, original_key, size_bytes, created_at, updated_at
       ) VALUES ($1, $2, $3, $4, 'UPLOAD_PENDING', $5, $6, NOW(), NOW())`,
      [videoId, userId, input.title.trim(), input.description || '', objectKey, input.sizeBytes]
    );

    // Generate short-lived presigned PUT URL (15 minutes expiration)
    const uploadUrl = await storageService.getPresignedUploadUrl(
      objectKey,
      input.contentType,
      900 // 15 mins
    );

    return {
      videoId,
      uploadUrl,
      key: objectKey,
      expiresIn: 900,
      method: 'PUT',
    };
  }

  /**
   * API 2: Complete direct upload and enqueue processing job (Milestone 2.3)
   */
  static async completeUpload(videoId: string, userId: string) {
    // 1. Verify video ownership and current status
    const videoResult = await query('SELECT * FROM videos WHERE id = $1', [videoId]);
    if (videoResult.rowCount === 0) {
      throw { status: 404, message: 'Video not found' };
    }

    const video = videoResult.rows[0];
    if (video.owner_id !== userId) {
      throw { status: 403, message: 'Forbidden: You do not own this video' };
    }

    if (video.status === 'UPLOADED' || video.status === 'PROCESSING' || video.status === 'READY') {
      return {
        message: 'Upload already completed and queued for processing',
        videoId: video.id,
        status: video.status,
      };
    }

    // 2. Check that the S3 / storage object actually exists via HeadObject
    const objectMetadata = await storageService.headObject(video.original_key);
    if (!objectMetadata || objectMetadata.contentLength === 0) {
      throw {
        status: 400,
        message: 'Uploaded file could not be verified in storage. Please re-upload.',
      };
    }

    // 3. Update database status to UPLOADED
    await query(
      `UPDATE videos 
       SET status = 'UPLOADED', size_bytes = $1, updated_at = NOW() 
       WHERE id = $2`,
      [objectMetadata.contentLength, videoId]
    );

    // 4. Enqueue BullMQ video processing job (Milestone 3.2)
    const job = await enqueueVideoTranscode({
      videoId,
      userId,
      sourceKey: video.original_key,
      assetVersion: 1,
    });

    return {
      success: true,
      videoId,
      status: 'UPLOADED',
      jobId: job.id,
    };
  }
}
