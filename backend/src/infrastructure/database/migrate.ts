import fs from 'fs';
import path from 'path';
import { pool } from './index.js';

export async function runMigrations() {
  console.log('[Migration] Running database migrations...');
  const schemaPath = path.resolve(__dirname, 'schema.sql');
  const sql = fs.readFileSync(schemaPath, 'utf8');

  const client = await pool.connect();
  try {
    await client.query('BEGIN');
    await client.query(sql);
    await client.query('COMMIT');
    console.log('[Migration] Database schema migrations completed successfully!');
  } catch (error) {
    await client.query('ROLLBACK');
    console.error('[Migration] Failed to run database migrations:', error);
    throw error;
  } finally {
    client.release();
  }
}

if (require.main === module || process.argv[1]?.endsWith('migrate.ts')) {
  runMigrations()
    .then(() => process.exit(0))
    .catch(() => process.exit(1));
}
