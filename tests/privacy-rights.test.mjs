import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { randomUUID } from 'node:crypto';
import { PGlite } from '@electric-sql/pglite';
import { accountReview, assertRelease, exportAccount, revokeSessions, deleteFreeAccount, restoreSuppressionCheck } from '../scripts/privacy-rights.mjs';

test('verified account operations isolate two synthetic users and block conditional deletions', async () => {
  const db = new PGlite();
  const a = randomUUID(), b = randomUUID();
  try {
    for (const name of ['schema','study-library','payments','commercial','calendar','security','feedback']) {
      await db.exec(await readFile(new URL('../db/'+name+'.sql', import.meta.url), 'utf8'));
    }
    await db.query("INSERT INTO bloom_release_environment(id,mode) VALUES(1,'staging')");
    for (const id of [a,b]) {
      await db.query('INSERT INTO bloom_users(id,google_sub,email,display_name) VALUES($1,$2,$3,$4)', [id,'google-secret-'+id,id+'@example.invalid','Synthetic']);
      await db.query("INSERT INTO bloom_workspaces(user_id,revision,data) VALUES($1,1,$2::jsonb)",[id,JSON.stringify({course:id})]);
      await db.query("INSERT INTO bloom_sessions(token_hash,user_id,expires_at) VALUES($1,$2,now()+interval '1 day')",['session-secret-'+id,id]);
    }
    await assertRelease(db,'staging');
    await assert.rejects(assertRelease(db,'production'),/Release mismatch/);
    await assert.rejects(accountReview(db,'not-a-uuid'),/Invalid account/);
    await db.query("INSERT INTO bloom_calendar_connections(user_id,refresh_cipher,calendar_id) VALUES($1,'calendar-secret','calendar-private-id')",[b]);
    await db.query("INSERT INTO bloom_payment_orders(order_id,user_id,plan_id,amount,months,state,snap_token,checkout_url) VALUES('test-order',$1,'monthly',12900,1,'paid','snap-secret','https://example.invalid/secret')",[b]);
    const own = await exportAccount(db,b);
    assert.equal(own.account.id,b);
    assert.equal(own.workspace.data.course,b);
    assert.equal(own.payments[0].order_id,'test-order');
    assert.equal(own.calendar[0].connected,true);
    for (const forbidden of ['google-secret-', 'session-secret-', 'calendar-secret','calendar-private-id','snap-secret','example.invalid/secret',a]) {
      assert.ok(!JSON.stringify(own).includes(forbidden),forbidden);
    }
    assert.equal((await accountReview(db,a)).freeDeletionEligible,true);
    assert.deepEqual((await accountReview(db,b)).blockers.sort(),['calendar_connections','payment_orders']);
    await db.query('BEGIN');
    assert.equal(await revokeSessions(db,a),1);
    await db.query('COMMIT');
    assert.equal((await accountReview(db,b)).active_sessions,1);
    assert.equal((await accountReview(db,a)).active_sessions,0);
    await db.query('BEGIN');
    await assert.rejects(deleteFreeAccount(db,b,()=>{throw Error('Must not write ledger');}),/Conditional data/);
    await db.query('ROLLBACK');
    await db.query('BEGIN');
    await assert.rejects(deleteFreeAccount(db,a,()=>{throw Error('Ledger unavailable');}),/Ledger unavailable/);
    await db.query('ROLLBACK');
    assert.equal((await accountReview(db,a)).exists,true);
    const entry={mode:'staging',id:a,status:'pending'};
    assert.deepEqual(await restoreSuppressionCheck(db,'staging',[entry]),{pending:1,present:1,checked:1,clear:false});
    await db.query('BEGIN');
    await deleteFreeAccount(db,a,async()=>{assert.equal((await accountReview(db,a)).exists,true)});
    await db.query('COMMIT');
    assert.equal((await accountReview(db,a)).exists,false);
    assert.equal((await accountReview(db,b)).exists,true);
    assert.equal((await accountReview(db,b)).payment_orders,1);
    assert.deepEqual(await restoreSuppressionCheck(db,'staging',[{...entry,status:'completed'}]),{pending:0,present:0,checked:1,clear:true});
    await db.query("INSERT INTO bloom_users(id,google_sub,email,display_name) VALUES($1,$2,'restored@example.invalid','Restored')",[a,a]);
    assert.equal((await restoreSuppressionCheck(db,'staging',[{...entry,status:'completed'}])).clear,false);
  } finally { await db.close(); }
});

test('privacy entry, account request and current bilingual policy remain linked',async()=>{
  const html=await readFile(new URL('../public/index.html',import.meta.url),'utf8');
  const privacy=await readFile(new URL('../public/privacy.html',import.meta.url),'utf8');
  const cloud=await readFile(new URL('../public/js/cloud.js',import.meta.url),'utf8');
  assert.match(html,/href="\/privacy"/);
  assert.match(html,/href="\/terms"/);
  assert.match(html,/Signing out does not erase saved local copies/);
  assert.match(cloud,/href="\/privacy-request\?type=delete"/);
  assert.match(cloud,/href="\/privacy-request"/);
  assert.doesNotMatch(cloud,/href="\/feedback\?category=privacy"/);
  assert.match(privacy,/id="privacy-id" lang="id"/);
  assert.match(privacy,/Optional product analytics are paused in this release/);
  assert.doesNotMatch(privacy,/https:\/\/bloom-study-space\.vercel\.app/);
});
