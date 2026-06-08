import { query } from '../../infrastructure/database/index.js';
import { CacheService } from '../../infrastructure/redis/index.js';
import { storageService } from '../../infrastructure/storage/s3.service.js';

export interface FeedCursor {
  createdAt: string;
  id: string;
}

export function encodeCursor(cursor: FeedCursor): string {
  return Buffer.from(JSON.stringify(cursor)).toString('base64url');
}

export function decodeCursor(cursorStr: string): FeedCursor | null {
  try {
    const json = Buffer.from(cursorStr, 'base64url').toString('utf8');
    const parsed = JSON.parse(json);
    if (parsed.createdAt && parsed.id) {
      return parsed;
    }
    return null;
  } catch {
    return null;
  }
}

export class VideoService {
  /**
   * Milestone 5: Cursor-Based Video Feed with Compound Cursor
   * Milestone 6: Redis Cache-Aside Pattern with Feed Versioning
   */
  static async getFeed(limit = 20, cursorStr?: string) {
    const safeLimit = Math.min(Math.max(1, limit), 50);

    // Apply Redis Cache-Aside for first feed page (Milestone 6.1 & 6.2)
    const isFirstPage = !cursorStr;
    const feedVersion = await CacheService.getFeedVersion();
    const cacheKey = CacheService.feedCacheKey(feedVersion, cursorStr, safeLimit);

    if (isFirstPage) {
      const cached = await CacheService.getOrSet(cacheKey, 60, async () => {
        return await VideoService.fetchFeedFromDb(safeLimit, cursorStr);
      });
      return cached;
    }

    return await VideoService.fetchFeedFromDb(safeLimit, cursorStr);
  }

  private static async fetchFeedFromDb(limit: number, cursorStr?: string) {
    let sql = `
      SELECT 
        v.id, v.title, v.description, v.status, v.duration_seconds, 
        v.width, v.height, v.size_bytes, v.hls_master_key, v.created_at,
        u.id as owner_id, u.name as owner_name
      FROM videos v
      JOIN users u ON v.owner_id = u.id
      WHERE v.status = 'READY'
    `;
    const params: any[] = [];

    const cursor = cursorStr ? decodeCursor(cursorStr) : null;
    if (cursor) {
      // Compound Keyset Condition: (created_at, id) < ($1, $2)
      // Matches idx_ready_videos_feed (created_at DESC, id DESC)
      params.push(cursor.createdAt, cursor.id);
      sql += ` AND (v.created_at, v.id) < ($1, $2)`;
    }

    sql += ` ORDER BY v.created_at DESC, v.id DESC LIMIT $${params.length + 1}`;
    params.push(limit + 1); // Probe limit + 1 rows to determine hasMore

    const result = await query(sql, params);
    const hasMore = result.rows.length > limit;
    const items = hasMore ? result.rows.slice(0, limit) : result.rows;

    let nextCursor: string | null = null;
    if (hasMore && items.length > 0) {
      const lastItem = items[items.length - 1];
      nextCursor = encodeCursor({
        createdAt: lastItem.created_at.toISOString(),
        id: lastItem.id,
      });
    }

    // Attach public URLs
    const videos = items.map((row) => ({
      ...row,
      hlsUrl: row.hls_master_key ? storageService.getPublicUrl(row.hls_master_key) : null,
    }));

    return {
      videos,
      nextCursor,
      hasMore,
    };
  }

  /**
   * Get public video metadata (Cached in Redis)
   */
  static async getVideoById(videoId: string) {
    const cacheKey = CacheService.videoMetadataKey(videoId);

    return await CacheService.getOrSet(cacheKey, 300, async () => {
      const result = await query(
        `SELECT 
          v.id, v.title, v.description, v.status, v.duration_seconds,
          v.width, v.height, v.size_bytes, v.hls_master_key, v.created_at,
          u.id as owner_id, u.name as owner_name
         FROM videos v
         JOIN users u ON v.owner_id = u.id
         WHERE v.id = $1`,
        [videoId]
      );

      if (result.rowCount === 0) {
        throw { status: 404, message: 'Video not found' };
      }

      const row = result.rows[0];
      return {
        ...row,
        hlsUrl: row.hls_master_key ? storageService.getPublicUrl(row.hls_master_key) : null,
      };
    });
  }

  /**
   * Lightweight video status check for polling upload processing
   */
  static async getVideoStatus(videoId: string) {
    const result = await query(
      'SELECT id, status, hls_master_key, duration_seconds, updated_at FROM videos WHERE id = $1',
      [videoId]
    );
    if (result.rowCount === 0) {
      throw { status: 404, message: 'Video not found' };
    }
    const row = result.rows[0];
    return {
      id: row.id,
      status: row.status,
      duration: row.duration_seconds,
      isReady: row.status === 'READY',
      hlsUrl: row.hls_master_key ? storageService.getPublicUrl(row.hls_master_key) : null,
      updatedAt: row.updated_at,
    };
  }
}
