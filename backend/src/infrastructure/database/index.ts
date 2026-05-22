import { Pool, PoolClient, QueryResult, QueryResultRow } from 'pg';
import { config } from '../../config/env.js';

export const pool = new Pool({
  host: config.db.host,
  port: config.db.port,
  database: config.db.name,
  user: config.db.user,
  password: config.db.password,
  max: 20,
  idleTimeoutMillis: 30000,
  connectionTimeoutMillis: 5000,
});

pool.on('error', (err) => {
  console.error('[PostgreSQL] Unexpected error on idle client:', err);
});

export async function query<T extends QueryResultRow = any>(
  text: string,
  params?: any[]
): Promise<QueryResult<T>> {
  const start = Date.now();
  const res = await pool.query<T>(text, params);
  const duration = Date.now() - start;
  if (config.nodeEnv === 'development' && duration > 100) {
    console.log(`[SQL Slow Query] (${duration}ms): ${text.replace(/\s+/g, ' ').slice(0, 100)}...`);
  }
  return res;
}

export async function getClient(): Promise<PoolClient> {
  return await pool.connect();
}
