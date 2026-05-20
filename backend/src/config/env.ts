import dotenv from 'dotenv';
import path from 'path';

// Load .env from backend or root directory
dotenv.config({ path: path.resolve(__dirname, '../../../.env') });
dotenv.config();

export const config = {
  port: parseInt(process.env.PORT || '5000', 10),
  nodeEnv: process.env.NODE_ENV || 'development',
  apiUrl: process.env.API_URL || 'http://localhost:5000',
  frontendUrl: process.env.FRONTEND_URL || 'http://localhost:3000',
  
  // Database
  db: {
    host: process.env.DB_HOST || 'localhost',
    port: parseInt(process.env.DB_PORT || '5432', 10),
    name: process.env.DB_NAME || 'streambox',
    user: process.env.DB_USER || 'postgres',
    password: process.env.DB_PASSWORD || 'postgrespassword',
    url: process.env.DATABASE_URL || 'postgresql://postgres:postgrespassword@localhost:5432/streambox',
  },

  // Redis
  redis: {
    host: process.env.REDIS_HOST || 'localhost',
    port: parseInt(process.env.REDIS_PORT || '6379', 10),
    password: process.env.REDIS_PASSWORD || undefined,
  },

  // JWT
  jwt: {
    secret: process.env.JWT_SECRET || 'super-secret-jwt-key-for-streambox-development-32chars',
    expiresIn: process.env.JWT_EXPIRES_IN || '7d',
  },

  // Storage
  storage: {
    provider: (process.env.STORAGE_PROVIDER || 'local') as 's3' | 'local',
    region: process.env.AWS_REGION || 'us-east-1',
    accessKeyId: process.env.AWS_ACCESS_KEY_ID || 'mock-access-key',
    secretAccessKey: process.env.AWS_SECRET_ACCESS_KEY || 'mock-secret-key',
    bucket: process.env.AWS_S3_BUCKET || 'streambox-media',
    endpoint: process.env.AWS_S3_ENDPOINT || undefined,
    forcePathStyle: process.env.AWS_S3_FORCE_PATH_STYLE === 'true',
    localStorageDir: path.resolve(process.env.LOCAL_STORAGE_DIR || './storage'),
  },

  // Worker
  worker: {
    concurrency: parseInt(process.env.WORKER_CONCURRENCY || '2', 10),
    tempDir: path.resolve(process.env.TEMP_STORAGE_DIR || './temp'),
  },
};
