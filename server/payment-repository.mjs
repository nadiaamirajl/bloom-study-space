import {randomUUID} from 'node:crypto';
import {ACCOUNT_LIMIT,GLOBAL_LIMIT} from './library-repository.mjs';
import {savedSnapToken} from './midtrans.mjs';
export const TERMS_VERSION='2026-12-31-r30a';
export const PLANS=Object.freeze({
  monthly:Object.freeze({id:'monthly',label:'Monthly pass',amount:12900,months:1}),
  semester:Object.freeze({id:'semester',label:'Semester pass',amount:49000,months:6})
});
const publicOrder=o=>({id:o.order_id,plan:o.plan_id,amount:o.amount,state:o.state,snapToken:savedSnapToken(o,o.order_id.startsWith('bloom-live-')),createdAt:o.created_at,accessFrom:o.access_from,accessUntil:o.access_until});
export function paymentRepository(pool,{live=false,managed=false,maxAccounts=10}={}){
  const prefix=live?'bloom-live-':'bloom-sbx-';
  const pattern=prefix+'%';
  const orderID=()=>prefix+randomUUID();

  async function locked(user,fn){
    const c=await pool.connect();
    try{
      await c.query('BEGIN');
      await c.query('SELECT id FROM bloom_users WHERE id=$1 FOR UPDATE',[user]);
      const result=await fn(c);
      await c.query('COMMIT');return result;
    }catch(e){await c.query('ROLLBACK').catch(()=>{});throw e}
    finally{c.release()}
  }
  async function entitlement(user){
    // Only a currently valid, verified, non-refunded grant counts.
    const {rows}=await pool.query("SELECT access_from,access_until,now() AS checked_at FROM bloom_payment_orders WHERE user_id=$1 AND state='paid' AND access_until>now() AND order_id LIKE $2 ORDER BY access_from",[user,pattern]);
    // Report the end of continuous access, not a future disconnected grant after a refund.
    let until=null;
    for(const r of rows){
      const boundary=until||r.checked_at;
      if(r.access_from>boundary)break;
      if(!until||r.access_until>until)until=r.access_until;
    }
    return {active:!!until,expiresAt:until};
  }
  return {
    entitlement,
    async summary(user){
      const {rows}=await pool.query('SELECT * FROM bloom_payment_orders WHERE user_id=$1 AND order_id LIKE $2 ORDER BY created_at DESC LIMIT 30',[user,pattern]);
      return {entitlement:await entitlement(user),orders:rows.map(publicOrder)};
    },
    async hasHistory(user){
      return !!(await pool.query("SELECT 1 FROM bloom_payment_orders WHERE user_id=$1 AND order_id LIKE $2 AND access_from IS NOT NULL LIMIT 1",[user,pattern])).rows.length;
    },
    async capacity(user){
      if(!managed)return {limited:false};
      const {rows:[v]}=await pool.query('SELECT count(*)::int AS n,coalesce(bool_or(user_id=$1),false) AS reserved FROM bloom_plus_seats',[user]);
      return {limited:!v.reserved&&v.n>=maxAccounts};
    },
    reserve(user,plan,termsVersion){return locked(user,async c=>{
      if(managed){
        await c.query('SELECT id FROM bloom_library_quota_lock WHERE id=1 FOR UPDATE');
        const {rows:[v]}=await c.query('SELECT count(*)::int AS n,coalesce(bool_or(user_id=$1),false) AS reserved FROM bloom_plus_seats',[user]);
        if(!v.reserved){
          const {rows:[used]}=await c.query('SELECT coalesce(sum(size_bytes),0) AS bytes FROM bloom_library_files WHERE user_id<>$1 AND user_id NOT IN (SELECT user_id FROM bloom_plus_seats)',[user]);
          if(v.n>=maxAccounts||(v.n+1)*ACCOUNT_LIMIT+Number(used.bytes)>GLOBAL_LIMIT)return {soldOut:true};
        }
        const {rows:[unfinished]}=await c.query("SELECT * FROM bloom_payment_orders WHERE user_id=$1 AND order_id LIKE $2 AND state IN ('creating','pending','review') ORDER BY created_at DESC LIMIT 1",[user,pattern]);
        if(unfinished)return unfinished.plan_id===plan.id&&unfinished.state==='pending'&&unfinished.checkout_url?{order:unfinished,reused:true}:{pendingOther:true};
      }

      const {rows:[existing]}=await c.query("SELECT * FROM bloom_payment_orders WHERE user_id=$1 AND plan_id=$2 AND order_id LIKE $3 AND ((state='pending' AND checkout_url IS NOT NULL AND created_at>now()-interval '24 hours') OR (state='creating' AND created_at>now()-interval '2 minutes')) ORDER BY created_at DESC LIMIT 1",[user,plan.id,pattern]);
      if(existing)return {order:existing,reused:true};
      const {rows:[count]}=await c.query("SELECT count(*)::int AS n FROM bloom_payment_orders WHERE user_id=$1 AND order_id LIKE $2 AND created_at>now()-interval '1 hour'",[user,pattern]);
      if(count.n>=10)return {limited:true};
      if(managed)await c.query('INSERT INTO bloom_plus_seats(user_id) VALUES($1) ON CONFLICT DO NOTHING',[user]);
      const {rows:[order]}=managed?
        await c.query('INSERT INTO bloom_payment_orders(order_id,user_id,plan_id,amount,months,terms_version) VALUES($1,$2,$3,$4,$5,$6) RETURNING *',[orderID(),user,plan.id,plan.amount,plan.months,termsVersion]):
        await c.query('INSERT INTO bloom_payment_orders(order_id,user_id,plan_id,amount,months) VALUES($1,$2,$3,$4,$5) RETURNING *',[orderID(),user,plan.id,plan.amount,plan.months]);
      return {order,reused:false};
    });},
    async checkoutReady(user,id,url,token){
      const {rows:[o]}=await pool.query("UPDATE bloom_payment_orders SET checkout_url=$3,snap_token=$4,state=CASE WHEN state='creating' THEN 'pending' ELSE state END,updated_at=now() WHERE user_id=$1 AND order_id=$2 RETURNING *",[user,id,url,token]);
      return publicOrder(o);
    },
    async checkoutFailed(user,id){await pool.query("UPDATE bloom_payment_orders SET state='failed',updated_at=now() WHERE user_id=$1 AND order_id=$2 AND state='creating'",[user,id]);},
    async find(user,id){const {rows:[o]}=await pool.query('SELECT * FROM bloom_payment_orders WHERE user_id=$1 AND order_id=$2 AND order_id LIKE $3',[user,id,pattern]);return o;},
    async findForWebhook(id){const {rows:[o]}=await pool.query('SELECT * FROM bloom_payment_orders WHERE order_id=$1 AND order_id LIKE $2',[id,pattern]);return o;},
    publicOrder,
    reconcile(user,id,result){return locked(user,async c=>{
      const {rows:[o]}=await c.query('SELECT * FROM bloom_payment_orders WHERE user_id=$1 AND order_id=$2 AND order_id LIKE $3 FOR UPDATE',[user,id,pattern]);
      if(!o)return null;
      if(!result)return publicOrder(o); // Snap token exists before payment method is selected.
      if(o.transaction_id&&o.transaction_id!==result.transactionId)throw Error('Transaction ID mismatch');
      if(o.state==='refunded'||o.access_from&&['canceled','denied'].includes(o.state))return publicOrder(o);
      // Never downgrade a verified grant on an older pending/failed status.
      if(o.access_from&&!['refunded','canceled','denied'].includes(result.state))return publicOrder(o);
      if(result.state==='paid'){
        // Account lock serializes grants, including simultaneous different orders.
        // Calendar months, calculated in UTC. Renewals extend the existing pass.
        const {rows:[grant]}=await c.query(
          "SELECT greatest(now(),coalesce(max(access_until) FILTER (WHERE state='paid'),now())) AS start FROM bloom_payment_orders WHERE user_id=$1 AND order_id LIKE $2",[user,pattern]);
        const {rows:[paid]}=await c.query(
          "UPDATE bloom_payment_orders SET state='paid',transaction_id=$3,access_from=$4::timestamptz,access_until=(($4::timestamptz AT TIME ZONE 'UTC')+make_interval(months=>months)) AT TIME ZONE 'UTC',updated_at=now() WHERE user_id=$1 AND order_id=$2 RETURNING *",[user,id,result.transactionId,grant.start]);
        return publicOrder(paid);
      }
      const {rows:[updated]}=await c.query("UPDATE bloom_payment_orders SET state=$3,transaction_id=$4,updated_at=now() WHERE user_id=$1 AND order_id=$2 RETURNING *",[user,id,result.state,result.transactionId]);
      return publicOrder(updated);
    });}
  }
}
