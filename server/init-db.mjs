import { readFile } from 'node:fs/promises';
import pg from 'pg';
import { config } from './config.mjs';
import {initializeRelease} from './release-db.mjs';
if (!config.databaseUrl) {
  console.error('DATABASE_URL is missing. Copy .env.example to .env first.');
  process.exit(1);
}
const pool = new pg.Pool({connectionString:config.databaseUrl,connectionTimeoutMillis:5000});
try {
  const sql = await readFile(new URL('../db/schema.sql', import.meta.url), 'utf8');
  await pool.query(sql);
  await pool.query(await readFile(new URL('../db/feedback.sql', import.meta.url), 'utf8'));
  await pool.query(await readFile(new URL('../db/study-library.sql', import.meta.url), 'utf8'));
  await pool.query(await readFile(new URL('../db/payments.sql', import.meta.url), 'utf8'));
  await pool.query(await readFile(new URL('../db/calendar.sql', import.meta.url), 'utf8'));
  await pool.query(await readFile(new URL('../db/commercial.sql', import.meta.url), 'utf8'));
  await pool.query(await readFile(new URL('../db/security.sql', import.meta.url), 'utf8'));
  if(config.release.managed||config.release.local)await initializeRelease(pool,config.release.mode);
  console.log('Bloom database ready: users, workspaces, sessions, OAuth attempts and feedback.');
} catch (error) {
  console.error('Database setup failed:', error.code || error.message);
  console.error('Check that PostgreSQL is running, the bloom database exists, and DATABASE_URL is correct.');
  process.exitCode = 1;
} finally {
  await pool.end();
}
