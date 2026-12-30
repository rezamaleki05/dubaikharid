import test from 'node:test';import assert from 'node:assert/strict';import fs from 'node:fs';import {createRequire} from 'node:module';import {randomUUID,randomInt} from 'node:crypto';
const origin=process.env.UNIFIED_PRICING_TEST_ORIGIN,connection=process.env.UNIFIED_PRICING_TEST_DATABASE_URL,statePath=process.env.UNIFIED_PRICING_TEST_STATE_PATH,credentialsPath=process.env.UNIFIED_PRICING_TEST_CREDENTIALS_PATH;
const enabled=Boolean(origin&&connection&&statePath&&credentialsPath);
test('isolated pricing Preview: persistence, inheritance, SEO, schedules, checkout locks and concurrency',{skip:!enabled,timeout:480000},async t=>{
 if(origin!=='http://localhost:3112'){const deployment=JSON.parse(fs.readFileSync(process.env.UNIFIED_PRICING_TEST_DEPLOYMENT_PATH,'utf8'));assert.equal(deployment.target,'preview');assert.equal(deployment.projectId,'prj_gbrXXb1uKlTrpyKKHU0an4kSs0R2');assert.equal(origin,'https://'+deployment.url);}const u=new URL(connection);assert.match(u.hostname,/^ep-young-sound-aseuwxa1(?:-pooler)?\.c-4\.eu-central-1\.aws\.neon\.tech$/);assert.equal(u.pathname,'/neondb');
 const require=createRequire(import.meta.url);const{PrismaClient}=require('../src/generated/prisma/client.js');const{PrismaPg}=require('@prisma/adapter-pg');const db=new PrismaClient({adapter:new PrismaPg({connectionString:connection})});const state=JSON.parse(fs.readFileSync(statePath,'utf8'));let cookie='',protectionCookie='';const checks=[];
 if(process.env.UNIFIED_PRICING_TEST_SHARE_PATH){const share=fs.readFileSync(process.env.UNIFIED_PRICING_TEST_SHARE_PATH,'utf8').trim();assert.equal(new URL(share).origin,origin);const res=await fetch(share,{redirect:'manual'});protectionCookie=res.headers.getSetCookie().map(c=>c.split(';')[0]).join('; ');assert.ok(protectionCookie,'Private Preview access cookie required');}
 const request=(url,options={})=>fetch(url,{...options,headers:{...options.headers,...(protectionCookie?{Cookie:[protectionCookie,options.headers?.Cookie].filter(Boolean).join('; ')}:{})}});
 async function api(path,body,{auth=false,method=body?'POST':'GET',status=200,key=null}={}){const r=await request(origin+path,{method,headers:{'Content-Type':'application/json',Origin:origin,...(auth?{Cookie:cookie}:{}),'Idempotency-Key':key||'qa_pricing_'+randomUUID().replaceAll('-','')},...(body?{body:JSON.stringify(body)}:{})});const data=await r.json();assert.equal(r.status,status,path+' '+(data.error||data.code||''));return{r,data};}
 const financialSnapshot=async()=>{const report=(await api('/api/admin/financial-reports',null,{auth:true})).data;const {generatedAt,...stable}=report;assert.ok(generatedAt);return stable;};
 const html=async(path,status=200)=>{const r=await request(origin+path);assert.equal(r.status,status,path);return r.text();};
 const productSchema=h=>[...h.matchAll(/<script type="application\/ld\+json">(.*?)<\/script>/gs)].flatMap(m=>{const x=JSON.parse(m[1]);return Array.isArray(x)?x:[x]}).find(x=>x['@type']==='Product');
 const basis={verified:true,currency:'TOMAN',purchase:'3000000',shipping:'0',extras:'0',feePercent:'0'};
 const token=randomUUID().slice(0,8);
 const deviceKey='qa-profit-'+token+'-';
 const outbox=async()=>({products:await db.telegramPublication.count(),laptops:await db.laptopTelegramPublication.count()});const before=await outbox();
 try{
  const login=await api('/api/admin/auth/login',JSON.parse(fs.readFileSync(credentialsPath,'utf8')));cookie=login.r.headers.get('set-cookie').split(';')[0];
  await t.test('profit permissions, protected clone and unsafe device rejection',async()=>{
   await api('/api/admin/profit',{scope:'global',margin:'9'},{status:401});
   const badId='qa-discount-v1-laptop-b';
   const monitor=(await api('/api/admin/profit',null,{auth:true})).data;
   assert.equal(monitor.records.find(row=>row.id===badId).result.profit,'-28685000');
   await api('/api/admin/profit',null,{status:401});
   const bad=await db.laptop.findUniqueOrThrow({where:{id:badId}});
   const rejection=await api('/api/admin/laptops/'+badId,{sellingPrice:'65000000',discountPolicy:{version:1,mode:'EXACT',exactPrice:'55000000',endsAt:'2099-01-01T00:00:00Z'}},{auth:true,method:'PATCH',status:409});
   assert.match(rejection.data.error,/ضرر/);
   assert.deepEqual((await db.laptop.findUniqueOrThrow({where:{id:badId}})).discountPolicy,bad.discountPolicy);
   const denied=(await api('/api/cart/resolve',{items:[{type:'LAPTOP',id:badId,quantity:1}]})).data.data.items[0];
   assert.equal(denied.available,false);assert.equal(denied.code,'PRICE_REVIEW');assert.doesNotMatch(JSON.stringify(denied),/purchasePrice|profit|ضرر/);
  });
  // Independent new Preview-only fixtures preserve original devices and acquisition records.
  state.modelSlug='qa-pricing-safe-'+token;
  for(const suffix of ['a','b','c']){
    const original=await db.laptop.findUniqueOrThrow({where:{id:'qa-discount-v1-laptop-'+suffix}});
    await db.laptop.create({data:{id:deviceKey+suffix,name:'QA Pricing Safe '+token,brand:'QA Pricing',model:'Safe '+token,priceToman:original.priceToman,purchasePriceAed:'400',extraCostsAed:'50',discountPolicy:original.discountPolicy??undefined,status:'AVAILABLE'}});
  }
  for(const item of [state.exact,state.local,state.variants]){
   const p=await db.product.findUniqueOrThrow({where:{id:item.id},include:{variants:true}});
   assert.ok(p.slug.startsWith('qa-discount-v1-'));
   for(const v of p.variants){
    const cost=p.supplyMode==='EXTERNAL_DUBAI'?{...basis,currency:'AED',purchase:'99',until:new Date(Date.now()+86400000).toISOString()}:basis;
    const saved=await db.setting.findUnique({where:{key:'cost:'+v.id}});
    if(!saved) await api('/api/admin/profit',{...cost,scope:'cost:'+v.id},{auth:true});
    else if (cost.currency==='AED' && Date.parse(JSON.parse(saved.value).until)<Date.now()+600000) {
      // Renew only the expiry of the synthetic supplier quote, never catalog costs.
      assert.ok(['qa-discount-v1-exact','qa-discount-v1-variants'].includes(p.slug));
      const existing=JSON.parse(saved.value);
      assert.equal(existing.currency,'AED');
      await api('/api/admin/profit',{...existing,verified:true,until:cost.until,scope:'cost:'+v.id},{auth:true});
    }
   }
  }
  await t.test('Admin exact-price save/reopen and protected mutation',async()=>{await api('/api/admin/products/'+state.exact.id,{discountPolicy:{version:1,mode:'EXACT',exactPrice:'99'}},{auth:true,method:'PATCH'});const x=await api('/api/admin/products/'+state.exact.id+'/configuration',null,{auth:true});assert.equal(x.data.product.discountPolicy.mode,'EXACT');assert.equal(x.data.product.discountPolicy.exactPrice,'99.00');await api('/api/admin/products/'+state.exact.id,{discountPolicy:{version:1,mode:'NORMAL'}},{method:'PATCH',status:401});checks.push('exact99 persisted; unauthenticated write rejected');});
  await t.test('variant inheritance/override/explicit disable have independent effective AED amounts',async()=>{const x=(await api('/api/products/'+state.variants.id)).data;assert.deepEqual(x.variants.map(v=>v.pricing.discountedBasePrice).sort(),['300.00','350.00','500.00']);assert.ok(x.variants.every(v=>!Object.hasOwn(v.pricing,'commissionAmount')&&!Object.hasOwn(v.pricing,'exchangeRate')));checks.push('variant300/350/500; private financial projection');});
  await t.test('public SSR and IRR Product schema match authoritative exact pricing',async()=>{const cart=(await api('/api/cart/resolve',{items:[{type:'PRODUCT',id:state.exact.id,productVariantId:state.exact.variantIds[0],quantity:1}]})).data.data;assert.equal(cart.items[0].pricing.discountedBasePrice,'99.00');const h=await html('/product/'+state.exact.id);const schema=productSchema(h);assert.equal(schema.offers.price,(BigInt(cart.items[0].pricing.finalPriceToman)*10n).toString());assert.equal(schema.offers.priceCurrency,'IRR');assert.ok(h.includes('rel="canonical" href="https://dubaikharid.shop/product/'+state.exact.id+'"'));assert.equal(schema.description.includes('**'),false);assert.ok(h.includes('99'));checks.push('SSR/schema/canonical/description');});
  await t.test('genuine effective prices are used for catalog sorts and sale selection',async()=>{const x=(await api('/api/products?search=QA%20Pricing&sale=true&sort=price_asc&limit=60')).data;assert.ok(x.data.some(p=>p.id===state.exact.id));const prices=x.data.map(p=>p.priceSummary?.minimumFinalPriceToman).filter(Boolean).map(BigInt);assert.ok(prices.every((p,i)=>!i||p>=prices[i-1]));checks.push('effective sort and sale filter');});
  await t.test('expired external promotions require source review and disappear from sale',async()=>{try{await api('/api/admin/products/'+state.exact.id,{discountPolicy:{version:1,mode:'EXACT',exactPrice:'99',endsAt:new Date(Date.now()+10000).toISOString()}},{auth:true,method:'PATCH'});await new Promise(r=>setTimeout(r,10100));const cart=(await api('/api/cart/resolve',{items:[{type:'PRODUCT',id:state.exact.id,productVariantId:state.exact.variantIds[0],quantity:1}]})).data.data;assert.equal(cart.items[0].available,false);assert.equal(cart.items[0].code,'PRICE_REVIEW_REQUIRED');const schema=productSchema(await html('/product/'+state.exact.id));assert.equal(schema.offers.availability,'https://schema.org/OutOfStock');const sale=(await api('/api/products?search=QA%20Pricing&sale=true&limit=60')).data;assert.ok(!sale.data.some(p=>p.id===state.exact.id));}finally{await api('/api/admin/products/'+state.exact.id,{discountPolicy:{version:1,mode:'EXACT',exactPrice:'99'}},{auth:true,method:'PATCH'});}checks.push('expiry enforced without Cron; review gate restored after QA');});
  await t.test('physical device minimum uses the same available device price pair',async()=>{const schema=productSchema(await html('/laptops/'+state.modelSlug));assert.equal(schema.offers.lowPrice,'480000000');assert.equal(schema.offers.offerCount,3);const rows=(await api('/api/cart/resolve',{items:[{type:'LAPTOP',id:'qa-discount-v1-laptop-sold',quantity:1},{type:'LAPTOP',id:'qa-discount-v1-laptop-reserved',quantity:1}]})).data.data.items;assert.ok(rows.every(x=>!x.available));checks.push('physical device/minimum/availability');});
  await t.test('zero stock retains page but is blocked by server Cart',async()=>{await html('/product/'+state.zero.id);const c=(await api('/api/cart/resolve',{items:[{type:'PRODUCT',id:state.zero.id,productVariantId:state.zero.variantIds[0],quantity:1}]})).data.data.items[0];assert.equal(c.available,false);assert.equal(productSchema(await html('/product/'+state.zero.id)).offers.availability,'https://schema.org/OutOfStock');checks.push('out-of-stock retention');});
  await t.test('accessory offers preserve independent discounts, compatibility and SEO',async()=>{
   const slug='qa-discount-v1-accessory-'+randomUUID().slice(0,8);
   const payload={nameFa:'آزمایش مستقل قیمت قطعه',nameEn:'QA Pricing Accessory',slug,brandId:'qa-discount-v1-brand',categorySlug:'ram',published:true,compatibility:['qa-discount-v1-model'],specs:{capacity:'16 GB',ddr:'DDR4'},offers:[{authenticity:'ORIGINAL',condition:'NEW',price:'6000000',stock:2,isActive:true,isDefault:true,discountPolicy:{version:1,mode:'EXACT',exactPrice:'4990000'}},{authenticity:'OEM',condition:'NEW',price:'4000000',stock:1,isActive:true,discountPolicy:{version:1,mode:'PERCENT',percent:'10'}}]};
   for(const offer of payload.offers)offer.initialCost=basis;const made=(await api('/api/admin/laptop-accessories',payload,{auth:true,status:201})).data;const reopened=(await api('/api/admin/laptop-accessories/'+made.id,null,{auth:true})).data;await api('/api/admin/laptop-accessories/'+made.id,payload,{auth:true,method:'PATCH'});const stable=(await api('/api/admin/laptop-accessories/'+made.id,null,{auth:true})).data;assert.deepEqual(stable.variants.map(v=>v.id),reopened.variants.map(v=>v.id));assert.deepEqual(stable.variants.map(v=>v.inventory.stock),[2,1]);assert.equal(reopened.variants.length,2);assert.equal(reopened.accessoryProfile.compatibility[0].laptopModelId,'qa-discount-v1-model');assert.equal(reopened.variants[0].discountPolicy.exactPrice,'4990000');const cart=(await api('/api/cart/resolve',{items:reopened.variants.map(x=>({type:'PRODUCT',id:made.id,productVariantId:x.id,quantity:1}))})).data.data;assert.deepEqual(cart.items.map(x=>x.pricing.finalPriceToman).sort(),['3600000','4990000']);const accessoryHtml=await html('/laptop-accessories/ram/'+slug);assert.ok(accessoryHtml.includes('rel="canonical" href="https://dubaikharid.shop/laptop-accessories/ram/'+slug+'"'));const schema=productSchema(accessoryHtml);assert.deepEqual(schema.offers.map(x=>x.price).sort(),['36000000','49900000']);assert.ok(reopened.variants.every(x=>x.isDefault===false));checks.push('accessory API save/reopen, exact/percent, compatibility, schema');
  });
  await t.test('fully unavailable model stays 200 and hidden Product stays 404',async()=>{
   const ids=['a','b','c'].map(x=>deviceKey+x);
   try{await db.laptop.updateMany({where:{id:{in:ids}},data:{status:'INACTIVE'}});const schema=productSchema(await html('/laptops/'+state.modelSlug));assert.equal(schema.offers.availability,'https://schema.org/OutOfStock');}finally{await db.laptop.updateMany({where:{id:{in:ids}},data:{status:'AVAILABLE'}});}
   const payload=structuredClone(state.local.payload);payload.product.nameFa='محصول مخفی آزمایشی';payload.product.slug='qa-discount-v1-hidden-'+randomUUID().slice(0,8);payload.product.status='hidden';const made=(await api('/api/admin/products/configuration',payload,{auth:true,status:201})).data;await html('/product/'+made.product.id,404);await html('/laptops/qa-pricing-archived',404);checks.push('all units unavailable retained; hidden/archived 404');
  });
  await t.test('Laptop Admin policy save/reopen preserves procurement and identity',async()=>{
   const id=deviceKey+'b';const original=await db.laptop.findUniqueOrThrow({where:{id}});
   try{for(const [policy,expected]of [[{version:1,mode:'NORMAL'},'65000000'],[{version:1,mode:'PERCENT',percent:'20'},'52000000'],[{version:1,mode:'EXACT',exactPrice:'55000000'},'55000000']]){await api('/api/admin/laptops/'+id,{discountPolicy:policy},{auth:true,method:'PATCH'});const stored=await db.laptop.findUniqueOrThrow({where:{id}});assert.equal(stored.discountPolicy.mode,policy.mode);const cart=(await api('/api/cart/resolve',{items:[{type:'LAPTOP',id,quantity:1}]})).data.data.items[0];assert.equal(cart.pricing.finalPriceToman,expected);assert.equal(stored.purchasePriceAed.toString(),original.purchasePriceAed.toString());assert.equal(stored.serialNumber,original.serialNumber);}}finally{await api('/api/admin/laptops/'+id,{discountPolicy:original.discountPolicy},{auth:true,method:'PATCH'});}checks.push('Laptop policy modes save/reopen, original identity/procurement intact');
  });
  await t.test('scheduled local promotion activates and expires through real uncached APIs',async()=>{
   const id=state.local.id,startsAt=new Date(Date.now()+20000).toISOString(),endsAt=new Date(Date.now()+45000).toISOString();
   const total=async()=>{const c=(await api('/api/cart/resolve',{items:[{type:'PRODUCT',id,productVariantId:state.local.variantIds[0],quantity:1}]})).data.data.items[0];return c.pricing;};
   try{await api('/api/admin/products/'+id,{discountPolicy:{version:1,mode:'PERCENT',percent:'20',startsAt,endsAt}},{auth:true,method:'PATCH'});const scheduled=await total();assert.equal(scheduled.discountStatus,'SCHEDULED');assert.equal(scheduled.finalPriceToman,'60000000');await new Promise(r=>setTimeout(r,Math.max(0,Date.parse(startsAt)-Date.now()+150)));assert.equal((await total()).finalPriceToman,'48000000');await new Promise(r=>setTimeout(r,Math.max(0,Date.parse(endsAt)-Date.now()+150)));const expired=await total();assert.equal(expired.discountStatus,'EXPIRED');assert.equal(expired.finalPriceToman,'60000000');const schema=productSchema(await html('/product/'+id));assert.equal(schema.offers.price,'600000000');assert.equal(Object.hasOwn(schema.offers,'priceValidUntil'),false);}finally{await api('/api/admin/products/'+id,{discountPolicy:{version:1,mode:'PERCENT',percent:'20'}},{auth:true,method:'PATCH'});}checks.push('real scheduled activation/expiration, SSR/schema and Cart revalidate without Cron');
  });
  await t.test('real concurrent last-unit reservations and immutable pending payment price',async race=>{
   const payload=structuredClone(state.local.payload);const suffix=randomUUID().slice(0,8);payload.product.nameFa='آزمایش رقابت قیمت '+suffix;payload.product.nameEn='QA Pricing Race '+suffix;payload.product.slug='qa-discount-v1-race-'+suffix;payload.variants[0].initialCost=basis;const created=(await api('/api/admin/products/configuration',payload,{auth:true,status:201})).data;const id=created.product.id,variantId=created.variants[0].id;
   let phone;do{phone='0999'+String(randomInt(1000000,9999999));}while(await db.customer.findUnique({where:{normalizedPhone:'+98'+phone.slice(1)}}));
   const customer={name:'QA pricing isolated only '+suffix,phone,address:'Isolated Preview fixture; never deliver'};const body={customer,items:[{productId:id,productVariantId:variantId,quantity:1}],paymentMethod:'CARD',expectedTotalToman:'48000000'};
   const orderCount=await db.order.count(),customerCount=await db.customer.count();await api('/api/orders',{...body,expectedTotalToman:'1'},{status:409});assert.equal(await db.order.count(),orderCount);assert.equal(await db.customer.count(),customerCount);
   await race.test('an overlapping committed price edit forces review before any reservation persists', async () => {
     const {Client} = require('pg');
     const writer = new Client({connectionString: connection});
     await writer.connect();
     const original = (await db.product.findUniqueOrThrow({where:{id}})).discountPolicy;
     let pending, locked = false, committed = false;
     try {
       await writer.query('BEGIN');
       await writer.query("SET LOCAL idle_in_transaction_session_timeout='15s'");
       await writer.query('UPDATE "Product" SET "discountPolicy"=$1::jsonb WHERE id=$2',
         [JSON.stringify({version:1,mode:'EXACT',exactPrice:'49000000'}), id]);
       pending = api('/api/orders', body, {status:409}).then(x=>x.data, e=>({error:e}));
       const end = Date.now()+6000;
       while (!locked && Date.now()<end) {
         await writer.query('SELECT pg_stat_clear_snapshot()');
         locked = (await writer.query(`SELECT 1 FROM pg_stat_activity WHERE pg_backend_pid()=ANY(pg_blocking_pids(pid)) AND query ILIKE '%FOR SHARE%'`)).rowCount > 0;
       }
       await writer.query('COMMIT');
       committed = true;
       const result = await pending;
       assert.equal(locked, true);
       assert.equal(result.code, 'PRICE_CHANGED', String(result.error));
       assert.equal(result.details.totalToman, '49000000');
       assert.equal(await db.order.count(),orderCount);
       assert.equal((await db.productInventory.findUniqueOrThrow({where:{variantId}})).reserved,0);
     } finally {
       if (!committed) await writer.query('ROLLBACK');
       await writer.end();
       if (committed) await db.product.update({where:{id},data:{discountPolicy:original}});
     }
   });
   const keys=[0,1].map(()=> 'qa_pricing_'+randomUUID().replaceAll('-',''));
   const results=await Promise.all(keys.map(async key=>{const r=await request(origin+'/api/orders',{method:'POST',headers:{'Content-Type':'application/json',Origin:origin,'Idempotency-Key':key},body:JSON.stringify(body)});return{status:r.status,data:await r.json(),key}}));assert.deepEqual(results.map(x=>x.status).sort(),[201,409]);const winner=results.find(x=>x.status===201);const order=await db.order.findUniqueOrThrow({where:{id:winner.data.data.id},include:{items:true,payments:true}});assert.equal(order.items[0].finalUnitPriceTomanSnapshot.toFixed(0),'48000000');assert.equal(order.items[0].unitPriceTomanSnapshot.toFixed(0),'60000000');assert.equal(order.payments[0].amount.toFixed(0),'48000000');assert.equal(order.items[0].pricingSnapshot.discountMode,'PERCENT');const frozen=JSON.stringify(order.items[0].pricingSnapshot);const financialBefore=JSON.stringify(await financialSnapshot());
   await api('/api/admin/products/'+id,{discountPolicy:{version:1,mode:'NORMAL'}},{auth:true,method:'PATCH'});const replay=(await api('/api/orders',body,{key:winner.key})).data;assert.equal(replay.data.id,order.id);assert.equal(replay.data.totalToman,48000000);const after=await db.order.findUniqueOrThrow({where:{id:order.id},include:{items:true,payments:true}});assert.equal(JSON.stringify(after.items[0].pricingSnapshot),frozen);assert.equal(after.payments[0].amount.toFixed(0),'48000000');const invoice=(await api('/api/admin/orders/'+order.id,null,{auth:true})).data;assert.equal(invoice.totalToman,48000000);assert.equal(invoice.items[0].priceToman,48000000);assert.equal(invoice.items[0].finalUnitPriceTomanSnapshot,'48000000');assert.equal(JSON.stringify(await financialSnapshot()),financialBefore,'Financial reports cannot reprice a pending order from current catalog price');assert.equal(await db.order.count(),orderCount+1);assert.equal(await db.customer.count(),customerCount+1);checks.push('price tampering rejected before writes; concurrency1success; frozen snapshot/payment; idempotent retry');
  });
  assert.deepEqual(await outbox(),before);const ledger=await db.$queryRawUnsafe('SELECT count(*) FILTER(WHERE finished_at IS NOT NULL AND rolled_back_at IS NULL)::int applied,count(*) FILTER(WHERE finished_at IS NULL AND rolled_back_at IS NULL)::int failed FROM "_prisma_migrations"');assert.deepEqual(ledger[0],{applied:32,failed:0});console.log(JSON.stringify({previewOnly:true,checks,telegramUnchanged:true,migrations:32,paymentInitiated:false}));
 }finally{await db.$disconnect();}
});
