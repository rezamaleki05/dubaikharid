'use client';
import {usePricingRevision} from '@/hooks/usePricingRevision';
import PriceDisplay from '@/components/pricing/PriceDisplay';
import { publicProductHref } from '@/lib/productUrl';
import { laptopPath } from '@/lib/laptopUrl';
import { publicImageDelivery } from '@/lib/publicImageDelivery';
import { useSiteSettings, getProductTomanPrice, getProductCardPricing } from '@/context/SiteSettingsContext';

import { useState, useEffect } from 'react';
import { useRouter } from 'next/navigation';
import { useCart } from '@/context/CartContext';
import { useWishlist } from '@/context/WishlistContext';
import styles from './ProductSlider.module.css';

export default function ProductSlider({ onSelectProduct }) {
  const { settings } = useSiteSettings();
  const pricingRevision=usePricingRevision();
  const router = useRouter();
  const { addToCart } = useCart();
  const { toggleWishlist, isInWishlist } = useWishlist();

  const [allLaptops, setAllLaptops] = useState([]);
  const [allTrending, setAllTrending] = useState([]);

  useEffect(() => {
    const controller = new AbortController();
    fetch('/api/laptops?limit=12', { cache: 'no-store', signal: controller.signal })
      .then(async response => {
        const payload = await response.json();
        if (!response.ok) throw new Error(payload.error || 'دریافت لپ‌تاپ‌ها با خطا مواجه شد.');
        setAllLaptops(Array.isArray(payload.data) ? payload.data : []);
      })
      .catch(error => {
        if (error.name !== 'AbortError') console.error('Error fetching laptops for ProductSlider:', error);
      });
    fetch('/api/products?limit=12&bestSeller=true&sort=best_sellers', { cache: 'no-store', signal: controller.signal })
      .then(async response => {
        const payload = await response.json();
        if (!response.ok) throw new Error(payload.error || 'دریافت محصولات با خطا مواجه شد.');
        setAllTrending(Array.isArray(payload.data) ? payload.data : []);
      })
      .catch(error => {
        if (error.name !== 'AbortError') console.error('Error fetching catalog products for ProductSlider:', error);
      });
    return () => controller.abort();
  }, [pricingRevision]);

  // Replaced hardcoded exchange rate

  const handleSelect = (product) => {
    router.push(product.product_type === 'laptop_stock' ? laptopPath(product) : publicProductHref(product));
  };

  const fmtAed = (n) => n.toLocaleString('en-US');
  const fmtToman = (n) => Math.round(n).toLocaleString('fa-IR');

  const ProductCard = ({ product, showStore, isCatalogProduct = false }) => {
    const cardPricing = isCatalogProduct ? getProductCardPricing(product, settings) : null;
    const tomanPrice = cardPricing ? cardPricing.finalPriceToman : getProductTomanPrice(product, settings);
    return (
      <div 
        className={styles.productCard} 
        onClick={() => handleSelect(product)}
        style={{ cursor: 'pointer' }}
      >
        <div className={`${styles.imageWrap} ${isCatalogProduct ? styles.catalogImageWrap : ''}`}>
          {product.image
            ? <img {...publicImageDelivery(product.image, '(max-width: 768px) 50vw, 25vw')} loading="lazy" decoding="async" alt={product.name} className={`${styles.productImg} ${isCatalogProduct ? styles.catalogProductImg : ''}`} />
            : <div className={styles.productImg} role="img" aria-label={product.name} />}
          {showStore && <span className={styles.storeBadge}>{product.store}</span>}
          {isCatalogProduct && product.isBestSeller ? <span className={styles.bestSellerBadge}>پرفروش</span> : null}
          
          <button 
            className={`${styles.wishlistBtn} ${isInWishlist(product.id) ? styles.wished : ''}`}
            onClick={(e) => {
              e.stopPropagation();
              toggleWishlist(product);
            }}
            aria-label="افزودن به علاقه‌مندی‌ها"
          >
            <svg width="20" height="20" viewBox="0 0 24 24" fill={isInWishlist(product.id) ? "#ff4757" : "none"} stroke={isInWishlist(product.id) ? "#ff4757" : "currentColor"} strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
              <path d="M20.84 4.61a5.5 5.5 0 00-7.78 0L12 5.67l-1.06-1.06a5.5 5.5 0 00-7.78 7.78l1.06 1.06L12 21.23l7.78-7.78 1.06-1.06a5.5 5.5 0 000-7.78z"/>
            </svg>
          </button>
        </div>
        <div className={styles.cardBody}>
          <div className={styles.brandName}>{product.brand}</div>
          <div className={styles.productName}>{product.name}</div>{!isCatalogProduct && product.displayNameEn && <small lang="en" dir="ltr">{product.displayNameEn}</small>}
          <div className={styles.priceRow} style={{justifyContent: 'flex-start'}}>
            <span className={styles.priceToman} style={{color: '#fff', fontSize: '1.1rem'}}><PriceDisplay pricing={cardPricing || product.pricing || {finalPriceToman:tomanPrice}} starting={cardPricing?.varies} /></span>
          </div>
          <button className={styles.cartBtn} onClick={(e) => {
            e.stopPropagation();
            if (isCatalogProduct) {
              handleSelect(product);
              return;
            }
            addToCart(product);
            alert(`«${product.name}» به سبد خرید افزوده شد.`);
          }}>
            {isCatalogProduct ? 'مشاهده و انتخاب محصول' : 'افزودن به سبد خرید'}
          </button>
        </div>
      </div>
    );
  };

  return (
    <div>
      {/* Laptops */}
      <section id="laptops" className={styles.slider}>
        <div className="container">
          <div className={styles.sectionHeader}>
            <h2 className={styles.sectionTitle}>
              <span className={styles.sectionTitleDot}></span>
              لپتاپ های استوک
            </h2>
            <button className={styles.seeAllBtn} onClick={() => router.push('/stock-laptops')}>مشاهده همه ←</button>
          </div>
          <div className={styles.productGrid}>
            {allLaptops.map(p => <ProductCard key={p.id} product={p} showStore={true} />)}
          </div>
        </div>
      </section>

      {/* Trending */}
      <section id="trending" className={styles.slider}>
        <div className="container">
          <div className={styles.sectionHeader}>
            <h2 className={styles.sectionTitle}>
              <span className={styles.sectionTitleDot}></span>
              محصولات پرفروش و محبوب
            </h2>
            <button className={styles.seeAllBtn} onClick={() => router.push('/best-sellers')}>مشاهده همه ←</button>
          </div>
          <div className={styles.productGrid}>
            {allTrending.map(p => <ProductCard key={p.id} product={p} showStore={true} isCatalogProduct />)}
          </div>
        </div>
      </section>
    </div>
  );
}
