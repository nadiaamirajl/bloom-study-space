import 'dotenv/config';
import pg from 'pg';
import { mkdir, lstat, writeFile, rename, readFile, readdir } from 'node:fs/promises';
import { homedir } from 'node:os';
import { join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { reviewAccount } from './privacy-review.mjs';

const uuid = /^[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i;
const casePattern = /^[a-z0-9_-]{8,64}$/i;
const modes = new Set(['staging', 'production']);

export async function assertRelease(db, mode) {
  if (!modes.has(mode) || (await db.query('SELECT mode FROM bloom_release_environment WHERE id=1')).rows[0]?.mode !== mode) {
    throw Error('Release mismatch.');
  }
}

export async function accountReview(db, id) {
  if (!uuid.test(id || '')) throw Error('Invalid account UUID.');
  const summary = await reviewAccount(db, id);
  const { rows: [calendar] } = await db.query(`SELECT
    (SELECT count(*)::int FROM bloom_calendar_connections WHERE user_id=$1) AS calendar_connections,
    (SELECT count(*)::int FROM bloom_calendar_preferences WHERE user_id=$1) AS calendar_preferences,
    (SELECT count(*)::int FROM bloom_calendar_attempts WHERE user_id=$1) AS calendar_attempts`, [id]);
  const blockers = Object.entries({ ...calendar, payment_orders: summary.payment_orders,
    seats: summary.seats, files: summary.files, library_documents: summary.library_documents })
    .filter(([, count]) => count > 0).map(([name]) => name);
  return { ...summary, ...calendar, blockers, freeDeletionEligible: summary.exists && blockers.length === 0 };
}

export async function exportAccount(db, id) {
  if (!uuid.test(id || '')) throw Error('Invalid account UUID.');
  const account = (await db.query('SELECT id,email,display_name,created_at,last_login_at FROM bloom_users WHERE id=$1', [id])).rows[0];
  if (!account) throw Error('Account not found.');
  const rows = async sql => (await db.query(sql, [id])).rows;
  return {
    version: 1, exportedAt: new Date().toISOString(), account,
    workspace: (await rows('SELECT revision,data,updated_at FROM bloom_workspaces WHERE user_id=$1'))[0] || null,
    libraryDocuments: await rows('SELECT semester_id,revision,data,updated_at FROM bloom_library_documents WHERE user_id=$1'),
    libraryFiles: await rows('SELECT id,semester_id,topic_id,name,mime,category,size_bytes,status,created_at,updated_at FROM bloom_library_files WHERE user_id=$1'),
    payments: await rows('SELECT order_id,plan_id,amount,months,state,transaction_id,created_at,updated_at,access_from,access_until,terms_version FROM bloom_payment_orders WHERE user_id=$1'),
    calendar: await rows('SELECT connected_at,updated_at,refresh_cipher IS NOT NULL AS connected FROM bloom_calendar_connections WHERE user_id=$1'),
    calendarPreferences: await rows('SELECT semester_id,prefs,last_sync,result FROM bloom_calendar_preferences WHERE user_id=$1'),
    exclusions: ['Authentication credentials and tokens', 'Actual library file bytes', 'Independent feedback records', 'Provider-side records and backups', 'Local browser-only data']
  };
}

export async function revokeSessions(db, id) {
  if (!uuid.test(id || '')) throw Error('Invalid account UUID.');
  if (!(await db.query('SELECT id FROM bloom_users WHERE id=$1 FOR UPDATE', [id])).rows.length) throw Error('Account not found.');
  return (await db.query('DELETE FROM bloom_sessions WHERE user_id=$1', [id])).rowCount ?? 0;
}

export async function deleteFreeAccount(db, id, recordPending) {
  if (!uuid.test(id || '') || typeof recordPending !== 'function') throw Error('Deletion requires a durable case record.');
  if (!(await db.query('SELECT id FROM bloom_users WHERE id=$1 FOR UPDATE', [id])).rows.length) throw Error('Account not found.');
  const review = await accountReview(db, id);
  if (!review.freeDeletionEligible) throw Error('Conditional data requires manual handling.');
  // Record suppression before the database changes; an interrupted case must be reconciled.
  await recordPending();
  const result = await db.query('DELETE FROM bloom_users WHERE id=$1 RETURNING id', [id]);
  if (result.rows.length !== 1) throw Error('Unexpected deletion result.');
}

export async function restoreSuppressionCheck(db, mode, entries) {
  await assertRelease(db, mode);
  const result = { pending: 0, present: 0, checked: 0 };
  for (const entry of entries) {
    if (!modes.has(entry.mode) || !uuid.test(entry.id || '') || !['pending','completed'].includes(entry.status)) throw Error('Invalid suppression ledger.');
    if (entry.mode !== mode) continue;
    result.checked++;
    if (entry.status === 'pending') result.pending++;
    if ((await db.query('SELECT id FROM bloom_users WHERE id=$1', [entry.id])).rows.length) result.present++;
  }
  return { ...result, clear: result.pending === 0 && result.present === 0 };
}

async function privateDirectory() {
  const directory = join(homedir(), '.bloom-privacy');
  await mkdir(directory, { mode: 0o700, recursive: true });
  const info = await lstat(directory);
  if (!info.isDirectory() || info.isSymbolicLink() || (info.mode & 0o077)) throw Error('Privacy directory must be private (0700).');
  return directory;
}

async function privateWrite(file, content) {
  await writeFile(file, JSON.stringify(content, null, 2) + '\n', { flag: 'wx', mode: 0o600, flush: true });
}

async function ledgerEntries(directory) {
  const entries = [];
  for (const filename of await readdir(directory)) {
    const match = /^case-([a-z0-9_-]+)\.(pending|completed)\.json$/i.exec(filename);
    if (!match) continue;
    const path = join(directory, filename);
    const info = await lstat(path);
    if (!info.isFile() || info.isSymbolicLink() || (info.mode & 0o077)) throw Error('Unsafe ledger file.');
    const entry = JSON.parse(await readFile(path, 'utf8'));
    if (entry.case !== match[1]) throw Error('Ledger case mismatch.');
    entries.push({ ...entry, status: match[2] });
  }
  return entries;
}

async function main() {
  const [action, mode, id, caseId, confirmation] = process.argv.slice(2);
  const actions = ['review','export','revoke','delete','restore-check'];
  if (!actions.includes(action) || !modes.has(mode)) throw Error('Invalid arguments.');
  if (action !== 'restore-check' && (!uuid.test(id || '') || !casePattern.test(caseId || ''))) throw Error('Verified UUID and case reference required.');
  if (['revoke','delete'].includes(action) && confirmation !== `CONFIRM-${mode}-${id}-${caseId}`) throw Error('Explicit case confirmation required.');
  const directory = await privateDirectory();
  const url = action === 'restore-check' ? process.env.BLOOM_RESTORE_DATABASE_URL : process.env[(mode === 'production' ? 'BLOOM_LIVE_' : 'BLOOM_STAGE_')+'DATABASE_URL'];
  if (!url) throw Error('Database URL missing.');
  if (action === 'restore-check') {
    const target = new URL(url);
    if (!['127.0.0.1','localhost','[::1]'].includes(target.hostname) || !/^\/bloom_restore_[a-z0-9_]+$/.test(target.pathname)) throw Error('Restore check requires a local drill database.');
  }
  const db = new pg.Client({ connectionString: url, connectionTimeoutMillis: 5000, statement_timeout: 15000 });
  let pending, completed;
  try {
    await db.connect();
    await db.query(['revoke','delete'].includes(action) ? 'BEGIN' : 'BEGIN ISOLATION LEVEL REPEATABLE READ READ ONLY');
    await assertRelease(db, mode);
    if (action === 'review') console.log(JSON.stringify(await accountReview(db, id), null, 2));
    if (action === 'export') {
      const exported = await exportAccount(db, id);
      await privateWrite(join(directory, `export-${caseId}.json`), { ...exported, release: mode, case: caseId });
    }
    if (action === 'revoke') console.log('Sessions revoked:', await revokeSessions(db, id));
    if (action === 'delete') {
      const entries = await ledgerEntries(directory);
      if (entries.some(e => e.case === caseId || (e.mode === mode && e.id === id))) throw Error('Existing case must be reconciled first.');
      pending = join(directory, `case-${caseId}.pending.json`);
      completed = join(directory, `case-${caseId}.completed.json`);
      await deleteFreeAccount(db, id, () => privateWrite(pending, { case: caseId, mode, id, createdAt: new Date().toISOString() }));
    }
    if (action === 'restore-check') {
      const entries = await ledgerEntries(directory);
      const summary = await restoreSuppressionCheck(db, mode, entries);
      console.log(JSON.stringify(summary, null, 2));
      if (!summary.clear) throw Error('Restore suppression needs review.');
    }
    await db.query('COMMIT');
    if (pending) await rename(pending, completed);
    if (action === 'export') console.log('Export written privately to ~/.bloom-privacy. Review and deliver securely; do not upload it.');
    if (action === 'delete') console.log('Free account removed from this release. Preserve the suppression ledger; provider and browser copies require separate handling.');
  } catch (error) {
    await db.query('ROLLBACK').catch(() => {});
    throw error;
  } finally { await db.end().catch(() => {}); }
}

if (process.argv[1] && fileURLToPath(import.meta.url) === resolve(process.argv[1])) {
  main().catch(() => {
    console.error('Privacy operation stopped. Check release, verified case, database configuration and private directory. If a pending case exists, reconcile it before retrying. See docs/PRIVACY-OPERATIONS.md.');
    process.exitCode = 1;
  });
}
