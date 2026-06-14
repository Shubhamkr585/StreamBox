import express, { Request, Response } from 'express';
import cors from 'cors';
import fs from 'fs';
import path from 'path';
import { pipeline } from 'stream/promises';
import { config } from './config/env.js';
import { authRouter } from './modules/auth/auth.routes.js';
import { uploadRouter } from './modules/uploads/upload.routes.js';
import { videoRouter } from './modules/videos/video.routes.js';
import { playbackRouter } from './modules/playback/playback.routes.js';
import { progressRouter } from './modules/progress/progress.routes.js';
import { errorHandler } from './middleware/error.middleware.js';
import { pool } from './infrastructure/database/index.js';
import { redisCache } from './infrastructure/redis/index.js';

export const app = express();

// Cross-Origin Resource Sharing (CORS) with HLS video streaming headers
app.use(
  cors({
    origin: '*',
    methods: ['GET', 'POST', 'PUT', 'DELETE', 'OPTIONS'],
    allowedHeaders: ['Content-Type', 'Authorization', 'Range'],
    exposedHeaders: ['Content-Range', 'Accept-Ranges', 'ETag'],
  })
);

app.use(express.json({ limit: '10mb' }));
app.use(express.urlencoded({ extended: true }));

// Local Storage Direct Upload Endpoint (Storage Emulator for Local Dev / Testing)
// Simulates direct-to-S3 presigned PUT upload without passing through main API logic
app.put('/api/storage/upload/:key(*)', async (req: Request, res: Response) => {
  try {
    const rawKey = Array.isArray(req.params.key) ? req.params.key.join('/') : (req.params.key || '');
    const key = decodeURIComponent(rawKey);
    const destinationPath = path.join(config.storage.localStorageDir, ...key.split('/'));

    fs.mkdirSync(path.dirname(destinationPath), { recursive: true });
    const writeStream = fs.createWriteStream(destinationPath);
    await pipeline(req, writeStream);

    console.log(`[Storage Emulator] Successfully uploaded file directly to ${key}`);
    res.status(200).json({ success: true, key });
  } catch (err: any) {
    console.error('[Storage Emulator Error]', err);
    res.status(500).json({ error: 'Failed to upload object to local storage' });
  }
});

// Serve static HLS segments and media files with proper MIME types & CORS
app.use(
  '/storage',
  (req, res, next) => {
    res.header('Access-Control-Allow-Origin', '*');
    res.header('Access-Control-Allow-Methods', 'GET, HEAD, OPTIONS');
    res.header('Access-Control-Allow-Headers', 'Range');
    res.header('Access-Control-Expose-Headers', 'Content-Length, Content-Range');

    if (req.path.endsWith('.m3u8')) {
      res.type('application/vnd.apple.mpegurl');
    } else if (req.path.endsWith('.ts')) {
      res.type('video/MP2T');
    }
    next();
  },
  express.static(config.storage.localStorageDir)
);

// Healthcheck Endpoint
app.get('/health', async (_req: Request, res: Response) => {
  let dbStatus = 'healthy';
  let redisStatus = 'healthy';

  try {
    await pool.query('SELECT 1');
  } catch {
    dbStatus = 'unhealthy';
  }

  try {
    await redisCache.ping();
  } catch {
    redisStatus = 'unhealthy';
  }

  const isHealthy = dbStatus === 'healthy' && redisStatus === 'healthy';
  res.status(isHealthy ? 200 : 503).json({
    status: isHealthy ? 'healthy' : 'degraded',
    timestamp: new Date().toISOString(),
    services: {
      database: dbStatus,
      redis: redisStatus,
      storage: config.storage.provider,
    },
  });
});

// API Routes
app.use('/api/auth', authRouter);
app.use('/api/videos', uploadRouter);    // POST /api/videos/upload-url, POST /api/videos/:videoId/complete
app.use('/api/videos', progressRouter);  // PUT /api/videos/:videoId/progress, GET /continue-watching
app.use('/api/videos', videoRouter);     // GET /api/videos (feed), GET /api/videos/:videoId
app.use('/api/playback', playbackRouter); // GET /api/playback/:videoId

// Global Error Handler
app.use(errorHandler);
