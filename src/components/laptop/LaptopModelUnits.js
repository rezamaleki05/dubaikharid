'use client';
import PriceDisplay from '@/components/pricing/PriceDisplay';

import LaptopGallery from './LaptopGallery';
import { useCart } from '@/context/CartContext';
import { laptopConditionLabel } from '@/lib/laptopSeoDomain';
import styles from '@/app/laptops/[slug]/LaptopModel.module.css';

const statusLabel = unit => unit.priceReview?'در حال بررسی قیمت':unit.available ? 'موجود و آماده ارسال' : ({ RESERVED: 'رزروشده', SOLD: 'فروخته‌شده', INACTIVE: 'ناموجود' }[unit.status] || 'ناموجود');
const fmtToman = value => Number(value).toLocaleString('fa-IR');
const TEST_LABELS = { keyboard: 'کیبورد', speaker: 'اسپیکر', display: 'نمایشگر', usb: 'USB', battery: 'باتری', wifi: 'Wi-Fi', camera: 'دوربین', charge: 'شارژ' };

export default function LaptopModelUnits({ units }) {
  const { addToCart } = useCart();
  return (
    <div className={styles.unitsGrid}>
      {units.map((unit, index) => {
        const specs = [
          ['برند', unit.brand], ['سری', unit.series], ['مدل', unit.model], ['پردازنده', unit.cpu], ['رم', unit.ram], ['حافظه اصلی', unit.storage],
          ['حافظه دوم', unit.secondaryStorage], ['کیفیت نمایشگر', unit.displayResolution], ['صفحه لمسی', unit.isTouchscreen == null ? null : unit.isTouchscreen ? 'دارد' : 'ندارد'], ['گرافیک', unit.gpu], ['نمایشگر', unit.screen],
          ['سال ساخت', unit.manufactureYear], ['رنگ', unit.color],
          ['وضعیت ظاهری', laptopConditionLabel(unit.condition)],
          ['سلامت باتری', unit.batteryHealth != null ? `${unit.batteryHealth}٪` : null],
          ['وزن', unit.weightKg ? `${unit.weightKg} کیلوگرم` : null],
        ].filter(([, value]) => value !== null && value !== undefined && value !== '');
        const passedTests = Object.entries(unit.hardwareTests || {}).filter(([, passed]) => passed).map(([key]) => TEST_LABELS[key]).filter(Boolean);
        return (
          <article key={unit.id} className={styles.unitCard}>
            <div className={styles.unitMedia} hidden={units.length === 1}><span>{statusLabel(unit)}</span><LaptopGallery images={unit.images} cover={unit.image} name={unit.name} /></div>
            <div className={styles.unitBody}>
              <div className={styles.unitTitle}><div><small>دستگاه {Number(index + 1).toLocaleString('fa-IR')}</small><h3>{unit.name}</h3><p lang="en" dir="ltr">{unit.nameEn}</p></div><span>{laptopConditionLabel(unit.condition)}</span></div>
              {unit.description ? <p>{unit.description}</p> : null}
              <dl className={styles.specList}>{specs.map(([label, value]) => <div key={label}><dt>{label}</dt><dd>{value}</dd></div>)}</dl>
              {passedTests.length ? <div className={styles.tests}><strong>تست‌شده:</strong> {passedTests.join('، ')}</div> : null}
              {unit.priceReview?<p role="status">قیمت در حال به‌روزرسانی است.</p>:!unit.available ? <p role="status">این محصول در حال حاضر ناموجود است. {statusLabel(unit)}</p> : null}
              <div className={styles.unitFooter}>
                <div><small>{unit.available ? 'قیمت قطعی' : 'آخرین قیمت ثبت‌شده؛ قیمت فعلی خرید نیست'}</small>{Number(unit.priceToman) > 0 ? <PriceDisplay pricing={unit.pricing || {finalPriceToman:unit.priceToman}} details available={unit.available} /> : <span>قیمت ثبت نشده است</span>}</div>
                <button type="button" className={styles.buyButton} disabled={!unit.available} onClick={() => { if (unit.available) addToCart(unit); }}>
                  {unit.available ? 'افزودن این دستگاه به سبد خرید' : unit.priceReview?'خرید موقتاً غیرفعال':'ناموجود — خرید غیرفعال'}
                </button>
              </div>
            </div>
          </article>
        );
      })}
    </div>
  );
}
