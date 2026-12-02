import test from 'node:test';
import assert from 'node:assert/strict';
const origin=process.env.SEO_TEST_ORIGIN;
test('shoe initial HTML contains the same public catalog and selected tab as its API', {skip:!origin},async()=>{
 assert.equal(origin,'http://localhost:3109');
 for(const sub of ['shoes','all','clothing']){
  const api=await fetch(`${origin}/api/products?scope=sportsShoes&category=${sub}`);assert.equal(api.status,200);const payload=await api.json();
  const response=await fetch(`${origin}/sports-shoes?sub=${sub}`);assert.equal(response.status,200);const html=await response.text();
  assert.doesNotMatch(html,/>در حال دریافت محصولات\.\.\.</);
  for(const p of payload.data)assert.ok(html.includes(p.name),p.name);
  for(const b of payload.filters.brands)assert.ok(html.includes(b.displayName),b.displayName);
  assert.ok(html.includes('راهنمای انتخاب و سفارش کفش'));
 }
});
test('buying guide is server-rendered with canonical, FAQ, crawl access and contextual discovery', {skip:!origin},async()=>{
 const response=await fetch(origin+'/buy-from-dubai');assert.equal(response.status,200);const html=await response.text();
 assert.match(html,/rel="canonical" href="https:\/\/dubaikharid.shop\/buy-from-dubai"/);assert.doesNotMatch(html,/<meta name="robots" content="noindex/);assert.match(html,/راهنمای سفارش از سایت‌های امارات/);assert.match(html,/FAQPage/);
 const robots=await(await fetch(origin+'/robots.txt')).text();assert.doesNotMatch(robots,/Disallow: \/buy-from-dubai/);assert.match(await(await fetch(origin+'/sitemap.xml')).text(),/<loc>https:\/\/dubaikharid.shop\/buy-from-dubai<\/loc>/);
 const brands=await(await fetch(origin+'/brands')).text();assert.match(brands,/href="\/buy-from-dubai#send-link"/);
});
