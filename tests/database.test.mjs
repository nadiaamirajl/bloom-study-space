import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {randomUUID} from 'node:crypto';
import pg from 'pg';
import 'dotenv/config';
import {repository} from '../server/repository.mjs';

test('optional real PostgreSQL connection and revision checks', {skip:!process.env.TEST_DATABASE_URL}, async()=>{
  // Use a separate test database, not your personal/production database.
  const pool=new pg.Pool({connectionString:process.env.TEST_DATABASE_URL,connectionTimeoutMillis:5000});
  const repo=repository(pool);
  let user;
  try{
    await pool.query(await readFile(new URL('../db/schema.sql',import.meta.url),'utf8'));
    user=await repo.upsertUser({googleSub:'test-'+randomUUID(),email:'testing@example.invalid',displayName:'Database test'});
    const data={state:{semesterName:'Test',courses:[],topics:[],exams:[],history:[]},archive:[]};
    assert.equal((await repo.writeWorkspace(user.id,0,data)).revision,1);
    assert.equal(await repo.writeWorkspace(user.id,0,data),null);
    assert.equal((await repo.readWorkspace(user.id)).workspace.state.semesterName,'Test');
  } finally {
    if(user)await pool.query('DELETE FROM bloom_users WHERE id=$1',[user.id]);
    await pool.end();
  }
});
