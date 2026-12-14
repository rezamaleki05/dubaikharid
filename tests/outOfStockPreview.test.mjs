import test from 'node:test';
import assert from 'node:assert/strict';
import pg from 'pg';
const origin=process.env.OUT_OF_STOCK_TEST_ORIGIN;
const database=process.env.OUT_OF_STOCK_TEST_DATABASE_URL;
const prefix='qa-stock-20261214-';
const slug='qa-stock-precision-qa5530';
test('isolated Preview HTTP: unavailable retention, deletion, variants, recommendations, SEO, cart/order rejection and restock',{skip:!origin||!database},async()=>{
 assert.equal(origin,'http://localhost:3110');const u=new URL(database);assert.match(u.hostname,/^ep-divine-band-askp3a2z(?:-pooler)?\.c-4\.eu-central-1\.aws\.neon\.tech$/);assert.equal(u.pathname,'/neondb');
 const db=new pg.Client({connectionString:database,connectionTimeoutMillis:30000});await db.connect();
 const checks=[];
 async function get(path,status=200){const r=await fetch(origin+path,{redirect:'manual'});assert.equal(r.status,status,path);return await r.text();}
 const jsonLd=html=>[...html.matchAll(/<script type="application\/ld\+json">(.*?)<\/script>/gs)].flatMap(x=>JSON.parse(x[1]));
 const productSchema=html=>jsonLd(html).find(x=>x['@type']==='Product');
 const post=async(path,body)=>{const r=await fetch(origin+path,{method:'POST',headers:{'Content-Type':'application/json','Origin':origin,'Idempotency-Key':'qa_stock_'+crypto.randomUUID().replaceAll('-','')},body:JSON.stringify(body)});return{status:r.status,data:await r.json()};};
 const countOutbox=async()=> (await db.query(`SELECT (SELECT count(*)::int FROM "TelegramPublication") AS product,(SELECT count(*)::int FROM "LaptopTelegramPublication") AS laptop,(SELECT count(*)::int FROM "Order") AS orders,(SELECT count(*)::int FROM "Customer") AS customers,(SELECT count(*)::int FROM "_prisma_migrations") AS migrations`)).rows[0];
 const before=await countOutbox();
 try{
  const sold=await get('/laptops/'+slug);assert.match(sold,/این محصول در حال حاضر ناموجود است/);assert.match(sold,/rel="canonical" href="https:\/\/dubaikharid.shop\/laptops\/qa-stock-precision-qa5530"/);assert.doesNotMatch(sold,/<meta name="robots" content="noindex/);assert.equal(productSchema(sold).offers.availability,'https://schema.org/OutOfStock');assert.equal(Object.hasOwn(productSchema(sold).offers,'price'),false);assert.match(sold,/محصولات مشابه موجود/);assert.match(sold,/qa-stock-precision-qa7520/);checks.push('all sold/reserved/inactive model 200, canonical/indexable, OutOfStock, four alternatives');
  const mixed=productSchema(await get('/laptops/qa-stock-precision-qa7510'));assert.equal(mixed.offers.offerCount,1);assert.equal(mixed.offers.lowPrice,'500000000');checks.push('mixed model counts/prices only available unit');
  const soldApi=JSON.parse(await get('/api/laptops/'+prefix+'sold'));assert.equal(soldApi.inStock,false);assert.equal(Object.hasOwn(soldApi,'serialNumber'),false);
  const legacy=await fetch(origin+'/product/'+prefix+'sold',{redirect:'manual'});assert.equal(legacy.status,308);assert.equal(new URL(legacy.headers.get('location'),origin).pathname,'/laptops/'+slug);checks.push('known legacy unit redirects to retained model, never homepage');
  await get('/laptops/qa-stock-precision-qaarchive',404);await get('/product/'+prefix+'hidden',404);checks.push('archive-only and hidden Product 404');
  for(const suffix of ['zero','manual','broken','variant-inactive']){const h=await get('/product/'+prefix+suffix);assert.match(h,/این محصول در حال حاضر ناموجود است/);assert.ok(h.includes('rel="canonical" href="https://dubaikharid.shop/product/'+prefix+suffix+'"'));const schema=productSchema(h);assert.equal(schema.offers.availability,'https://schema.org/OutOfStock');}
  const accessory=await get('/laptop-accessories/battery/'+prefix+'acc-zero');assert.match(accessory,/این محصول در حال حاضر ناموجود است/);assert.match(accessory,/<img[^>]+product-placeholder/);assert.equal(productSchema(accessory).offers[0].availability,'https://schema.org/OutOfStock');assert.match(accessory,/href="\/laptop-accessories\/battery\/qa-stock-20261214-acc-match"/);assert.doesNotMatch(accessory,/href="\/laptop-accessories\/battery\/qa-stock-20261214-acc-mismatch"/);checks.push('general/variant/accessory OOS 200; incompatible accessory not recommended');
  const cart=await post('/api/cart/resolve',{items:[{type:'LAPTOP',id:prefix+'sold',quantity:1},{type:'PRODUCT',id:prefix+'zero',productVariantId:prefix+'zero-variant',quantity:1},{type:'PRODUCT',id:prefix+'acc-zero',productVariantId:prefix+'acc-zero-variant',quantity:1}]});assert.equal(cart.status,200);const lines=cart.data.data.items;assert.equal(lines.length,3);assert.ok(lines.every(x=>x.available===false));checks.push('direct Cart API marks all unavailable');
  const customer={name:'Preview QA only',phone:'09120000000',address:'Isolated Preview test; no real delivery'};
  for(const item of [{laptopId:prefix+'sold',quantity:1},{productId:prefix+'zero',productVariantId:prefix+'zero-variant',quantity:1},{productId:prefix+'acc-zero',productVariantId:prefix+'acc-zero-variant',quantity:1}]){const order=await post('/api/orders',{customer,items:[item],paymentMethod:'CARD'});assert.ok([404,409].includes(order.status),JSON.stringify(order));assert.ok(['OUT_OF_STOCK','INSUFFICIENT_STOCK','PRODUCT_UNAVAILABLE'].includes(order.data.code),JSON.stringify(order));}checks.push('direct Order API rejects unavailable before creating business rows');
  const sitemap=await get('/sitemap.xml');assert.match(sitemap,new RegExp('/laptops/'+slug));assert.match(sitemap,new RegExp('/product/'+prefix+'zero'));assert.doesNotMatch(sitemap,new RegExp('/product/'+prefix+'hidden'));assert.doesNotMatch(sitemap,/qa-stock-precision-qaarchive/);checks.push('Sitemap retains unavailable; excludes hidden/archive');
  const search=JSON.parse(await get('/api/products?search=QA5530'));assert.ok(JSON.stringify(search).includes(slug));const hiddenSearch=await get('/api/products?search='+prefix+'hidden');assert.ok(!JSON.stringify(JSON.parse(hiddenSearch).data).includes('"id":"'+prefix+'hidden"'));checks.push('search preserves model and excludes hidden Product');
  await db.query('UPDATE "Laptop" SET status=\'AVAILABLE\',"updatedAt"=now() WHERE id=$1',[prefix+'inactive']);const restored=productSchema(await get('/laptops/'+slug));assert.equal(restored.offers.availability,'https://schema.org/InStock');assert.equal(restored.offers.offerCount,1);
  await db.query('UPDATE "ProductInventory" SET stock=3 WHERE id=$1',[prefix+'zero-inventory']);assert.equal(productSchema(await get('/product/'+prefix+'zero')).offers.availability,'https://schema.org/InStock');checks.push('same URL restock returns InStock');
 }finally{await db.query('UPDATE "Laptop" SET status=\'INACTIVE\' WHERE id=$1',[prefix+'inactive']);await db.query('UPDATE "ProductInventory" SET stock=0 WHERE id=$1',[prefix+'zero-inventory']);assert.deepEqual(await countOutbox(),before,'No order/customer/outbox/migration creation');await db.end();}
 console.log(JSON.stringify({previewOnly:true,checks,passed:true}));
});
