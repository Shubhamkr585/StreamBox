import { Worker, Job } from 'bullmq';
import fs from 'fs';
import path from 'path';
import { config } from '../config/env.js';
import { query } from '../infrastructure/database/index.js';
import { storageService } from '../infrastructure/storage/s3.service.js';
import { TranscodeService } from '../infrastructure/ffmpeg/transcode.service.js';
import { CacheService } from '../infrastructure/redis/index.js';
import { VideoProcessingJob } from '../queues/video.queue.js';

export function startVideoWorker() {
  console.log(`[BullMQ Worker] Initializing video processing worker (concurrency: ${config.worker.concurrency})...`);

  const worker = new Worker<VideoProcessingJob>(
    'video-processing',
    async (job: Job<VideoProcessingJob>) => {
      const { videoId, sourceKey, assetVersion } = job.data;
      console.log(`[Worker] Starting job ${job.id} for video ${videoId} (attempt ${job.attemptsMade + 1})`);

      const tempDir = path.join(config.worker.tempDir, `${videoId}-v${assetVersion}`);
      const sourceLocalPath = path.join(tempDir, 'source.mp4');
      const hlsOutputDir = path.join(tempDir, 'hls');

      try {
        fs.mkdirSync(tempDir, { recursive: true });

        // 1. Check video status in DB
        const videoRes = await query('SELECT * FROM videos WHERE id = $1', [videoId]);
        if (videoRes.rowCount === 0) {
          throw new Error(`Video record ${videoId} not found in database`);
        }

        // Transition status to PROCESSING
        await query(
          "UPDATE videos SET status = 'PROCESSING', updated_at = NOW() WHERE id = $1",
          [videoId]
        );

        // 2. Download source video from S3 / storage
        console.log(`[Worker] Downloading source file ${sourceKey} to ${sourceLocalPath}...`);
        await storageService.downloadFile(sourceKey, sourceLocalPath);

        // 3. Inspect video via FFprobe
        console.log(`[Worker] Probing video file with FFprobe...`);
        const metadata = await TranscodeService.probe(sourceLocalPath);
        console.log(`[Worker] Source metadata: ${metadata.width}x${metadata.height}, duration: ${metadata.duration}s`);

        // Update basic metadata in DB
        await query(
          `UPDATE videos 
           SET duration_seconds = $1, width = $2, height = $3, updated_at = NOW()
           WHERE id = $4`,
          [metadata.duration, metadata.width, metadata.height, videoId]
        );

        // 4. Run FFmpeg Transcoding to generate multi-bitrate HLS
        console.log(`[Worker] Transcoding video to HLS (adaptive bitrate)...`);
        const transcodeResult = await TranscodeService.transcodeToHls(
          sourceLocalPath,
          hlsOutputDir,
          metadata
        );

        // 5. Upload all HLS files to storage under staging / destination prefix
        const destinationPrefix = `hls/${videoId}`;
        console.log(`[Worker] Uploading ${transcodeResult.generatedFiles.length} HLS files to storage under ${destinationPrefix}/...`);

        for (const filePath of transcodeResult.generatedFiles) {
          const relativePath = path.relative(hlsOutputDir, filePath).replace(/\\/g, '/');
          const destinationKey = `${destinationPrefix}/${relativePath}`;
          const contentType = relativePath.endsWith('.m3u8')
            ? 'application/vnd.apple.mpegurl'
            : 'video/MP2T';

          await storageService.uploadFile(destinationKey, filePath, contentType);
        }

        // 6. Verify master playlist exists in storage
        const masterPlaylistKey = `${destinationPrefix}/master.m3u8`;
        const headCheck = await storageService.headObject(masterPlaylistKey);
        if (!headCheck) {
          throw new Error(`Verification failed: Master playlist ${masterPlaylistKey} not found in storage after upload`);
        }

        // 7. Mark video as READY in PostgreSQL
        await query(
          `UPDATE videos 
           SET status = 'READY', hls_master_key = $1, updated_at = NOW()
           WHERE id = $2`,
          [masterPlaylistKey, videoId]
        );
        console.log(`[Worker] Video ${videoId} successfully marked READY! Master key: ${masterPlaylistKey}`);

        // 8. Invalidate Redis Feed Cache using Versioning Pattern (Milestone 6.3)
        await CacheService.invalidateFeedCache();
        await CacheService.del(CacheService.videoMetadataKey(videoId));

        return {
          success: true,
          videoId,
          masterPlaylistKey,
          renditions: transcodeResult.renditions.map((r) => r.name),
        };
      } catch (err: any) {
        console.error(`[Worker Error] Failed processing job for video ${videoId}:`, err);
        // Mark video status as FAILED in DB
        await query(
          "UPDATE videos SET status = 'FAILED', updated_at = NOW() WHERE id = $1",
          [videoId]
        );
        throw err;
      } finally {
        // Cleanup temporary files to prevent disk exhaustion (Milestone 3.5)
        try {
          if (fs.existsSync(tempDir)) {
            fs.rmSync(tempDir, { recursive: true, force: true });
            console.log(`[Worker Cleanup] Removed temporary working directory ${tempDir}`);
          }
        } catch (cleanupErr) {
          console.warn('[Worker Cleanup Warning] Could not remove temp dir:', cleanupErr);
        }
      }
    },
    {
      connection: {
        host: config.redis.host,
        port: config.redis.port,
        password: config.redis.password,
      },
      concurrency: config.worker.concurrency,
    }
  );

  worker.on('completed', (job) => {
    console.log(`[BullMQ Worker] Job ${job.id} completed successfully`);
  });

  worker.on('failed', (job, err) => {
    console.error(`[BullMQ Worker] Job ${job?.id} failed:`, err.message);
  });

  return worker;
}

if (require.main === module || process.argv[1]?.endsWith('video.worker.ts')) {
  startVideoWorker();
}
