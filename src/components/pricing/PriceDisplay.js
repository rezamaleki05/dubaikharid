'use client';
import {useEffect} from 'react';
import {useRouter} from 'next/navigation';
import styles from './PriceDisplay.module.css';
const fmt=v=>/^\d+$/.test(String(v))?BigInt(v).toLocaleString('fa-IR'):Number(v).toLocaleString('fa-IR',{maximumFractionDigits:2});
export default function PriceDisplay({pricing,starting=false,details=false,available=true}){
 const router=useRouter(),deadline=pricing?.nextPriceChangeAt||pricing?.discountEndsAt;
 useEffect(()=>{if(!deadline)return;const left=Date.parse(deadline)-Date.now();if(!Number.isFinite(left))return;const refresh=()=>{router.refresh();window.dispatchEvent(new Event('pricing-expired'));};const timer=setTimeout(refresh,Math.max(0,Math.min(left+100,2147483647)));return()=>clearTimeout(timer)},[deadline,router]);
 const final=pricing?.finalPriceToman??pricing?.finalPrice??null;
 if(final==null)return <span>قیمت معتبر ثبت نشده است</span>;
 const original=pricing.originalFinalPriceToman??pricing.originalPriceToman??final;
 const discounted=available&&BigInt(String(original).split('.')[0])>BigInt(String(final).split('.')[0]);
 const percent=pricing.customerDiscountPercent??pricing.discountPercent??0;
 return <span className={styles.price}><span className={styles.top}>{discounted?<del>{fmt(original)} تومان</del>:null}{discounted&&Number(percent)>0?<span className={styles.badge}>{fmt(percent)}٪ تخفیف</span>:null}</span><strong>{starting?'از ':''}{fmt(final)} تومان</strong>{details&&discounted?<span className={styles.savings}>{fmt(BigInt(String(original).split('.')[0])-BigInt(String(final).split('.')[0]))} تومان صرفه‌جویی</span>:null}</span>;
}
