'use client';
import {useSiteSettings} from '@/context/SiteSettingsContext';
import {resolveProductVariantPriceFromData} from '@/lib/productSupplyPricingDomain';
import {resolveLaptopPrice} from '@/lib/discountPricing';
const format=v=>/^\d+$/.test(String(v))?BigInt(v).toLocaleString('fa-IR'):Number(v).toLocaleString('fa-IR',{maximumFractionDigits:2});
export default function AdminDiscountSummary({entity,kind='product'}){
 const {settings}=useSiteSettings();let rows=[];
 try{if(kind==='laptop')rows=[resolveLaptopPrice({priceToman:entity.rawSpecs?.sellingPrice||entity.priceToman,discountPolicy:entity.discountPolicy})];else for(const variant of entity.variants?.length?entity.variants.filter(v=>v.isActive):[null]){try{rows.push(resolveProductVariantPriceFromData({product:entity,variant,settings}));}catch{}}}catch{}
 if(!rows.length)return null;rows.sort((a,b)=>BigInt(a.finalPriceToman)<BigInt(b.finalPriceToman)?-1:BigInt(a.finalPriceToman)>BigInt(b.finalPriceToman)?1:0);const p=rows[0];const status={ACTIVE:'تخفیف فعال',SCHEDULED:'تخفیف زمان‌بندی‌شده',EXPIRED:'تخفیف منقضی‌شده',NORMAL:'بدون تخفیف',LEGACY:'روش قبلی'}[p.discountStatus];
 return <span style={{display:'inline-flex',flexDirection:'column',gap:3,fontSize:12,lineHeight:1.8,fontVariantNumeric:'tabular-nums'}}><span>{status}</span>{p.hasDiscount?<span>قیمت اصلی مشتری: <del>{format(p.originalFinalPriceToman)}</del> تومان</span>:null}<strong>{rows.length>1?'کمترین قیمت تنوع فعال:':'قیمت نهایی:'} {format(p.finalPriceToman)} تومان</strong>{p.hasDiscount?<span>{format(p.customerDiscountPercent??p.discountPercent)}٪ · صرفه‌جویی {format(p.savingsToman)} تومان</span>:null}{entity.discountPolicy?.endsAt?<small>پایان: {new Date(entity.discountPolicy.endsAt).toLocaleString('fa-IR',{timeZone:settings.timezone||'Asia/Dubai'})}</small>:null}</span>;
}
