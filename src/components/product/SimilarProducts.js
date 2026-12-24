import PriceDisplay from '@/components/pricing/PriceDisplay';
import Link from 'next/link';
import Image from 'next/image';
import styles from './SimilarProducts.module.css';
export default function SimilarProducts({items=[]}) {
  if (!items.length) return null;
  return <section className={styles.section} dir="rtl" aria-label="محصولات مشابه موجود">
    <header><h2>محصولات مشابه موجود</h2><p>گزینه‌های قابل خرید با مشخصات نزدیک؛ مشخصات هر کالا را پیش از انتخاب بررسی کنید.</p></header>
    <div className={styles.grid}>{items.map(item=><Link key={item.id} href={item.href || item.publicHref} className={styles.item}>
      <div className={styles.media}><Image src={item.image || '/images/product-placeholder.svg'} alt={item.name} width={400} height={320} sizes="(max-width:600px) 46vw, 23vw" /></div>
      <h3>{item.name}</h3><p><PriceDisplay pricing={item.pricing || {finalPriceToman:item.priceToman}} /></p><span>بررسی محصول ←</span>
    </Link>)}</div>
  </section>;
}
