import { Queue } from 'bullmq';
import { config } from '../config/env.js';

export interface VideoProcessingJob {
  videoId: string;
  userId: string;
  sourceKey: string;
  assetVersion: number;
}

// BullMQ Video Processing Queue
export const videoQueue = new Queue<VideoProcessingJob>('video-processing', {
  connection: {
    host: config.redis.host,
    port: config.redis.port,
    password: config.redis.password,
  },
  defaultJobOptions: {
    attempts: 3,
    backoff: {
      type: 'exponential',
      delay: 2000,
    },
    removeOnComplete: true,
    removeOnFail: false,
  },
});

/**
 * Enqueue a transcode job with stable ID for deduplication
 */
export async function enqueueVideoTranscode(data: VideoProcessingJob) {
  const jobId = `transcode-${data.videoId}-v${data.assetVersion}`;
  const job = await videoQueue.add('transcode-video', data, {
    jobId,
  });
  console.log(`[BullMQ Queue] Enqueued transcode job ${job.id} for video ${data.videoId}`);
  return job;
}
