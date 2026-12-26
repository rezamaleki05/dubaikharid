import { assess } from '@/lib/profitProtection';
import { profitContext } from '@/lib/profitService';
import { getPricingClock } from './pricingClock';
import 'server-only';
import { laptopDisplayName } from './laptopIdentity.js';

import { cache } from 'react';
import { prisma } from '@/lib/prisma';
import { PUBLIC_PRODUCT_PAGE_VISIBILITY, PUBLIC_PRODUCT_VISIBILITY } from '@/lib/publicCatalog';
import { getProductCoverImage } from '@/lib/productGallery';
import { getPublicLaptopModelForUnit } from '@/lib/publicLaptopSeo';
import { resolveProductVariantPriceFromData } from '@/lib/productSupplyPricingDomain';
import { getPricingSettings } from '@/lib/settings';

export const getSeoProduct = cache(async id => {
  if (typeof id !== 'string' || !id || id.length > 180) return null;
  const product = await prisma.product.findFirst({
    where: { OR: [{ id }, { slug: id }], ...PUBLIC_PRODUCT_PAGE_VISIBILITY },
    select: {
      accessoryProfile: { select: { categorySlug: true } },
      categoryId:true,status: true, id: true, slug: true, nameFa: true, nameEn: true, description: true, image: true,
      priceAed: true, priceToman: true, supplyMode: true, weight: true,
      discountPercent: true,
  discountPolicy: true, hasDiscount: true, updatedAt: true,
      images: {
        where: { colorOptionId: null },
        orderBy: [{ sortOrder: 'asc' }, { createdAt: 'asc' }],
        select: { id: true, url: true, sortOrder: true, isPrimary: true },
      },
      brand: { select: { id: true, name: true, faName: true, showInBrandDirectory: true } },
      store: { select: { id: true, name: true } },
      category: { select: { id: true, name: true } },
      variants: {
        where: { isActive: true },
        select: {
          id: true,
          priceAedOverride: true,
          priceTomanOverride: true,
          discountPercentOverride: true,
      discountPolicy: true,
          weightOverride: true,
          inventory: { select: { stock: true, reserved: true } },
        },
      },
    },
  });
  if (product) {
    const settings = product.supplyMode === 'EXTERNAL_DUBAI' ? await getPricingSettings() : null;
    const context=await profitContext(prisma,[product]);
    const pricedVariants = product.variants.flatMap(variant => {
      try {
        return [{ ...resolveProductVariantPriceFromData({ product, variant, settings, now:getPricingClock() }), available: !assess(product,variant,context,getPricingClock()).blocked && !resolveProductVariantPriceFromData({ product, variant, settings, now:getPricingClock() }).requiresPriceReview && product.status === 'active' && (product.supplyMode === 'EXTERNAL_DUBAI' || Boolean(variant.inventory && variant.inventory.stock - variant.inventory.reserved > 0)) }];
      } catch {
        return [];
      }
    });
    const purchasable = pricedVariants.filter(price => price.available);
    const prices = (purchasable.length ? purchasable : pricedVariants).map(price => BigInt(price.finalPriceToman));
    const lowPrice = prices.length ? prices.reduce((minimum, price) => price < minimum ? price : minimum) : null;
    const highPrice = prices.length ? prices.reduce((maximum, price) => price > maximum ? price : maximum) : null;
    const inStock = purchasable.length > 0;
    return {
      kind: 'product',
      ...product,
      name: product.nameFa,
      image: getProductCoverImage(product, null),
      inStock,
      availableOfferCount: purchasable.length,
      priceValidUntil: purchasable.length && purchasable.every(p=>p.discountEndsAt && p.discountEndsAt === purchasable[0].discountEndsAt) ? purchasable[0].discountEndsAt.slice(0,10) : null,
      seoPriceRange: lowPrice === null ? null : {
        lowPriceToman: lowPrice.toString(),
        highPriceToman: highPrice.toString(),
        varies: lowPrice !== highPrice,
      },
    };
  }
  const laptop = await prisma.laptop.findFirst({
    where: { id, status: { in: ['AVAILABLE', 'RESERVED', 'SOLD', 'INACTIVE'] }, archivedAt: null },
    select: {
      id: true, name: true, brand: true, model: true, series: true, displayNameFa: true, displayNameEn: true, cpu: true, ram: true, storage: true,
      image: true, priceToman: true, status: true, updatedAt: true,
    },
  });
  if (!laptop) return null;
  const modelGroup = await getPublicLaptopModelForUnit(laptop.id);
  if (!modelGroup) return null;
  return {
    kind: 'laptop',
    ...laptop,
    name: laptopDisplayName(laptop),
    modelGroup,
    canonicalPath: modelGroup ? `/laptops/${modelGroup.slug}` : null,
  };
});

export const getSeoStore = cache(async id => prisma.store.findUnique({
  where: { id },
  select: {
    id: true, name: true, desc: true, url: true, img: true,
    _count: { select: { products: { where: PUBLIC_PRODUCT_VISIBILITY } } },
  },
}).then(store => store ? { ...store, productCount: store._count.products } : null));

export const getSeoBrand = cache(async id => prisma.brand.findFirst({
  where: { id, showInBrandDirectory: true },
  select: {
    id: true, name: true, faName: true, cat: true, img: true,
    _count: { select: { products: { where: PUBLIC_PRODUCT_VISIBILITY } } },
  },
}).then(brand => brand ? { ...brand, productCount: brand._count.products } : null));
