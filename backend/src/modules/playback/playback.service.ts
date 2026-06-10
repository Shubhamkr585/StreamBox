import { query } from '../../infrastructure/database/index.js';
import { storageService } from '../../infrastructure/storage/s3.service.js';

export class PlaybackService {
  /**
   * Get authorized playback session info and HLS manifest URL (Milestone 4.5)
   */
  static async getPlaybackInfo(videoId: string) {
    const result = await query(
      `SELECT id, title, description, status, duration_seconds, width, height, hls_master_key
       FROM videos
       WHERE id = $1`,
      [videoId]
    );

    if (result.rowCount === 0) {
      throw { status: 404, message: 'Video not found' };
    }

    const video = result.rows[0];
    if (video.status !== 'READY' || !video.hls_master_key) {
      throw {
        status: 400,
        message: `Video is not ready for playback (current status: ${video.status})`,
      };
    }

    const hlsUrl = storageService.getPublicUrl(video.hls_master_key);

    return {
      videoId: video.id,
      title: video.title,
      description: video.description,
      duration: video.duration_seconds,
      width: video.width,
      height: video.height,
      hlsUrl,
    };
  }
}
