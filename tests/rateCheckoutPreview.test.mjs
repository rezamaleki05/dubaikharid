import test from 'node:test';
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { randomUUID } from 'node:crypto';

const origin = process.env.UNIFIED_PRICING_TEST_ORIGIN;
const connection = process.env.UNIFIED_PRICING_TEST_DATABASE_URL;
test('concurrent AED writer and checkout cannot mix rate snapshots', {skip: !origin || !connection}, async t => {
    assert.equal(origin,'http://localhost:3112');
    assert.equal(new URL(connection).pathname,'/neondb');
    assert.equal(new URL(connection).hostname,'ep-young-sound-aseuwxa1-pooler.c-4.eu-central-1.aws.neon.tech');
    const {Client}=createRequire(import.meta.url)('pg');
    const writer=new Client({connectionString:connection});
    await writer.connect();
    t.after(()=>writer.end());
    const key='qa_rate_'+randomUUID().replaceAll('-','');
    const device=await writer.query(`SELECT id FROM "Laptop" WHERE id LIKE 'qa-profit-%-b' AND status='AVAILABLE' ORDER BY id LIMIT 1`);
    assert.equal(device.rowCount,1);
    const body={customer:{name:'QA isolated checkout',phone:'09991234567',address:'Preview only no shipment'},
      items:[{laptopId:device.rows[0].id,quantity:1}],paymentMethod:'CARD',expectedTotalToman:'1'};
    const send=()=>fetch(origin+'/api/orders',{method:'POST',headers:{'Content-Type':'application/json',Origin:origin,'Idempotency-Key':key},body:JSON.stringify(body)});
    const initial=await send();
    assert.equal(initial.status,409);
    const reason=(await initial.json()).code;
    assert.equal(reason,'PRICE_CHANGED');
    let pending,waiting=false;
    try {
      await writer.query('BEGIN');
      await writer.query("SET LOCAL idle_in_transaction_session_timeout='12s'");
      const changed=await writer.query(`UPDATE "Setting" SET value='200000' WHERE key='aed_toman_rate'`);
      assert.equal(changed.rowCount,1);
      pending=send();
      const deadline=Date.now()+3500;
      do {
        await writer.query('SELECT pg_stat_clear_snapshot()');
        const lock=await writer.query(`SELECT EXISTS (SELECT 1 FROM pg_stat_activity WHERE pg_backend_pid()=ANY(pg_blocking_pids(pid)) AND query ILIKE '%FOR SHARE%') AS waiting`);
        waiting=lock.rows[0].waiting;
        if (!waiting) await new Promise(resolve=>setTimeout(resolve,80));
      } while (!waiting && Date.now()<deadline);
    } finally {
      await writer.query('ROLLBACK');
    }
    const response=await pending;
    assert.equal(waiting,true);
    assert.equal(response.status,409);
    assert.equal((await response.json()).code,reason);
    assert.equal((await writer.query('SELECT id FROM "Order" WHERE "idempotencyKey"=$1',[key])).rowCount,0);
  });

test('concurrent price and AED changes cannot accept a legacy tab without confirmation', {skip: !origin || !connection}, async t => {
  assert.equal(origin, 'http://localhost:3112');
  assert.equal(new URL(connection).hostname, 'ep-young-sound-aseuwxa1-pooler.c-4.eu-central-1.aws.neon.tech');
  assert.equal(new URL(connection).pathname, '/neondb');
  const {Client} = createRequire(import.meta.url)('pg');
  const writer = new Client({connectionString: connection});
  await writer.connect();
  t.after(() => writer.end());
  const {rows: [device]} = await writer.query(`SELECT id FROM "Laptop" WHERE id LIKE 'qa-profit-%-b' AND status='AVAILABLE' ORDER BY id LIMIT 1`);
  const key = 'qa_missing_' + randomUUID().replaceAll('-', '');
  let pending, waiting = false;
  try {
    await writer.query('BEGIN');
    await writer.query("SET LOCAL idle_in_transaction_session_timeout='15s'");
    await writer.query('UPDATE "Laptop" SET "priceToman"="priceToman"+1000000 WHERE id=$1', [device.id]);
    await writer.query(`UPDATE "Setting" SET value='83000' WHERE key='aed_toman_rate'`);
    pending = fetch(origin+'/api/orders', {
      method: 'POST',
      headers: {'Content-Type':'application/json',Origin:origin,'Idempotency-Key':key},
      body: JSON.stringify({customer:{name:'Preview legacy tab',phone:'09991234567',address:'Preview only no shipment'},
        items:[{laptopId:device.id,quantity:1}],paymentMethod:'CARD'}),
    });
    const deadline = Date.now()+6000;
    do {
      await writer.query('SELECT pg_stat_clear_snapshot()');
      const {rows: [lock]} = await writer.query(`SELECT EXISTS (SELECT 1 FROM pg_stat_activity WHERE pg_backend_pid()=ANY(pg_blocking_pids(pid)) AND query ILIKE '%FOR SHARE%') AS waiting`);
      waiting = lock.waiting;
      if (!waiting) await new Promise(resolve=>setTimeout(resolve,100));
    } while (!waiting && Date.now()<deadline);
  } finally {
    await writer.query('ROLLBACK');
  }
  const response = await pending;
  assert.equal(waiting,true);
  assert.equal(response.status,409);
  assert.equal((await response.json()).code,'PRICE_CHANGED');
  assert.equal((await writer.query('SELECT id FROM "Order" WHERE "idempotencyKey"=$1',[key])).rowCount,0);
});
