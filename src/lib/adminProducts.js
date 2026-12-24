import { validateDiscountPolicy } from './discountPricing.js';
import 'server-only';

import { sameSourceHomepage } from './productSourceDomain.js';
import { randomUUID } from 'node:crypto';
import { normalizeProductSourceUrl, parseExternalHttpUrl } from '@/lib/externalUrls';
import { productNameApiFields, validateProductNames } from '@/lib/productNames';
import {
  getProductCoverImage,
  getProductPrimaryImage,
  serializeProductImages,
} from '@/lib/productGallery';
import {
  normalizeNullableAedPrice,
  normalizeNullableTomanPrice,
  PRODUCT_SUPPLY_MODE_SET,
} from '@/lib/productSupplyPricingDomain';

export const PRODUCT_STATUSES = Object.freeze(['active', 'hidden', 'needs_update', 'broken_link']);
export const PRODUCT_STATUS_SET = new Set(PRODUCT_STATUSES);

export const adminProductInclude = Object.freeze({
  variants: {select:{id:true,productId:true,isActive:true,priceAedOverride:true,priceTomanOverride:true,discountPercentOverride:true,discountPolicy:true,weightOverride:true}},
  brand: { select: { id: true, name: true, faName: true, url: true } },
  category: { select: { id: true, name: true, query: true } },
  store: { select: { id: true, name: true, url: true } },
  images: { where: { colorOptionId: null }, orderBy: [{ sortOrder: 'asc' }, { createdAt: 'asc' }] },
});

const EDITABLE_FIELDS = new Set([
  'nameFa', 'nameEn', 'description', 'slug', 'code', 'brandId', 'categoryId', 'storeId', 'priceAed', 'weight',
  'originalLink', 'image', 'gender', 'discountPercent', 'discountPolicy', 'hasDiscount', 'isBestSeller', 'status',
]);

function cleanOptionalString(value, maxLength) {
  if (value === null || value === undefined || value === '') return null;
  if (typeof value !== 'string') return undefined;
  const cleaned = value.trim();
  if (!cleaned || cleaned.length > maxLength) return undefined;
  return cleaned;
}

function parseFiniteNumber(value, { min = 0, max = Number.MAX_SAFE_INTEGER } = {}) {
  if (value === '' || value === null || value === undefined) return undefined;
  const parsed = typeof value === 'number' ? value : Number(value);
  if (!Number.isFinite(parsed) || parsed < min || parsed > max) return undefined;
  return parsed;
}

export function slugifyProductName(value) {
  const slug = String(value || '')
    .normalize('NFKD')
    .toLowerCase()
    .trim()
    .replace(/[^\p{Letter}\p{Number}]+/gu, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 120);
  return slug || `product-${randomUUID().slice(0, 8)}`;
}

export function createProductCode() {
  return `DK-${randomUUID().replaceAll('-', '').slice(0, 10).toUpperCase()}`;
}

export function validateProductPayload(body, { partial = false, allowSupplyPricing = false } = {}) {
  if (!body || typeof body !== 'object' || Array.isArray(body)) {
    return { error: 'بدنه درخواست معتبر نیست.' };
  }
  const allowedFields = allowSupplyPricing
    ? new Set([...EDITABLE_FIELDS, 'supplyMode', 'priceToman'])
    : EDITABLE_FIELDS;
  if (Object.keys(body).some(key => !allowedFields.has(key))) {
    return { error: 'فیلد غیرمجاز در درخواست وجود دارد.' };
  }

  const data = {};
  const relationIds = {};
  if (Object.hasOwn(body, 'discountPolicy')) {
    try { data.discountPolicy = validateDiscountPolicy(body.discountPolicy, { currency: body.supplyMode === 'IRAN_STOCK' ? 'TOMAN' : (body.priceAed != null ? 'AED' : null), originalPrice: body.supplyMode === 'IRAN_STOCK' ? body.priceToman : body.priceAed }); } catch (e) { return { error: e.message }; }
  }

  const names = validateProductNames(body, { partial });
  if (names.error) return names;
  Object.assign(data, names.data);
  // Expand-contract compatibility: keep the required legacy column synchronized
  // until a later, separately deployed contract migration removes Product.name.
  if (Object.hasOwn(names.data, 'nameFa')) data.name = names.data.nameFa;

  if (Object.hasOwn(body, 'description')) {
    if (body.description === null || body.description === '') {
      data.description = null;
    } else if (typeof body.description !== 'string') {
      return { error: 'توضیحات محصول معتبر نیست.' };
    } else {
      const description = body.description.trim();
      if (description.length > 20_000) return { error: 'توضیحات محصول حداکثر ۲۰٬۰۰۰ کاراکتر است.' };
      data.description = description || null;
    }
  }

  if (!partial || Object.hasOwn(body, 'brandId')) {
    const brandId = cleanOptionalString(body.brandId, 128);
    if (brandId === undefined) return { error: 'برند انتخاب‌شده معتبر نیست.' };
    data.brandId = brandId;
    if (brandId) relationIds.brandId = brandId;
  }

  if (!partial || Object.hasOwn(body, 'categoryId')) {
    const categoryId = cleanOptionalString(body.categoryId, 128);
    if (!categoryId) return { error: 'دسته‌بندی معتبر الزامی است.' };
    data.categoryId = categoryId;
    relationIds.categoryId = categoryId;
  }
  if (!partial || Object.hasOwn(body, 'storeId')) {
    const storeId = cleanOptionalString(body.storeId, 128);
    if (storeId === undefined) return { error: 'فروشگاه مبدا معتبر نیست.' };
    data.storeId = storeId;
    if (storeId) relationIds.storeId = storeId;
  }

  if (allowSupplyPricing) {
    const supplyMode = body.supplyMode || 'EXTERNAL_DUBAI';
    if (!PRODUCT_SUPPLY_MODE_SET.has(supplyMode)) return { error: 'روش تأمین محصول معتبر نیست.' };
    data.supplyMode = supplyMode;

    const priceAed = normalizeNullableAedPrice(body.priceAed);
    if (priceAed.error) return priceAed;
    const priceToman = normalizeNullableTomanPrice(body.priceToman);
    if (priceToman.error) return priceToman;
    if (supplyMode === 'EXTERNAL_DUBAI' && priceAed.value === null) {
      return { error: 'محصول با تأمین دبی به قیمت معتبر درهم نیاز دارد.' };
    }
    if (supplyMode === 'IRAN_STOCK' && priceToman.value === null) {
      return { error: 'محصول موجود در ایران به قیمت معتبر تومان نیاز دارد.' };
    }
    data.priceAed = priceAed.value;
    data.priceToman = priceToman.value;
  } else if (!partial || Object.hasOwn(body, 'priceAed')) {
    const priceAed = parseFiniteNumber(body.priceAed, { min: 0.01, max: 9999999999.99 });
    if (priceAed === undefined) return { error: 'قیمت درهم باید عددی مثبت و معتبر باشد.' };
    data.priceAed = priceAed.toFixed(2);
  }

  if (!partial || Object.hasOwn(body, 'weight')) {
    const weight = parseFiniteNumber(body.weight ?? 1, { min: 0.01, max: 10000 });
    if (weight === undefined) return { error: 'وزن محصول معتبر نیست.' };
    data.weight = weight;
  }

  if (Object.hasOwn(body, 'slug')) {
    const slug = cleanOptionalString(body.slug, 140);
    if (!slug || !/^[\p{Letter}\p{Number}]+(?:-[\p{Letter}\p{Number}]+)*$/u.test(slug)) {
      return { error: 'اسلاگ محصول معتبر نیست.' };
    }
    data.slug = slug.toLowerCase();
  }

  if (Object.hasOwn(body, 'code')) {
    const code = cleanOptionalString(body.code, 64);
    if (!code || !/^[A-Za-z0-9_-]+$/.test(code)) return { error: 'کد محصول معتبر نیست.' };
    data.code = code.toUpperCase();
  }

  if (Object.hasOwn(body, 'originalLink')) {
    if (body.originalLink === null || body.originalLink === '') {
      data.originalLink = null;
      data.sourceUrlKey = null;
    } else {
      const normalized = normalizeProductSourceUrl(body.originalLink);
      if (!normalized) return { error: 'لینک اصلی محصول معتبر نیست.' };
      data.originalLink = parseExternalHttpUrl(body.originalLink).toString();
      data.sourceUrlKey = normalized;
    }
  }

  if (Object.hasOwn(body, 'image')) {
    if (body.image === null || body.image === '') {
      data.image = null;
    } else {
      const image = parseExternalHttpUrl(body.image, { maxLength: 2048 });
      if (!image) return { error: 'آدرس تصویر باید یک URL امن http/https باشد.' };
      data.image = image.toString();
    }
  }

  if (Object.hasOwn(body, 'gender')) {
    const gender = cleanOptionalString(body.gender, 32);
    if (body.gender && !gender) return { error: 'مقدار جنسیت معتبر نیست.' };
    data.gender = gender;
  }

  if (Object.hasOwn(body, 'status')) {
    if (typeof body.status !== 'string' || !PRODUCT_STATUS_SET.has(body.status)) {
      return { error: 'وضعیت محصول معتبر نیست.' };
    }
    data.status = body.status;
  }

  if (Object.hasOwn(body, 'discountPercent')) {
    const discountPercent = parseFiniteNumber(body.discountPercent, { min: 0, max: 100 });
    if (discountPercent === undefined || !Number.isInteger(discountPercent)) {
      return { error: 'درصد تخفیف باید عدد صحیح بین صفر تا صد باشد.' };
    }
    data.discountPercent = discountPercent;
  }

  for (const field of ['hasDiscount', 'isBestSeller']) {
    if (Object.hasOwn(body, field)) {
      if (typeof body[field] !== 'boolean') return { error: 'مقدار گزینه محصول معتبر نیست.' };
      data[field] = body[field];
    }
  }

  if (!partial) {
    data.slug ||= slugifyProductName(data.nameEn);
    data.code ||= createProductCode();
    data.status ||= 'active';
    data.hasDiscount ??= false;
    data.isBestSeller ??= false;
    data.discountPercent ??= 0;
  }

  if (partial && Object.keys(data).length === 0) return { error: 'تغییری ارسال نشده است.' };
  return { data, relationIds };
}

// Homepages are shared fallback metadata, not unique Product listing identities.
// Keep sourceUrlKey deduplication for actual listing URLs, independently of variants.
export async function prepareProductSourceData(client, data, current = {}) {
  if (!['originalLink', 'brandId', 'storeId'].some(key => Object.hasOwn(data, key))) return;
  const merged = { ...current, ...data };
  const url = merged.originalLink;
  if (!url) { data.sourceUrlKey = null; return; }
  const [brand, store] = await Promise.all([
    merged.brandId ? client.brand.findUnique({ where: { id: merged.brandId }, select: { url: true } }) : null,
    merged.storeId ? client.store.findUnique({ where: { id: merged.storeId }, select: { url: true } }) : null,
  ]);
  const homepage = merged.storeId ? store?.url : brand?.url;
  data.sourceUrlKey = sameSourceHomepage(normalizeProductSourceUrl(url), normalizeProductSourceUrl(homepage)) ? null : normalizeProductSourceUrl(url);
}

export async function validateProductRelations(prisma, relationIds) {
  const checks = [
    ['brandId', 'brand', 'برند'],
    ['categoryId', 'category', 'دسته‌بندی'],
    ['storeId', 'store', 'فروشگاه'],
  ].filter(([field]) => relationIds[field]);

  const results = await Promise.all(checks.map(([, model], index) => (
    prisma[model].findUnique({ where: { id: relationIds[checks[index][0]] }, select: { id: true } })
  )));
  const missingIndex = results.findIndex(result => !result);
  return missingIndex === -1 ? null : `${checks[missingIndex][2]} انتخاب‌شده پیدا نشد.`;
}

export function serializeAdminProduct(product) {
  const blobPathnameById = new Map((product.images || []).map(image => [image.id, image.blobPathname || null]));
  const images = serializeProductImages(product).map(image => ({
    ...image,
    blobPathname: blobPathnameById.get(image.id) || null,
  }));
  const primaryImage = getProductPrimaryImage(product);
  return {
    id: product.id,
    variants: product.variants ? JSON.parse(JSON.stringify(product.variants)) : [],
    code: product.code,
    ...productNameApiFields(product),
    description: product.description,
    slug: product.slug,
    priceAed: product.priceAed == null ? null : Number(product.priceAed),
    priceToman: product.priceToman == null ? null : product.priceToman.toFixed(0),
    supplyMode: product.supplyMode,
    weight: product.weight,
    originalLink: product.originalLink,
    image: getProductCoverImage(product, null),
    legacyImage: product.image,
    images,
    primaryImage,
    gender: product.gender,
    discountPercent: product.discountPercent,
    hasDiscount: product.hasDiscount,
    discountPolicy: product.discountPolicy ?? null,
    isBestSeller: product.isBestSeller,
    status: product.status,
    brandId: product.brandId,
    categoryId: product.categoryId,
    storeId: product.storeId,
    brand: product.brand,
    category: product.category,
    store: product.store,
    createdAt: product.createdAt.toISOString(),
    updatedAt: product.updatedAt.toISOString(),
  };
}
