import {calculateProductPricing} from './pricing.js';
import {sumDecimalLines} from './discountPricing.js';
export function resolveCartPricing(items,settings){
 const groups=new Map();
 for(const item of items){if(!item.authoritative||item.available===false)continue;const key=item.type==='LAPTOP'?'LAPTOP':item.supplyMode;if(!['LAPTOP','IRAN_STOCK','EXTERNAL_DUBAI'].includes(key))continue;const rows=groups.get(key)||[];rows.push(item);groups.set(key,rows);}
 return [...groups].map(([key,rows])=>{
  let total,original;
  if(key==='EXTERNAL_DUBAI'){
   const weight=sumDecimalLines(rows.map(x=>({value:x.weight,quantity:x.quantity})));
   const quote=field=>calculateProductPricing({priceAed:sumDecimalLines(rows.map(x=>({value:x.pricing[field],quantity:x.quantity}))),weight},settings).totalToman;
   total=BigInt(quote('discountedBasePrice'));original=BigInt(quote('basePrice'));
  }else{total=rows.reduce((s,x)=>s+BigInt(x.pricing.finalPriceToman)*BigInt(x.quantity),0n);original=rows.reduce((s,x)=>s+BigInt(x.pricing.originalFinalPriceToman||x.pricing.finalPriceToman)*BigInt(x.quantity),0n);}
  return {key,keys:rows.map(x=>x.key),totalToman:total.toString(),originalTotalToman:original.toString(),savingsToman:(original-total).toString()};
 });
}
