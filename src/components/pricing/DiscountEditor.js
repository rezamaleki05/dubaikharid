'use client';
import {useEffect,useState} from 'react';
import {resolveDiscount,effectiveVariantPolicy} from '@/lib/discountPricing';
import {calculateProductPricing} from '@/lib/pricing';
import {timeInZone,zonedInputToUtc} from '@/lib/pricingTime';
import styles from './DiscountEditor.module.css';
let contextRequest=null,contextUntil=0;
function pricingContext(){if(!contextRequest||Date.now()>contextUntil){contextUntil=Date.now()+30000;contextRequest=fetch('/api/admin/pricing-context',{cache:'no-store'}).then(r=>r.ok?r.json():Promise.reject(new Error('دریافت تنظیمات قیمت‌گذاری مجاز نیست.'))).then(p=>p.data);}return contextRequest;}
const labels={ACTIVE:'تخفیف فعال',SCHEDULED:'تخفیف زمان‌بندی‌شده',EXPIRED:'تخفیف منقضی‌شده',NORMAL:'بدون تخفیف',LEGACY:'روش قبلی محصول'};
const money=v=>new Intl.NumberFormat('fa-IR',{maximumFractionDigits:2}).format(Number(v));
export default function DiscountEditor({value,originalPrice,currency='TOMAN',onChange,variant=false,parentPolicy=null,parentPrice=null,parentLegacyPercent=0,weight=1,legacyPercent=null}){
 const [context,setContext]=useState(null),[contextError,setContextError]=useState(''),[inputError,setInputError]=useState('');
 useEffect(()=>{let live=true;pricingContext().then(x=>{if(live)setContext(x)}).catch(e=>{if(live)setContextError(e.message)});return()=>{live=false}},[]);
 const zone=context?.timezone||'Asia/Dubai',mode=value?.mode||'LEGACY';
 const parent={discountPolicy:parentPolicy,priceAed:parentPrice,priceToman:parentPrice};
 const override={discountPolicy:value,discountPercentOverride:legacyPercent,...(originalPrice!==parentPrice?{[currency==='AED'?'priceAedOverride':'priceTomanOverride']:originalPrice}:{})};
 let preview=null,error=inputError;
 try{if(originalPrice){const effectivePolicy=variant?effectiveVariantPolicy(parent,override,currency,originalPrice):value; const percent=variant?(mode==='INHERIT'||legacyPercent==null?parentLegacyPercent:legacyPercent):legacyPercent;preview=resolveDiscount({originalPrice,currency,policy:effectivePolicy,legacyPercent:percent??0});if(currency==='AED'&&context){const original=calculateProductPricing({priceAed:preview.originalPrice,weight},context);const final=calculateProductPricing({priceAed:preview.effectivePrice,weight},context);preview={...preview,customerOriginal:original.totalToman,customerFinal:final.totalToman,customerSavings:original.totalToman-final.totalToman,commission:final.commissionAed,shipping:final.shippingAed};}}}catch(e){error=error||e.message;}
 function patch(p){setInputError('');onChange({...value,...p});}
 function switchMode(next){setInputError('');if(next==='LEGACY'){onChange(null);return;}if(next==='NORMAL'||next==='INHERIT'){onChange({version:1,mode:next});return;}onChange({version:1,mode:next,...(next==='EXACT'?{exactPrice:preview?.hasDiscount?preview.effectivePrice:''}:{percent:preview?.hasDiscount?String(preview.discountPercent):''}),startsAt:value?.startsAt||null,endsAt:value?.endsAt||null});}
 return <fieldset className={styles.editor}><legend>{variant?'قیمت اختصاصی تنوع و تخفیف':'قیمت‌گذاری و تخفیف'}</legend><div className={styles.grid}>
 <label>نوع تخفیف<select value={mode} onChange={e=>switchMode(e.target.value)}><option value="LEGACY">حفظ روش قبلی</option>{variant?<option value="INHERIT">ارث‌بری از قیمت محصول</option>:null}<option value="NORMAL">{variant?'غیرفعال کردن تخفیف این تنوع':'بدون تخفیف'}</option><option value="EXACT">قیمت دقیق بعد از تخفیف</option><option value="PERCENT">درصد تخفیف</option></select></label>
 {mode==='EXACT'?<label>قیمت دقیق بعد از تخفیف ({currency==='AED'?'درهم':'تومان'})<input inputMode="decimal" dir="ltr" value={value.exactPrice||''} onChange={e=>patch({exactPrice:e.target.value})} required /></label>:null}
 {mode==='PERCENT'?<label>درصد تخفیف<input inputMode="decimal" dir="ltr" value={value.percent||''} onChange={e=>patch({percent:e.target.value})} required /></label>:null}
 {['EXACT','PERCENT'].includes(mode)?['startsAt','endsAt'].map((key,i)=><label key={key}>{i?'پایان تخفیف':'شروع تخفیف'}<input type="datetime-local" dir="ltr" value={timeInZone(value[key],zone)} onChange={e=>{e.target.setCustomValidity('');try{patch({[key]:zonedInputToUtc(e.target.value,zone)})}catch(err){e.target.setCustomValidity(err.message);setInputError(err.message)}}}/></label>):null}
 </div><p className={styles.note}>زمان‌ها: <bdi>{zone}</bdi>{!context?' (پیش‌فرض تا دریافت تنظیمات کسب‌وکار)':''} · {!value?.startsAt&&!value?.endsAt?'بدون محدودیت زمانی':''}</p>
 {preview&&!error?<div className={styles.preview} aria-live="polite"><span>{labels[preview.discountStatus]}</span><span>قیمت اصلی: {money(preview.originalPrice)} {currency==='AED'?'درهم':'تومان'}</span><strong>قیمت نهایی: {money(preview.effectivePrice)} {currency==='AED'?'درهم':'تومان'}</strong>{preview.hasDiscount?<span>{money(preview.discountPercent)}٪ · میزان صرفه‌جویی: {money(preview.savings)}</span>:null}{preview.customerFinal!=null?<><span>پیش‌نمایش قیمت مشتری: {money(preview.customerFinal)} تومان</span><span>صرفه‌جویی مشتری: {money(preview.customerSavings)} تومان</span><span>کارمزد: {money(preview.commission)} درهم · ارسال ثابت: {money(preview.shipping)} درهم</span></>:null}</div>:null}
 {error?<p className={styles.error} role="alert">{error}</p>:null}{contextError?<p className={styles.note}>{contextError} پیش‌نمایش تبدیل ارز تأیید نشده است.</p>:null}
 <p className={styles.note}>{currency==='AED'?'قیمت دقیق مبدا ملاک خرید است؛ درصد نمایشی جایگزین مبلغ دقیق نمی‌شود. تخفیف فروشگاه و صرفه‌جویی مشتری با هزینه ارسال متفاوت‌اند.':'تخفیف از قیمت فروش محاسبه می‌شود؛ هزینه خرید و موجودی تغییر نمی‌کند.'}</p></fieldset>;
}
