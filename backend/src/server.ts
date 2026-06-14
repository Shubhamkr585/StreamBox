import { app } from './app.js';
import { config } from './config/env.js';
import { runMigrations } from './infrastructure/database/migrate.js';

async function bootstrap() {
  console.log('='.repeat(50));
  console.log('🚀 Starting StreamBox API Server...');
  console.log('='.repeat(50));

  try {
    // 1. Run database migrations automatically
    await runMigrations();
  } catch (err: any) {
    console.warn('[Warning] Migration could not complete on startup (database might still be initializing):', err.message);
  }

  // 2. Start HTTP server
  const server = app.listen(config.port, () => {
    console.log(`[StreamBox API] Server running on port ${config.port} (${config.nodeEnv})`);
    console.log(`[StreamBox API] Base URL: ${config.apiUrl}`);
    console.log(`[StreamBox API] Storage Provider: ${config.storage.provider}`);
    console.log(`[StreamBox API] Healthcheck: ${config.apiUrl}/health`);
  });

  // Graceful shutdown handling
  const shutdown = async () => {
    console.log('\n[StreamBox API] Shutting down gracefully...');
    server.close(() => {
      console.log('[StreamBox API] HTTP server closed.');
      process.exit(0);
    });
  };

  process.on('SIGINT', shutdown);
  process.on('SIGTERM', shutdown);
}

bootstrap().catch((err) => {
  console.error('[Fatal Error] Failed to start StreamBox API:', err);
  process.exit(1);
});
