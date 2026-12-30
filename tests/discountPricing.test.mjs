import test from 'node:test';
import assert from 'node:assert/strict';
import {resolveDiscount,validateDiscountPolicy,effectiveVariantPolicy,resolveLaptopPrice,publicPricing} from '../src/lib/discountPricing.js';
import {resolveProductVariantPriceFromData as price} from '../src/lib/productSupplyPricingDomain.js';
const settings={aedRate:'19500',commissionPercent:'25',shippingPerKgAed:'40',minWeightClass:'1',roundingMethod:'ceil'};
const exact=n=>({version:1,mode:'EXACT',exactPrice:String(n)});
const percent=n=>({version:1,mode:'PERCENT',percent:String(n)});
for(const [original,final] of [[699,210],[578,147],[850,425],[499,99],[599,327],[519,182],[599,223],[389,156],[429,172],[189,77],[534,187],[399,149],[139,99]])test(`exact AED ${original}->${final} never rederived from display percent`,()=>{const p=price({product:{id:'p',supplyMode:'EXTERNAL_DUBAI',priceAed:String(original),weight:1,discountPolicy:exact(final)},settings});assert.equal(p.discountedBasePrice,final.toFixed(2));assert.equal(p.finalPriceToman,String(Math.round((final*1.25+40)*19500)));assert.equal(p.shippingAmount,'40');assert.equal(p.originalFinalPriceToman,String(Math.round((original*1.25+40)*19500)));});
test('local and independent physical device discounts do not alter procurement',()=>{for(const [original,final]of [['60000000','48000000'],['65000000','55000000']]){const x={priceToman:original,purchasePriceAed:'900',discountPolicy:exact(final)};assert.equal(resolveLaptopPrice(x).finalPriceToman,final);assert.equal(x.purchasePriceAed,'900');}assert.equal(resolveLaptopPrice({priceToman:'60000000',discountPolicy:percent(20)}).finalPriceToman,'48000000');});
test('percentage decimal AED rounds at valid currency precision; exact decimals remain exact',()=>{assert.equal(resolveDiscount({originalPrice:'9.99',currency:'AED',policy:percent('15.25')}).effectivePrice,'8.47');assert.equal(resolveDiscount({originalPrice:'99.99',currency:'AED',policy:exact('49.95')}).effectivePrice,'49.95');});
test('legacy and normal; switching modes cannot double discount',()=>{const x={originalPrice:'499',currency:'AED',legacyPercent:81};assert.equal(resolveDiscount(x).effectivePrice,'94.81000000');assert.equal(resolveDiscount({...x,policy:exact(99)}).effectivePrice,'99.00');assert.equal(resolveDiscount({...x,policy:{version:1,mode:'NORMAL'}}).effectivePrice,'499.00');});
test('authoritative UTC half-open scheduling; external expiration requires review',()=>{const p={...exact(99),startsAt:'2026-12-01T00:00:00+04:00',endsAt:'2026-12-02T00:00:00+04:00'};const r=now=>resolveDiscount({originalPrice:'499',currency:'AED',policy:p,now});assert.equal(r('2026-11-30T19:59:59Z').discountStatus,'SCHEDULED');assert.equal(r('2026-11-30T20:00:00Z').effectivePrice,'99.00');assert.equal(r('2026-12-01T20:00:00Z').requiresPriceReview,true);assert.equal(resolveDiscount({originalPrice:'60000000',currency:'TOMAN',policy:{...exact(48000000),endsAt:p.endsAt},now:'2026-12-02T00:00:00Z'}).effectivePrice,'60000000');});
test('deterministic inheritance, explicit disable and variant price conflicts',()=>{const p={priceAed:'500',discountPolicy:exact(300)};assert.equal(effectiveVariantPolicy(p,{},'AED','500').exactPrice,'300');assert.throws(()=>effectiveVariantPolicy(p,{priceAedOverride:'550'},'AED','550'),/اختصاصی/);assert.equal(effectiveVariantPolicy(p,{discountPolicy:{version:1,mode:'NORMAL'}},'AED','500').mode,'NORMAL');assert.equal(effectiveVariantPolicy(p,{discountPercentOverride:0},'AED','500'),null);});
test('reject malicious/invalid money, date and ambiguous mode inputs',()=>{for(const n of [-1,0,NaN,Infinity,'1e3','۱٫۰۰۰x'])assert.throws(()=>resolveDiscount({originalPrice:n,currency:'AED'}));for(const p of [exact(501),percent(100),percent(-1),{...exact(99),percent:10},{...exact(99),startsAt:'2026-01-01T00:00'},{...exact(99),startsAt:'2027-01-01T00:00:00Z',endsAt:'2026-01-01T00:00:00Z'}])assert.throws(()=>validateDiscountPolicy(p,{currency:'AED',originalPrice:500}));assert.equal(resolveDiscount({originalPrice:'۴۹۹',currency:'AED',policy:exact('۹۹')}).effectivePrice,'99.00');});
test('public projection excludes private financial terms',()=>{assert.deepEqual(publicPricing({finalPriceToman:'10',commissionAmount:'100',shippingAmount:'20',exchangeRate:'9',profit:'7'}),{finalPriceToman:'10'});});

test('shared cart shipping uses combined order weight and exact AED costs',async()=>{const{resolveCartPricing}=await import('../src/lib/cartPricing.js');const row=(id,cost)=>({key:id,type:'PRODUCT',supplyMode:'EXTERNAL_DUBAI',quantity:1,weight:.5,authoritative:true,available:true,pricing:{basePrice:'499.00',discountedBasePrice:cost}});const groups=resolveCartPricing([row('a','99.00'),row('b','99.00')],settings);assert.equal(groups[0].totalToman,String(Math.round((198*1.25+40)*19500)));});
test('expected quote is compared to authoritative price; it never overrides price',async()=>{const{assertExpectedPrice}=await import('../src/lib/discountPricing.js');assert.doesNotThrow(()=>assertExpectedPrice('48000000','48000000'));assert.throws(()=>assertExpectedPrice('1','48000000'),e=>e.code==='PRICE_CHANGED'&&e.details.totalToman==='48000000');});
test('calendar-invalid dates and unsupported currency are rejected',()=>{assert.throws(()=>validateDiscountPolicy({...exact(99),startsAt:'2026-02-30T00:00:00Z'},{currency:'AED',originalPrice:'499'}));assert.throws(()=>resolveDiscount({originalPrice:'99',currency:'USD'}));});
test('same-device discounted minimum excludes sold and reserved units',async()=>{const{buildLaptopModelGroups}=await import('../src/lib/laptopSeoDomain.js');const row=(id,p,policy,status='AVAILABLE')=>({id,brand:'Dell',series:'Precision',model:'5570',priceToman:p,discountPolicy:policy,status,updatedAt:new Date()});const[g]=buildLaptopModelGroups([row('a','60000000',percent(20)),row('b','65000000',exact(55000000)),row('c','58000000',null),row('sold','1000000',null,'SOLD'),row('reserved','2000000',null,'RESERVED')]);assert.equal(g.lowPriceToman,'48000000');assert.equal(g.startingPricing.originalFinalPriceToman,'60000000');assert.equal(g.availableCount,3);});
test('business timezone conversion handles Tehran/Dubai midnight and rejects DST ambiguity',async()=>{const{zonedInputToUtc,timeInZone}=await import('../src/lib/pricingTime.js');assert.equal(zonedInputToUtc('2026-12-01T00:00','Asia/Dubai'),'2026-11-30T20:00:00.000Z');assert.equal(timeInZone('2026-11-30T20:30:00.000Z','Asia/Tehran'),'2026-12-01T00:00');assert.throws(()=>zonedInputToUtc('2026-11-01T01:30','America/New_York'));});
test('explicit variant inheritance ignores a stale legacy percentage override',()=>{const product={id:'p',supplyMode:'EXTERNAL_DUBAI',priceAed:'100',weight:1,hasDiscount:true,discountPercent:10};const variant={id:'v',discountPercentOverride:30,discountPolicy:{version:1,mode:'INHERIT'}};assert.equal(price({product,variant,settings}).discountedBasePrice,'90');});
test('normal and legacy adapters retain existing external/local selling rules',()=>{
 const external={id:'p',supplyMode:'EXTERNAL_DUBAI',priceAed:'499',weight:1,hasDiscount:false,discountPercent:81};
 assert.equal(price({product:external,settings}).discountedBasePrice,'499');
 assert.equal(price({product:{...external,hasDiscount:true},settings}).discountedBasePrice,'94.81');
 const local={id:'l',supplyMode:'IRAN_STOCK',priceToman:'60000000',hasDiscount:true,discountPercent:20};
 assert.equal(price({product:local}).finalPriceToman,'48000000');
 assert.equal(price({product:{...local,discountPolicy:{version:1,mode:'NORMAL'}}}).finalPriceToman,'60000000');
 assert.equal(price({product:local,variant:{id:'v',discountPercentOverride:0}}).finalPriceToman,'60000000');
});

test('older tabs and malformed totals must review the exact amount before checkout', async () => {
  const {assertExpectedPrice} = await import('../src/lib/discountPricing.js');
  for (const actual of [78922000, 36745000, 13800000, 9120000]) {
    for (const expected of [undefined, null, false, '', ' ', 0, -1, NaN, Infinity,
      Number.MAX_SAFE_INTEGER + 1, actual + 0.1, [actual], {amount: actual},
      '0' + actual, actual + '.0', actual + 'e0', String(actual - 1000000)]) {
      assert.throws(() => assertExpectedPrice(expected, String(actual)),
        e => e.status === 409 && e.code === 'PRICE_CHANGED' &&
          e.details.totalToman === String(actual) && e.message.includes('تازه'));
    }
    assert.doesNotThrow(() => assertExpectedPrice(actual, String(actual)));
    assert.doesNotThrow(() => assertExpectedPrice(String(actual), String(actual)));
  }
});
