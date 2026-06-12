import { query } from '../../infrastructure/database/index.js';
import { storageService } from '../../infrastructure/storage/s3.service.js';

export class ProgressService {
  /**
   * Milestone 7.3: Upsert Watch Progress with ON CONFLICT
   */
  static async updateProgress(
    userId: string,
    videoId: string,
    positionSeconds: number,
    durationSeconds: number
  ) {
    if (positionSeconds < 0 || durationSeconds <= 0) {
      throw { status: 400, message: 'Invalid playback positions' };
    }

    // Cap position at duration
    const clampedPosition = Math.min(positionSeconds, durationSeconds);

    const sql = `
      INSERT INTO watch_progress (
        user_id, video_id, position_seconds, duration_seconds, updated_at
      )
      VALUES ($1, $2, $3, $4, NOW())
      ON CONFLICT (user_id, video_id)
      DO UPDATE SET
        position_seconds = EXCLUDED.position_seconds,
        duration_seconds = EXCLUDED.duration_seconds,
        updated_at = NOW()
      RETURNING *;
    `;

    const result = await query(sql, [userId, videoId, clampedPosition, durationSeconds]);
    return result.rows[0];
  }

  /**
   * Get resume position for a specific user and video
   */
  static async getProgress(userId: string, videoId: string) {
    const result = await query(
      `SELECT position_seconds, duration_seconds, updated_at
       FROM watch_progress
       WHERE user_id = $1 AND video_id = $2`,
      [userId, videoId]
    );

    if (result.rowCount === 0) {
      return { positionSeconds: 0, durationSeconds: 0, hasProgress: false };
    }

    const row = result.rows[0];
    return {
      positionSeconds: row.position_seconds,
      durationSeconds: row.duration_seconds,
      updatedAt: row.updated_at,
      hasProgress: true,
    };
  }

  /**
   * Milestone 7.4: Continue Watching feed
   * Returns videos with progress > 5 seconds and < 95% completion
   */
  static async getContinueWatching(userId: string, limit = 10) {
    const sql = `
      SELECT 
        v.id, v.title, v.description, v.hls_master_key, v.created_at,
        u.name as owner_name,
        wp.position_seconds, wp.duration_seconds, wp.updated_at as watched_at,
        ROUND((wp.position_seconds / NULLIF(wp.duration_seconds, 0) * 100)::numeric, 1) as progress_percent
      FROM watch_progress wp
      JOIN videos v ON wp.video_id = v.id
      JOIN users u ON v.owner_id = u.id
      WHERE wp.user_id = $1
        AND v.status = 'READY'
        AND wp.position_seconds > 5
        AND (wp.position_seconds / NULLIF(wp.duration_seconds, 0)) < 0.95
      ORDER BY wp.updated_at DESC
      LIMIT $2;
    `;

    const result = await query(sql, [userId, limit]);
    return result.rows.map((row) => ({
      ...row,
      hlsUrl: row.hls_master_key ? storageService.getPublicUrl(row.hls_master_key) : null,
    }));
  }
}
