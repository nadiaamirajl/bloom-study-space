import { randomUUID } from 'node:crypto';

export function repository(pool) {
  if (!pool) throw new Error('PostgreSQL is not configured.');
  return {
    async submitFeedback({category,area,message,replyEmail}) {
      // Atomic shared quota across serverless instances; no per-visitor identifier.
      const {rows}=await pool.query(`
        WITH quota AS (
          INSERT INTO bloom_feedback_quota (hour_start,submissions)
          VALUES (date_trunc('hour',now()),1)
          ON CONFLICT (hour_start) DO UPDATE SET submissions=bloom_feedback_quota.submissions+1
          WHERE bloom_feedback_quota.submissions<60
          RETURNING hour_start
        )
        INSERT INTO bloom_feedback (id,category,area,message,reply_email)
        SELECT $1,$2,$3,$4,$5 FROM quota RETURNING id`,
        [randomUUID(),category,area,message,replyEmail]);
      return rows[0]?.id||null;
    },
    async ready() {
      const { rows } = await pool.query(`SELECT
        to_regclass('public.bloom_users') IS NOT NULL
        AND to_regclass('public.bloom_workspaces') IS NOT NULL
        AND to_regclass('public.bloom_sessions') IS NOT NULL
        AND to_regclass('public.bloom_oauth_attempts') IS NOT NULL AS ready`);
      return rows[0]?.ready === true;
    },
    async cleanup() {
      await pool.query('DELETE FROM bloom_oauth_attempts WHERE expires_at <= now()');
      await pool.query('DELETE FROM bloom_sessions WHERE expires_at <= now()');
    },
    async createAttempt({stateHash, browserHash, verifier, nonce, expiresAt}) {
      await pool.query(
        'INSERT INTO bloom_oauth_attempts (state_hash,browser_hash,code_verifier,nonce,expires_at) VALUES ($1,$2,$3,$4,$5)',
        [stateHash,browserHash,verifier,nonce,expiresAt]
      );
    },
    async consumeAttempt(stateHash, browserHash) {
      const {rows} = await pool.query(
        'DELETE FROM bloom_oauth_attempts WHERE state_hash=$1 AND browser_hash=$2 AND expires_at>now() RETURNING code_verifier,nonce',
        [stateHash,browserHash]
      );
      return rows[0] || null;
    },
    async upsertUser(identity) {
      const {rows} = await pool.query(
        `INSERT INTO bloom_users (id,google_sub,email,display_name)
         VALUES ($1,$2,$3,$4)
         ON CONFLICT (google_sub) DO UPDATE SET email=EXCLUDED.email,
           display_name=EXCLUDED.display_name,last_login_at=now()
         RETURNING id,email,display_name`,
        [randomUUID(),identity.googleSub,identity.email,identity.displayName]
      );
      return rows[0];
    },
    async createSession(hash, userId, expiresAt) {
      await pool.query('INSERT INTO bloom_sessions (token_hash,user_id,expires_at) VALUES ($1,$2,$3)', [hash,userId,expiresAt]);
    },
    async deleteSession(hash) {
      await pool.query('DELETE FROM bloom_sessions WHERE token_hash=$1',[hash]);
    },
    async sessionUser(hash) {
      const {rows} = await pool.query(
        `SELECT u.id,u.email,u.display_name FROM bloom_sessions s
         JOIN bloom_users u ON u.id=s.user_id
         WHERE s.token_hash=$1 AND s.expires_at>now()`,
        [hash]
      );
      return rows[0] || null;
    },
    async readWorkspace(userId) {
      const {rows} = await pool.query('SELECT revision,data,updated_at FROM bloom_workspaces WHERE user_id=$1',[userId]);
      const record = rows[0];
      return record ? {revision:record.revision,workspace:record.data,updatedAt:record.updated_at} :
        {revision:0,workspace:null,updatedAt:null};
    },
    async writeWorkspace(userId, revision, workspace) {
      const data = JSON.stringify(workspace);
      // PostgreSQL performs the revision test and update in one atomic statement.
      const result = revision === 0
        ? await pool.query(`INSERT INTO bloom_workspaces (user_id,revision,data)
           VALUES ($1,1,$2::jsonb) ON CONFLICT (user_id) DO NOTHING RETURNING revision,updated_at`, [userId,data])
        : await pool.query(`UPDATE bloom_workspaces SET data=$3::jsonb,revision=revision+1,updated_at=now()
           WHERE user_id=$1 AND revision=$2 RETURNING revision,updated_at`, [userId,revision,data]);
      const record = result.rows[0];
      return record ? {revision:record.revision,updatedAt:record.updated_at} : null;
    }
  };
}
