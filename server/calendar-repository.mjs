import {repository} from './repository.mjs';

export function calendarRepository(pool){
 return {
  async attempt(a){
   await pool.query('DELETE FROM bloom_calendar_attempts WHERE expires_at<=now() OR user_id=$1',[a.user]);
   await pool.query('INSERT INTO bloom_calendar_attempts(state_hash,browser_hash,user_id,verifier,nonce,expires_at) VALUES($1,$2,$3,$4,$5,$6)',[a.state,a.browser,a.user,a.verifier,a.nonce,a.expires]);
  },
  async consume(state,browser,user){
   const {rows}=await pool.query('DELETE FROM bloom_calendar_attempts WHERE state_hash=$1 AND browser_hash=$2 AND user_id=$3 AND expires_at>now() RETURNING verifier,nonce',[state,browser,user]);
   return rows[0]||null;
  },
  async status(user,semester){
   const {rows:[connection]}=await pool.query('SELECT refresh_cipher IS NOT NULL AS connected,calendar_id IS NOT NULL AS created FROM bloom_calendar_connections WHERE user_id=$1',[user]);
   const {rows:[p]}=await pool.query('SELECT prefs,last_sync,result FROM bloom_calendar_preferences WHERE user_id=$1 AND semester_id=$2',[user,semester]);
   return {connected:!!connection?.connected,created:!!connection?.created,prefs:p?.prefs||null,lastSync:p?.last_sync||null,result:p?.result||null};
  },
  // Serialize connect, sync and disconnect per account, including across tabs.
  async locked(user,fn){
   const c=await pool.connect();
   try{
    await c.query('BEGIN');
    await c.query('SELECT id FROM bloom_users WHERE id=$1 FOR UPDATE',[user]);
    const {rows:[row]}=await c.query('SELECT * FROM bloom_calendar_connections WHERE user_id=$1',[user]);
    const ops={
     row,
     // Reuse the checked-out transaction client (Workers have a max:1 pool).
     readWorkspace:()=>repository(c).readWorkspace(user),
     async connect(cipher){await c.query('INSERT INTO bloom_calendar_connections(user_id,refresh_cipher,connected_at) VALUES($1,$2,now()) ON CONFLICT(user_id) DO UPDATE SET refresh_cipher=EXCLUDED.refresh_cipher,connected_at=now(),updated_at=now()',[user,cipher])},
     async upgradeCipher(cipher){await c.query('UPDATE bloom_calendar_connections SET refresh_cipher=$2,updated_at=now() WHERE user_id=$1',[user,cipher])},
     async calendar(id){await c.query('UPDATE bloom_calendar_connections SET calendar_id=$2,updated_at=now() WHERE user_id=$1',[user,id])},
     async disconnect(){await c.query('UPDATE bloom_calendar_connections SET refresh_cipher=NULL,updated_at=now() WHERE user_id=$1',[user]);await c.query('DELETE FROM bloom_calendar_preferences WHERE user_id=$1',[user])},
     async save(semester,prefs,result){await c.query('INSERT INTO bloom_calendar_preferences(user_id,semester_id,prefs,result) VALUES($1,$2,$3::jsonb,$4::jsonb) ON CONFLICT(user_id,semester_id) DO UPDATE SET prefs=EXCLUDED.prefs,result=EXCLUDED.result,last_sync=now()',[user,semester,JSON.stringify(prefs),JSON.stringify(result)])}
    };
    const result=await fn(ops);await c.query('COMMIT');return result;
   }catch(e){await c.query('ROLLBACK').catch(()=>{});throw e}
   finally{c.release()}
  }
 };
}
