'use client';
import PriceDisplay from '@/components/pricing/PriceDisplay';
import { publicProductHref } from '@/lib/productUrl';
import { useSiteSettings, getProductTomanPrice } from '@/context/SiteSettingsContext';

import Link from 'next/link';
import { useRouter } from 'next/navigation';
import Header from '@/components/Header';
import Footer from '@/components/Footer';
import MinimalIcon from '@/components/ui/MinimalIcon';
import { useWishlist } from '@/context/WishlistContext';
import styles from './Wishlist.module.css';

// Replaced hardcoded exchange rate
const fmtToman = (n) => Math.round(n).toLocaleString('fa-IR');

export default function WishlistPage() {
  const { settings } = useSiteSettings();
  const router = useRouter();
  const { wishlistItems, toggleWishlist } = useWishlist();

  return (
    <div className={styles.pageWrapper}>
      <Header />

      <main className={styles.mainContainer} dir="rtl">
        {wishlistItems.length === 0 ? (
          /* Empty Favorites state */
          <div className={styles.emptyState}>
            <div className={styles.emptyIcon}><MinimalIcon name="heart" size={48} weight="thin" /></div>
            <h1 className={styles.emptyText}>لیست علاقه‌مندی‌های شما خالی است</h1>
            <p className={styles.emptySubText}>هنوز هیچ محصولی را لایک نکرده‌اید تا به این صفحه اضافه شود.</p>
            <Link href="/" className={styles.shopBtn}>
              بازگشت به فروشگاه و مرور محصولات
            </Link>
          </div>
        ) : (
          <>
            {/* Page Header */}
            <div className={styles.titleHeader}>
              <h1 className={styles.title}>محصولات انتخاب شده ({wishlistItems.length} کالا)</h1>
              <p className={styles.subtitle}>محصولات لایک شده شما در این بخش ذخیره شده‌اند تا به راحتی بتوانید آن‌ها را انتخاب و خریداری کنید.</p>
            </div>

            {/* Favorites Grid */}
            <div className={styles.grid}>
              {wishlistItems.map((item) => {
                const tomanPrice = getProductTomanPrice(item, settings);
                const isAccessory = item.publicHref?.startsWith('/laptop-accessories/');
                return (
                  <div
                    key={item.key}
                    className={styles.wishItemCard}
                    onClick={() => { if (!item.unavailable || isAccessory) router.push(publicProductHref(item)); }}
                  >
                    <div className={`${styles.imageWrap} ${item.type === 'PRODUCT' ? styles.catalogImageWrap : ''}`}>
                      <img src={item.image || item.img} alt={item.name} className={`${styles.productImg} ${item.type === 'PRODUCT' ? styles.catalogProductImg : ''}`} />
                      <span className={styles.storeBadge}>{item.store}</span>


                      {/* Unlike absolute button */}
                      <button
                        className={styles.unlikeBtn}
                        onClick={(e) => {
                          e.stopPropagation();
                          toggleWishlist(item);
                        }}
                        aria-label="حذف از علاقه‌مندی‌ها"
                      >
                        <svg width="18" height="18" viewBox="0 0 24 24" fill="#ff4757" stroke="#ff4757" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                          <path d="M20.84 4.61a5.5 5.5 0 00-7.78 0L12 5.67l-1.06-1.06a5.5 5.5 0 00-7.78 7.78l1.06 1.06L12 21.23l7.78-7.78 1.06-1.06a5.5 5.5 0 000-7.78z"/>
                        </svg>
                      </button>
                    </div>

                    <div className={styles.cardBody}>
                      <span className={styles.brandBadge}>{item.brand || ''}</span>
                      <h3 className={styles.productName}>{isAccessory ? <Link href={publicProductHref(item)}>{item.name}</Link> : item.name}</h3>
                      <p className={styles.productSpec}>{item.spec || ''}</p>
                      {item.unavailable && <p style={{ color: '#d93025', fontSize: '12px', fontWeight: '700' }}>این کالا در حال حاضر قابل سفارش نیست.</p>}

                      <div className={styles.priceRow}>
                        <PriceDisplay pricing={item.pricing || {finalPriceToman:tomanPrice}} available={!item.unavailable} />
                      </div>

                      <button className={styles.cartBtn} disabled={item.unavailable && !isAccessory}>
                        {isAccessory ? 'مشاهده و انتخاب حالت فروش' : item.unavailable ? 'ناموجود' : 'مشاهده و انتخاب محصول'}
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          </>
        )}
      </main>

      <Footer />
    </div>
  );
}
