import test from 'node:test';
import assert from 'node:assert/strict';
import { buildLaptopModelGroups, isSellableLaptopUnit, isPublicLaptopUnit } from '../src/lib/laptopSeoDomain.js';
import { rankSimilarLaptops, rankSimilarProducts } from '../src/lib/similarRecommendations.js';
import { resolveProductCartLineFromData } from '../src/lib/productCartDomain.js';
const unit={id:'a',brand:'Dell',series:'Precision',model:'5530',status:'AVAILABLE',priceToman:'50000000',ram:'16 GB',cpu:'Intel Core i7 8th',gpu:'Quadro P1000',storage:'512 GB SSD',image:'/images/product-placeholder.svg',updatedAt:new Date('2026-12-01')};
for(const status of ['SOLD','RESERVED','INACTIVE'])test(`${status}: URL, images, specs survive; no live price or buying`,()=>{
 const[g]=buildLaptopModelGroups([{...unit,status}]);assert.equal(g.slug,'dell-precision-5530');assert.equal(g.availableCount,0);assert.equal(g.lowPriceToman,null);assert.equal(g.highPriceToman,null);assert.equal(g.units[0].available,false);assert.equal(g.units[0].cpu,unit.cpu);assert.equal(g.units[0].image,unit.image);
});
test('partial sellout prices/count use available devices only; re-stock restores the same URL',()=>{
 const sold={...unit,status:'SOLD',priceToman:'1'};const second={...unit,id:'b',priceToman:'60000000'};
 const[g]=buildLaptopModelGroups([sold,second]);assert.equal(g.availableCount,1);assert.equal(g.lowPriceToman,'60000000');assert.equal(g.highPriceToman,'60000000');assert.equal(g.units.filter(u=>u.available).length,1);
 const[oos]=buildLaptopModelGroups([sold,{...second,status:'RESERVED'}]);const[restocked]=buildLaptopModelGroups([unit,second]);assert.equal(oos.slug,g.slug);assert.equal(restocked.slug,g.slug);assert.equal(restocked.availableCount,2);
});
test('archived/deleted units never resurrect public pages',()=>{
 assert.equal(isPublicLaptopUnit({...unit,archivedAt:new Date()}),false);assert.deepEqual(buildLaptopModelGroups([{...unit,archivedAt:new Date()}]),[]);assert.equal(isPublicLaptopUnit({...unit,status:'DELETED'}),false);
});
test('reserved order, missing price and archived unit fail sellability',()=>{
 for(const p of [{reservedOrderId:'private'},{priceToman:'0'},{archivedAt:new Date()},{status:'SOLD'}])assert.equal(isSellableLaptopUnit({...unit,...p}),false);
});
test('stable model slugs across sold/available collision cohorts',()=>{
 const a={...unit,series:'Precision 5530',model:'X'},b={...unit,id:'b',series:'Precision',model:'5530 X'};
 const before=buildLaptopModelGroups([a,b]);const after=buildLaptopModelGroups([{...a,status:'SOLD'},b]);assert.deepEqual(before.map(g=>g.slug),after.map(g=>g.slug));
});
test('Laptop recommendations reject source and unavailable, prioritize brand/specs and cap eight',()=>{
 const[current]=buildLaptopModelGroups([{...unit,status:'SOLD'}]);const candidates=Array.from({length:10},(_,i)=>buildLaptopModelGroups([{...unit,id:'b'+i,model:String(5500+i)}])[0]);const unrelated=buildLaptopModelGroups([{...unit,id:'other',brand:'Apple',series:'Macbook',model:'Air',cpu:'M4',ram:'8',gpu:'Apple',storage:'256'}])[0];
 const got=rankSimilarLaptops(current,[current,...candidates,{...candidates[0],availableCount:0},unrelated]);assert.equal(got.length,8);assert.ok(got.every(g=>g.availableCount>0 && g.identity!==current.identity && g.brand==='Dell'));
});
test('Product recommendations require same category, active and buyable; brand sorts first',()=>{
 const p={id:'source',categoryId:'shoes',brandId:'aldo',priceToman:'100',name:'shoe'};const c={...p,id:'b',status:'active',available:true};
 assert.deepEqual(rankSimilarProducts(p,[{...c,id:'hidden',status:'hidden'},{...c,id:'no-stock',available:false},{...c,id:'other',categoryId:'bags'},c,p]).map(p=>p.id),['b']);
});
test('Accessory recommendations require real model intersection, never brand-only compatibility',()=>{
 const p={id:'source',accessoryCategory:'battery',compatibleModelIds:['5530'],brandId:'dell'};const c={...p,id:'a',status:'active',available:true};
 assert.deepEqual(rankSimilarProducts(p,[c,{...c,id:'bad',compatibleModelIds:['5580']},{...c,id:'ram',accessoryCategory:'ram'}]).map(p=>p.id),['a']);assert.deepEqual(rankSimilarProducts({...p,compatibleModelIds:[]},[c]),[]);
});
test('manual needs_update and deleted Product are rejected by backend domain before price/variant resolution',()=>{
 for(const status of ['needs_update','hidden','broken_link'])assert.throws(()=>resolveProductCartLineFromData({product:{status},line:{quantity:1}}),e=>e.code==='PRODUCT_UNAVAILABLE');
});
const iranProduct={id:'p',status:'active',nameFa:'کفش',supplyMode:'IRAN_STOCK',priceToman:'100000',discountPercent:0,hasDiscount:false,variantAxisCount:0,variants:[{id:'v',isActive:true,isDefault:true,optionSignature:'default',inventory:{stock:0,reserved:0},options:[]}]};
test('real zero-stock and reserved variants resolve unavailable; restock restores buyability',()=>{
 const line={productVariantId:'v',quantity:1};
 const out=resolveProductCartLineFromData({product:iranProduct,line});assert.equal(out.available,false);assert.equal(out.code,'INSUFFICIENT_STOCK');
 const reserved={...iranProduct,variants:[{...iranProduct.variants[0],inventory:{stock:1,reserved:1}}]};assert.equal(resolveProductCartLineFromData({product:reserved,line}).available,false);
 const restocked={...iranProduct,variants:[{...iranProduct.variants[0],inventory:{stock:1,reserved:0}}]};assert.equal(resolveProductCartLineFromData({product:restocked,line}).available,true);
});
import { laptopModelOffer } from '../src/lib/laptopSeoDomain.js';
test('schema prices/count include only buyable units; OutOfStock has no fabricated offer price',()=>{
 const[current]=buildLaptopModelGroups([unit,{...unit,id:'b',status:'SOLD',priceToman:'1'}]);const url='https://dubaikharid.shop/laptops/'+current.slug;
 const offer=laptopModelOffer(current,url);assert.equal(offer['@type'],'AggregateOffer');assert.equal(offer.offerCount,1);assert.equal(offer.lowPrice,'500000000');assert.equal(offer.highPrice,'500000000');assert.equal(offer.availability,'https://schema.org/InStock');
 const[sold]=buildLaptopModelGroups([{...unit,status:'SOLD'}]);const unavailable=laptopModelOffer(sold,url);assert.equal(unavailable.availability,'https://schema.org/OutOfStock');assert.equal(Object.hasOwn(unavailable,'price'),false);assert.equal(Object.hasOwn(unavailable,'lowPrice'),false);assert.equal(unavailable.url,url);
});
