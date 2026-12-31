export const FILE_LIMIT=20*1024*1024;
export const ACCOUNT_LIMIT=60*1024*1024;
export const GLOBAL_LIMIT=800*1024*1024;
export const FILE_COUNT_LIMIT=100;
export function libraryRepository(pool,{managed=false}={}){
  return {
    async hasSavedMaterials(user){
      const {rows:[r]}=await pool.query('SELECT EXISTS(SELECT 1 FROM bloom_library_documents WHERE user_id=$1) OR EXISTS(SELECT 1 FROM bloom_library_files WHERE user_id=$1) AS saved',[user]);
      return r.saved;
    },
    async usage(user){
      const {rows:[r]}=await pool.query('SELECT coalesce(sum(size_bytes),0) AS bytes FROM bloom_library_files WHERE user_id=$1',[user]);
      return {used:Number(r.bytes),limit:ACCOUNT_LIMIT,fileLimit:FILE_LIMIT};
    },
    async recovery(user){
      const files=(await pool.query('SELECT id,semester_id,topic_id,name,mime,category,size_bytes,status FROM bloom_library_files WHERE user_id=$1 ORDER BY created_at',[user])).rows;
      const {rows:semesters}=await pool.query('SELECT semester_id FROM bloom_library_documents WHERE user_id=$1 ORDER BY updated_at DESC',[user]);
      return {files,semesters:semesters.map(r=>r.semester_id),used:files.reduce((n,f)=>n+Number(f.size_bytes),0),limit:ACCOUNT_LIMIT};
    },
    async read(user,semester){
      const {rows}=await pool.query('SELECT revision,data FROM bloom_library_documents WHERE user_id=$1 AND semester_id=$2',[user,semester]);
      const files=(await pool.query('SELECT id,semester_id,topic_id,name,mime,category,size_bytes,status FROM bloom_library_files WHERE user_id=$1 ORDER BY created_at',[user])).rows;
      return {revision:rows[0]?.revision||0,document:rows[0]?.data||null,files,used:files.reduce((n,f)=>n+Number(f.size_bytes),0),limit:ACCOUNT_LIMIT};
    },
    async write(user,semester,revision,doc){
      const params=[user,semester,revision,JSON.stringify(doc)];
      const sql=revision===0 ?
        'INSERT INTO bloom_library_documents(user_id,semester_id,revision,data) SELECT $1,$2,1,$4::jsonb WHERE $3=0 ON CONFLICT DO NOTHING RETURNING revision' :
        'UPDATE bloom_library_documents SET data=$4::jsonb,revision=revision+1,updated_at=now() WHERE user_id=$1 AND semester_id=$2 AND revision=$3 RETURNING revision';
      return (await pool.query(sql,params)).rows[0]||null;
    },
    async reserve(f){
      const c=await pool.connect();
      try{
        await c.query('BEGIN');
        await c.query('SELECT id FROM bloom_library_quota_lock WHERE id=1 FOR UPDATE');
        if(managed&&!(await c.query('SELECT 1 FROM bloom_plus_seats WHERE user_id=$1',[f.user])).rows.length){
          await c.query('ROLLBACK');return false;
        }
        const {rows:[u]}=await c.query('SELECT coalesce(sum(size_bytes),0) AS total,coalesce(sum(size_bytes) FILTER (WHERE user_id=$1),0) AS personal,count(*) FILTER (WHERE user_id=$1) AS count FROM bloom_library_files',[f.user]);
        if(Number(u.total)+f.size>GLOBAL_LIMIT||Number(u.personal)+f.size>ACCOUNT_LIMIT||Number(u.count)>=FILE_COUNT_LIMIT){
          await c.query('ROLLBACK');return false;
        }
        await c.query("INSERT INTO bloom_library_files(id,user_id,semester_id,topic_id,name,mime,category,size_bytes,status) VALUES($1,$2,$3,$4,$5,$6,$7,$8,'pending')",[f.id,f.user,f.semester,f.topic,f.name,f.mime,f.category,f.size]);
        await c.query('COMMIT');return true;
      }catch(e){await c.query('ROLLBACK').catch(()=>{});throw e}finally{c.release()}
    },
    async ready(user,id){await pool.query("UPDATE bloom_library_files SET status='ready',updated_at=now() WHERE user_id=$1 AND id=$2 AND status='pending'",[user,id])},
    async failed(user,id){await pool.query("UPDATE bloom_library_files SET status='failed',updated_at=now() WHERE user_id=$1 AND id=$2",[user,id])},
    async get(user,id){return (await pool.query("SELECT * FROM bloom_library_files WHERE user_id=$1 AND id=$2 AND status='ready'",[user,id])).rows[0]||null},
    async claimDelete(user,id){return (await pool.query("UPDATE bloom_library_files SET status='deleting',updated_at=now() WHERE user_id=$1 AND id=$2 AND (status IN ('ready','failed') OR (status IN ('pending','deleting') AND updated_at < now()-interval '5 minutes')) RETURNING id",[user,id])).rows[0]||null},
    async remove(user,id){await pool.query('DELETE FROM bloom_library_files WHERE user_id=$1 AND id=$2',[user,id])}
  }
}
