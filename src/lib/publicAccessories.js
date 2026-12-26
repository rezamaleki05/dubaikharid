import { assess } from '@/lib/profitProtection';
import { profitContext } from '@/lib/profitService';
import { getPricingClock } from './pricingClock';
import { resolveProductVariantPriceFromData } from './productSupplyPricingDomain.js';
import { publicPricing } from './discountPricing.js';
import "server-only";
import { cache } from "react";
import { prisma } from "@/lib/prisma";
import { publicProductHref } from "./productUrl";
import { accessoryAvailable } from "./laptopAccessoryDomain";
const imageSelect = {
  id: true,
  url: true,
  sortOrder: true,
  isPrimary: true,
  altFa: true,
  altEn: true,
};
export const PUBLIC_ACCESSORY_SELECT = {
  categoryId:true,supplyMode: true, priceToman: true, priceAed: true, weight: true, hasDiscount: true, discountPercent: true, discountPolicy: true,
  status: true,
  id: true,
  slug: true,
  nameFa: true,
  nameEn: true,
  description: true,
  image: true,
  updatedAt: true,
  brand: { select: { id: true, name: true, faName: true } },
  accessoryProfile: {
    select: {
      categorySlug: true,
      partNumber: true,
      modelNumber: true,
      shortTechnicalName: true,
      compatibilityNotes: true,
      seoTitle: true,
      seoDescription: true,
      isFeatured: true,
      compatibility: {
        select: {
          laptopModel: {
            select: {
              id: true,
              name: true,
              series: true,
              exactModel: true,
              brand: { select: { name: true } },
            },
          },
        },
      },
    },
  },
  images: { select: imageSelect, orderBy: { sortOrder: "asc" } },
  attributeValues: {
    select: {
      textValue: true,
      numberValue: true,
      categoryAttribute: {
        select: { attribute: { select: { code: true, nameFa: true } } },
      },
    },
  },
  variants: {
    where: { isActive: true },
    orderBy: [{ isDefault: "desc" }, { sortOrder: "asc" }],
    select: {
      id: true,
      productId: true,
      sku: true,
      isActive: true,
      isDefault: true,
      priceTomanOverride: true, discountPercentOverride: true, discountPolicy: true, weightOverride: true,
      inventory: { select: { stock: true, reserved: true } },
      accessoryImages: { select: imageSelect, orderBy: { sortOrder: "asc" } },
      accessoryOffer: {
        select: {
          authenticity: true,
          condition: true,
          grade: true,
          healthPercent: true,
          cycleCount: true,
          powerOnHours: true,
          smartStatus: true,
          tested: true,
          testNotes: true,
          warrantyDays: true,
          manufactureDate: true,
          offerNotes: true,
        },
      },
    },
  },
};
export function serializeAccessory(row,context) {
  const variants = row.variants
    .filter((x) => x.accessoryOffer)
    .map((v) => {
      let pricing = null; try { pricing = publicPricing(resolveProductVariantPriceFromData({product: row, variant: v, now:getPricingClock()})); } catch {}
      const blocked=!context||assess(row,v,context,getPricingClock()).blocked;
      return ({
      ...v,
      priceReview:blocked&&row.status==='active'&&accessoryAvailable(v)>0,
      originalPriceToman: v.priceTomanOverride == null ? null : String(v.priceTomanOverride),
      pricing,
      priceTomanOverride: pricing?.finalPriceToman ?? null,
      available: !blocked && Boolean(pricing) && row.status === "active" && Number(v.priceTomanOverride) > 0 ? accessoryAvailable(v) : 0,
    }); });
  const available = variants.filter((v) => v.available > 0);
  const prices = (available.length ? available : variants).map(v => Number(v.priceTomanOverride)).filter(price => Number.isFinite(price) && price > 0);
  return JSON.parse(
    JSON.stringify({
      ...row,
      variants,
      publicHref: publicProductHref(row),
      priceFrom: prices.length ? Math.min(...prices) : null,
      startingPricing: [...(available.length ? available : variants)].filter(v=>v.pricing).sort((a,b)=>Number(a.priceTomanOverride)-Number(b.priceTomanOverride))[0]?.pricing || null,
      priceVaries: new Set(prices).size > 1,
    }),
  );
}
export async function getPublicAccessories({
  category = null,
  laptopModelId = null,
} = {}) {
  const rows = await prisma.product.findMany({
    where: {
      status: "active",
      accessoryProfile: {
        is: {
          ...(category ? { categorySlug: category } : {}),
          ...(laptopModelId
            ? { compatibility: { some: { laptopModelId } } }
            : {}),
        },
      },
      variants: { some: { isActive: true, accessoryOffer: { isNot: null } } },
    },
    select: PUBLIC_ACCESSORY_SELECT,
    orderBy: { createdAt: "desc" },
    take: 100,
  });
  const context=await profitContext(prisma,rows);
  return rows.map(row=>serializeAccessory(row,context));
}
export const getPublicAccessory = cache(async (category, slug) => {
  const row = await prisma.product.findFirst({
    where: {
      slug,
      status: { in: ["active", "needs_update", "broken_link"] },
      accessoryProfile: { is: { categorySlug: category } },
    },
    select: PUBLIC_ACCESSORY_SELECT,
  });
  return row ? serializeAccessory(row,await profitContext(prisma,[row])) : null;
});
