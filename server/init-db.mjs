import { readFile } from 'node:fs/promises';
import pg from 'pg';
import { config } from './config.mjs';
if (!config.databaseUrl) {
  console.error('DATABASE_URL is missing. Copy .env.example to .env first.');
  process.exit(1);
}
const pool = new pg.Pool({connectionString:config.databaseUrl,connectionTimeoutMillis:5000});
try {
  const sql = await readFile(new URL('../db/schema.sql', import.meta.url), 'utf8');
  await pool.query(sql);
  console.log('Bloom database ready: users, workspaces, sessions and OAuth attempts.');
} catch (error) {
  console.error('Database setup failed:', error.code || error.message);
  console.error('Check that PostgreSQL is running, the bloom database exists, and DATABASE_URL is correct.');
  process.exitCode = 1;
} finally {
  await pool.end();
}
