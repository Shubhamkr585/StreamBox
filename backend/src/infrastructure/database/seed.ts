import bcrypt from 'bcrypt';
import { query } from './index.js';

export async function seedDatabase() {
  console.log('[Seed] Seeding sample users and test videos...');
  
  const passwordHash = await bcrypt.hash('password123', 10);
  
  // Seed demo user
  const userResult = await query(
    `INSERT INTO users (name, email, password_hash)
     VALUES ($1, $2, $3)
     ON CONFLICT (email) DO UPDATE SET name = EXCLUDED.name
     RETURNING id, name, email;`,
    ['Demo User', 'demo@streambox.tv', passwordHash]
  );
  
  const userId = userResult.rows[0].id;
  console.log(`[Seed] Demo user created/verified: ${userId} (demo@streambox.tv / password123)`);

  // Seed sample videos
  const sampleVideos = [
    {
      title: 'Distributed Systems & Microservices Architecture',
      description: 'A deep dive into high-throughput systems, message queues, and event-driven architecture.',
      status: 'READY',
      original_key: `originals/${userId}/sample-1/source.mp4`,
      hls_master_key: 'hls/sample-1/master.m3u8',
      duration_seconds: 1420.5,
      width: 1920,
      height: 1080,
      size_bytes: 420000000,
    },
    {
      title: 'Building Resilient Video Pipelines with FFmpeg & HLS',
      description: 'Understanding multi-bitrate transcoding, ABR playback, keyframe alignment, and playlist manifests.',
      status: 'READY',
      original_key: `originals/${userId}/sample-2/source.mp4`,
      hls_master_key: 'hls/sample-2/master.m3u8',
      duration_seconds: 980.2,
      width: 1920,
      height: 1080,
      size_bytes: 280000000,
    },
    {
      title: 'High-Performance Caching Patterns with Redis',
      description: 'Cache-aside strategies, versioned invalidation, stampede prevention, and BullMQ queue management.',
      status: 'READY',
      original_key: `originals/${userId}/sample-3/source.mp4`,
      hls_master_key: 'hls/sample-3/master.m3u8',
      duration_seconds: 745.0,
      width: 1280,
      height: 720,
      size_bytes: 185000000,
    }
  ];

  for (const v of sampleVideos) {
    await query(
      `INSERT INTO videos (
        owner_id, title, description, status, original_key, hls_master_key,
        duration_seconds, width, height, size_bytes
       ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10)
       ON CONFLICT DO NOTHING;`,
      [
        userId, v.title, v.description, v.status, v.original_key, v.hls_master_key,
        v.duration_seconds, v.width, v.height, v.size_bytes
      ]
    );
  }

  console.log('[Seed] Database seeding completed!');
}

if (require.main === module || process.argv[1]?.endsWith('seed.ts')) {
  seedDatabase()
    .then(() => process.exit(0))
    .catch(() => process.exit(1));
}
