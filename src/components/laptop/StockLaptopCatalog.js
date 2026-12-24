import PriceDisplay from '@/components/pricing/PriceDisplay';
import { laptopPath } from '@/lib/laptopUrl';
import Link from 'next/link';
import styles from '@/app/stock-laptops/StockLaptops.module.css';

const fmtToman = value => Number(value).toLocaleString('fa-IR');

export default function StockLaptopCatalog({ groups }) {
  return (
    <section aria-label="مدل‌های موجود لپ تاپ استوک">
      <div className={styles.grid}>
        {groups.map(group => (
          <Link key={group.identity} href={laptopPath(group)} className={styles.productCard}>
            <div className={styles.imageWrap}>
              <img src={group.image} alt={group.name} className={styles.productImg} />
              <span className={styles.storeBadge}>انبار ایران</span>
            </div>
            <div className={styles.cardBody}>
              <h2 className={styles.productName}>{group.name}</h2><p lang="en" dir="ltr">{group.nameEn}</p>
              <p className={styles.productSpec}>
                {group.availableCount.toLocaleString('fa-IR')} دستگاه موجود با امکان مقایسه مشخصات
              </p>
              <div className={styles.priceRow}>
                <span className={styles.priceToman}>
                  <PriceDisplay pricing={group.startingPricing || {finalPriceToman:group.lowPriceToman}} starting={group.priceVaries} />
                </span>
              </div>
              <span className={styles.cartBtn}>مشاهده مشخصات و انتخاب دستگاه</span>
            </div>
          </Link>
        ))}
      </div>
    </section>
  );
}
