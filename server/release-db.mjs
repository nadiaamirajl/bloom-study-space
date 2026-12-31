export async function initializeRelease(pool,mode){
  const c=await pool.connect();
  try{
    await c.query('BEGIN');
    await c.query('LOCK TABLE bloom_release_environment IN EXCLUSIVE MODE');
    const {rows:[row]}=await c.query('SELECT mode FROM bloom_release_environment WHERE id=1');
    if(row&&row.mode!==mode)throw Error('Database belongs to a different Bloom release. Use a separate database.');
    if(!row&&mode!=='local'){
      const {rows:[o]}=await c.query('SELECT count(*)::int AS n FROM bloom_payment_orders');
      const {rows:[f]}=await c.query('SELECT count(*)::int AS n FROM bloom_library_files');
      if(o.n||f.n)throw Error('Managed release needs a database without previous test payment or storage records. Back up before migration.');
    }
    await c.query('INSERT INTO bloom_release_environment(id,mode) VALUES(1,$1) ON CONFLICT DO NOTHING',[mode]);
    if(mode==='local'){
      await c.query("INSERT INTO bloom_plus_seats(user_id) SELECT user_id FROM bloom_library_files UNION SELECT user_id FROM bloom_payment_orders WHERE order_id LIKE 'bloom-sbx-%' AND (access_from IS NOT NULL OR state IN ('creating','pending','review')) ON CONFLICT DO NOTHING");
    }
    await c.query('COMMIT');
  }catch(e){await c.query('ROLLBACK').catch(()=>{});throw e}
  finally{c.release()}
}
export async function releaseMatches(pool,mode){
  try{return (await pool.query('SELECT mode FROM bloom_release_environment WHERE id=1')).rows[0]?.mode===mode}
  catch{return false}
}
