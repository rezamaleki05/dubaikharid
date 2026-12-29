import test from 'node:test';
import assert from 'node:assert/strict';
import { registerHooks } from 'node:module';

// Replace only Next server bindings. Exercise the actual report, pricing,
// locking, transport payload and duplicate suppression with no network.
const hooks = registerHooks({
  resolve(specifier, context, next) {
    const stub = {
      'server-only': 'export {}',
      './prisma': 'export const prisma = {}',
      './publicCatalogRevalidation': 'export function revalidatePublicCatalog() {}',
    }[specifier];
    if (typeof stub === 'string') return {shortCircuit:true,url:'data:text/javascript,'+encodeURIComponent(stub)};
    return next(specifier,context);
  },
});
const { reviewRateRisks } = await import('../src/lib/lossAlerts.js');
const { guardProduct, guardLaptop } = await import('../src/lib/profitService.js');
const { prisma } = await import('./prisma');
hooks.deregister();

test('rate reviews claim once before transport, block preview and never reprice', async t => {
  const oldEnv = process.env;
  t.after(()=>{process.env=oldEnv;});
  process.env={VERCEL_ENV:'production',LOSS_ALERTS_ENABLED:'true',TELEGRAM_ALLOW_SEND:'true',
    LOSS_ALERT_CHAT_ID:'123',LOSS_ALERT_BOT_TOKEN:'dummy'};
  const device=Object.freeze({id:'q',name:'QA',status:'AVAILABLE',priceToman:50000000,purchasePriceAed:500,extraCostsAed:0});
  let rate=80000, stored=null, sent=0, busy=false, tail=Promise.resolve();
  const tx={
    $queryRaw:async strings=>assert.match(strings[0],/pg_advisory_xact_lock/),
    product:{findMany:async()=>[]},
    laptop:{findMany:async()=>[device]},
    setting:{
      findMany:async()=>[{key:'aed_toman_rate',value:String(rate)}],
      findUnique:async()=>stored,
      upsert:async({create})=>{stored=create;},
    },
  };
  prisma.$transaction=fn=>tail=tail.then(async()=>{
    busy=true;
    try {return await fn(tx);} finally {busy=false;}
  });
  t.mock.method(globalThis,'fetch',async (url, options)=>{
    assert.equal(busy,false);
    assert.ok(stored);
    assert.equal(JSON.parse(options.body).protect_content,true);
    sent++;
    return Response.json({ok:true});
  });
  assert.equal(await reviewRateRisks(false),true);
  assert.equal(sent,0);
  rate=110000;
  process.env.VERCEL_TARGET_ENV='preview';
  assert.equal(await reviewRateRisks(false),true);
  assert.equal(stored,null);
  process.env.VERCEL_TARGET_ENV='production';
  assert.deepEqual(await Promise.all([reviewRateRisks(false),reviewRateRisks(false)]),[true,true]);
  assert.equal(sent,1);
  rate=80000;
  await reviewRateRisks(false);
  rate=120000;
  await reviewRateRisks(false);
  assert.equal(sent,2);
  assert.equal(device.priceToman,50000000);
});

test('activation checks every variant, empty products and devices with missing costs',async()=>{
  const tx={setting:{findMany:async()=>[{key:'aed_toman_rate',value:'80000'}]}};
  const hidden={id:'q',status:'hidden',supplyMode:'IRAN_STOCK',priceToman:10000};
  for(const supplyMode of ['IRAN_STOCK','EXTERNAL_DUBAI']){
    for(const variants of [[],[{id:'v',isActive:true}]]){
      tx.product={findUnique:async()=>({...hidden,supplyMode,status:'active',variants})};
      await assert.rejects(guardProduct(tx,{...hidden,supplyMode,variants},'q',Error),/تأیید/);
    }
  }
  await assert.rejects(guardLaptop(tx,{status:'INACTIVE'},{status:'AVAILABLE',priceToman:10000},Error),/هزینه/);
});
