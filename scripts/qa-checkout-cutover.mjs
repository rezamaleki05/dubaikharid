// Run explicitly against the dedicated Preview, never in parallel with fixture suites.
import {Client} from 'pg';
import assert from 'node:assert/strict';
import {requireAdmission} from '../src/lib/checkoutMaintenance.js';

const url = new URL(process.env.DIRECT_URL);
assert.equal(url.hostname.split('.')[0], 'ep-young-sound-aseuwxa1');
assert.equal(url.pathname,'/neondb');
const clients = [1,2,3].map(()=>new Client({connectionString:url.href,statement_timeout:12000}));
const [writer,operator,observer] = clients;
const gate = 'dk_cutover.control';
const tx = {$queryRaw: async ([sql]) => (await writer.query(sql)).rows};
async function blocked(sql,message) {
  await writer.query('BEGIN');
  try { await assert.rejects(writer.query(sql), message); }
  finally { await writer.query('ROLLBACK'); }
}
let restore=false;
try {
  await Promise.all(clients.map(async c=>{
    await c.connect();
    assert.equal((await c.query("SELECT current_setting('neon.branch_id') id")).rows[0].id,'br-odd-morning-aseii2h4');
  }));
  assert.equal((await operator.query('SELECT paused FROM dk_cutover.control')).rows[0].paused,false);
  await blocked('INSERT INTO "Order" DEFAULT VALUES',/CHECKOUT_MAINTENANCE/);
  for (const pricing of [false,true]) {
    await writer.query('BEGIN');
    await requireAdmission(tx,pricing);
    restore=true;
    const pids=await Promise.all([writer,operator].map(async c=>(await c.query('SELECT pg_backend_pid() pid')).rows[0].pid));
    const pause=operator.query('UPDATE dk_cutover.control SET paused=true');
    try {
      let waiting=false;
      for(let i=0;i<12&&!waiting;i++) {
        waiting=(await observer.query('SELECT $1::int = ANY(pg_blocking_pids($2)) waiting',pids)).rows[0].waiting;
      }
      assert.ok(waiting,'pause must drain earlier writers');
    } finally {
      await writer.query('ROLLBACK');
      await pause;
    }
    await assert.rejects(requireAdmission(tx,pricing),{code:pricing?'PRICING_MAINTENANCE':'CHECKOUT_MAINTENANCE'});
    await blocked('INSERT INTO "Order" DEFAULT VALUES',/CHECKOUT_MAINTENANCE/);
    for(const sql of [
      'UPDATE "Product" SET "priceToman"="priceToman"+1',
      'UPDATE "ProductVariant" SET "discountPercentOverride"=1',
      'UPDATE "Laptop" SET "priceToman"=1',
      'UPDATE "Setting" SET value=value WHERE key=\'aed_toman_rate\'',
      'UPDATE "Setting" SET value=value WHERE key LIKE \'cost:%\'',
      'INSERT INTO "PurchaseRequest" ("finalToman") VALUES (100)',
    ]) await blocked(sql,/PRICING_MAINTENANCE/);
    await operator.query('BEGIN');
    try {
      await operator.query('UPDATE dk_cutover.control SET pricing_xid=txid_current() WHERE paused');
      assert.equal((await operator.query('UPDATE "Product" SET "discountPolicy"="discountPolicy" WHERE id=$1',['cmuucn84r000304ld8kncox78'])).rowCount,1);
      await assert.rejects(operator.query('INSERT INTO "Order" DEFAULT VALUES'),/CHECKOUT_MAINTENANCE/);
    } finally {await operator.query('ROLLBACK');}
    await writer.query('BEGIN');
    try {
      for(const table of ['Order','Payment','Laptop']){
        const result=await writer.query(`UPDATE "${table}" SET status=status WHERE id=(SELECT id FROM "${table}" LIMIT 1)`);
        assert.equal(result.rowCount,1);
      }
    } finally {await writer.query('ROLLBACK');}
    await operator.query(`UPDATE ${gate} SET paused=false`);
    restore=false;
    await writer.query('BEGIN');
    await requireAdmission(tx,pricing);
    await writer.query('ROLLBACK');
    console.log(pricing?'pricing':'order','drain, freeze, existing status updates and retry passed');
  }
} finally {
  await writer.end();
  if(restore) await operator.query('UPDATE dk_cutover.control SET paused=false');
  await Promise.all([observer.end(),operator.end()]);
}
