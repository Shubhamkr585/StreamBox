import { Redis } from 'ioredis';
import { config } from '../../config/env.js';

// Create dedicated Redis client for application caching
export const redisCache = new Redis({
  host: config.redis.host,
  port: config.redis.port,
  password: config.redis.password,
  maxRetriesPerRequest: null,
  enableReadyCheck: true,
  lazyConnect: false,
});

redisCache.on('connect', () => {
  console.log(`[Redis] Connected to Redis at ${config.redis.host}:${config.redis.port}`);
});

redisCache.on('error', (err) => {
  console.error('[Redis Error]', err.message);
});

// Cache Aside helper utilities (Milestone 6)
export class CacheService {
  /**
   * Get cached JSON object or execute fallback function, caching the result with TTL
   */
  static async getOrSet<T>(key: string, ttlSeconds: number, fetcher: () => Promise<T>): Promise<T> {
    try {
      const cached = await redisCache.get(key);
      if (cached) {
        return JSON.parse(cached) as T;
      }
    } catch (err) {
      console.warn(`[Cache Error] Failed to read key ${key}:`, err);
    }

    const freshData = await fetcher();

    try {
      if (freshData !== undefined && freshData !== null) {
        await redisCache.setex(key, ttlSeconds, JSON.stringify(freshData));
      }
    } catch (err) {
      console.warn(`[Cache Error] Failed to write key ${key}:`, err);
    }

    return freshData;
  }

  /**
   * Delete single cache key
   */
  static async del(key: string): Promise<void> {
    try {
      await redisCache.del(key);
    } catch (err) {
      console.warn(`[Cache Error] Failed to delete key ${key}:`, err);
    }
  }

  /**
   * Feed Versioning Invalidation Pattern (Section 6.3)
   * Instead of expensive wildcard scans (KEYS *), we increment a feed version counter.
   * New feed requests will automatically query cache keys with the new version number!
   */
  static async getFeedVersion(): Promise<number> {
    try {
      const version = await redisCache.get('cache:feed:version');
      if (!version) {
        await redisCache.set('cache:feed:version', '1');
        return 1;
      }
      return parseInt(version, 10);
    } catch {
      return 1;
    }
  }

  static async invalidateFeedCache(): Promise<number> {
    try {
      const newVersion = await redisCache.incr('cache:feed:version');
      console.log(`[Cache Invalidation] Incremented feed version to ${newVersion}`);
      return newVersion;
    } catch (err) {
      console.warn('[Cache Error] Failed to increment feed version:', err);
      return 1;
    }
  }

  /**
   * Video metadata cache key helper
   */
  static videoMetadataKey(videoId: string): string {
    return `cache:videos:metadata:${videoId}`;
  }

  /**
   * Feed cache key helper with versioning
   */
  static feedCacheKey(version: number, cursor?: string, limit: number = 20): string {
    const cursorKey = cursor || 'first';
    return `cache:videos:feed:v${version}:${cursorKey}:${limit}`;
  }
}
