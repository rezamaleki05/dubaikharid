import { assess } from '@/lib/profitProtection';
import { profitContext } from '@/lib/profitService';
import { getPricingClock } from './pricingClock';
import { productDiscountWhere } from './discountQuery';
import { publicPricing } from './discountPricing.js';
import { publicProductHref } from './productUrl';
import 'server-only';

import { serializeProductColorGalleries } from '@/lib/productColorGallery';

import { prisma } from '@/lib/prisma';
import { productNameApiFields } from '@/lib/productNames';
import {
  publicVariantAxes,
  publicVariantOptions,
  resolveProductCartLineFromData,
} from '@/lib/productCartDomain';
import { resolveProductVariantPriceFromData } from '@/lib/productSupplyPricingDomain';
import { getPricingSettings } from '@/lib/settings';
import {
  getProductCoverImage,
  getProductPrimaryImage,
  serializeProductImages,
} from '@/lib/productGallery';
import { meaningfulSearchTerms, searchTextCandidates } from '@/lib/searchNormalization';

export const PUBLIC_PRODUCT_STATUS = 'active';
export const PUBLIC_PRODUCT_VISIBILITY = Object.freeze({ status: PUBLIC_PRODUCT_STATUS });
// Unavailable/invalid-source products retain their pages; hidden remains a public removal.
export const PUBLIC_PRODUCT_PAGE_VISIBILITY = Object.freeze({ status: { in: ['active', 'needs_update', 'broken_link'] } });
export const PUBLIC_PRODUCT_PLACEHOLDER = '/images/product-placeholder.svg';

export const PUBLIC_PRODUCT_SELECT = Object.freeze({
  categoryId:true,
  status: true,
  accessoryProfile: { select: { categorySlug: true, partNumber: true, modelNumber: true } },
  id: true,
  nameFa: true,
  nameEn: true,
  description: true,
  slug: true,
  priceAed: true,
  priceToman: true,
  supplyMode: true,
  weight: true,
  originalLink: true,
  image: true,
  images: {
    where: { colorOptionId: null },
    orderBy: [{ sortOrder: 'asc' }, { createdAt: 'asc' }],
    select: {
      id: true,
      url: true,
      colorOptionId: true,
      sortOrder: true,
      isPrimary: true,
      altFa: true,
      altEn: true,
    },
  },
  gender: true,
  discountPercent: true,
  discountPolicy: true,
  hasDiscount: true,
  isBestSeller: true,
  createdAt: true,
  updatedAt: true,
  brand: { select: { id: true, name: true, faName: true, url: true } },
  category: { select: { id: true, name: true, query: true } },
  store: { select: { id: true, name: true, url: true } },
  variants: {
    where: { isActive: true },
    orderBy: [{ isDefault: 'desc' }, { sortOrder: 'asc' }, { createdAt: 'asc' }],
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
});

const CATEGORY_ALIASES = Object.freeze({
  clothing: ['clothing', 'fashion', 'لباس', 'پوشاک', 'مد و پوشاک'],
  pants: ['pants', 'trousers', 'شلوار', 'سرهمی'],
  shoes: ['shoes', 'shoe', 'footwear', 'کفش', 'کیف و کفش', 'sports'],
  accessories: ['accessories', 'accessory', 'اکسسوری', 'ساعت و اکسسوری'],
  bags: ['bags', 'bag', 'handbag', 'backpack', 'کیف', 'کوله'],
  watches_glasses: ['watches_glasses', 'watch', 'watches', 'glasses', 'ساعت', 'عینک'],
  wallets_belts: ['wallets_belts', 'wallet', 'belt', 'کیف پول', 'کمربند'],
  mobile: ['mobile', 'phone', 'phones', 'tablet', 'موبایل', 'گوشی', 'تبلت'],
  phones: ['mobile', 'phone', 'phones', 'tablet', 'electronics', 'گوشی', 'موبایل', 'تبلت', 'دیجیتال'],
  electronics: ['electronics', 'electronic', 'digital', 'tech', 'تکنولوژی', 'الکترونیک', 'دیجیتال'],
  beauty_health: ['beauty', 'perfume', 'health', 'pills', 'supplement', 'pharmacy', 'عطر', 'آرایشی', 'مکمل', 'قرص', 'بهداشتی', 'سلامت'],
  beauty: ['beauty', 'perfume', 'عطر', 'آرایشی', 'زیبایی'],
  health: ['health', 'pills', 'supplement', 'pharmacy', 'مکمل', 'قرص', 'بهداشتی', 'سلامت'],
  sportsShoes: ['sports', 'shoes', 'shoe', 'footwear', 'ورزشی', 'اسپورت', 'کفش'],
  acc_tech: ['accessories', 'bags', 'watches_glasses', 'wallets_belts', 'electronics', 'tech', 'اکسسوری', 'ساعت', 'کیف', 'تکنولوژی', 'الکترونیک'],
});

const SCOPE_KEYS = new Set([
  'all', 'men', 'women', 'kids', 'clothing', 'sportsShoes', 'accessories',
  'watches', 'mobile', 'electronics', 'beautyHealth', 'other',
]);
const SORT_KEYS = new Set(['newest', 'price_asc', 'price_desc', 'discount', 'best_sellers']);

function textCondition(value) {
  return [
    { id: value },
    { name: { equals: value, mode: 'insensitive' } },
    { name: { contains: value, mode: 'insensitive' } },
  ];
}

function categoryRelation(aliases) {
  return {
    category: {
      is: {
        OR: aliases.flatMap(value => [
          { id: value },
          { name: { equals: value, mode: 'insensitive' } },
          { name: { contains: value, mode: 'insensitive' } },
          { query: { equals: value, mode: 'insensitive' } },
        ]),
      },
    },
  };
}

function excludedCategoryRelation(aliases) {
  return { NOT: categoryRelation(aliases) };
}

function categoryWhere(category) {
  if (!category || category === 'all') return null;
  const aliases = CATEGORY_ALIASES[category] || [category];
  if (category === 'others') {
    return excludedCategoryRelation([
      ...CATEGORY_ALIASES.phones,
      ...CATEGORY_ALIASES.beauty,
      ...CATEGORY_ALIASES.health,
    ]);
  }
  return categoryRelation(aliases);
}

function scopeWhere(scope) {
  if (scope === 'men' || scope === 'women' || scope === 'kids') {
    return { gender: { equals: scope, mode: 'insensitive' } };
  }
  if (scope === 'clothing' || scope === 'sportsShoes') {
    return { gender: { in: ['men', 'women', 'kids'] } };
  }
  if (scope === 'accessories') {
    return categoryRelation([
      ...CATEGORY_ALIASES.accessories,
      ...CATEGORY_ALIASES.bags,
      ...CATEGORY_ALIASES.watches_glasses,
      ...CATEGORY_ALIASES.wallets_belts,
    ]);
  }
  if (scope === 'watches') return categoryRelation(CATEGORY_ALIASES.watches_glasses);
  if (scope === 'mobile') return categoryRelation(CATEGORY_ALIASES.mobile);
  if (scope === 'electronics') return categoryRelation(CATEGORY_ALIASES.electronics);
  if (scope === 'beautyHealth') return categoryRelation(CATEGORY_ALIASES.beauty_health);
  if (scope === 'other') {
    return {
      AND: [
        { OR: [{ gender: null }, { gender: { notIn: ['men', 'women', 'kids'] } }] },
        excludedCategoryRelation([
          ...CATEGORY_ALIASES.clothing,
          ...CATEGORY_ALIASES.pants,
          ...CATEGORY_ALIASES.shoes,
          ...CATEGORY_ALIASES.accessories,
          ...CATEGORY_ALIASES.bags,
          ...CATEGORY_ALIASES.watches_glasses,
          ...CATEGORY_ALIASES.wallets_belts,
        ]),
      ],
    };
  }
  return null;
}

function brandWhere(values) {
  if (!values.length) return null;
  return {
    brand: {
      is: {
        OR: values.flatMap(value => [
          ...textCondition(value),
          { faName: { equals: value, mode: 'insensitive' } },
        ]),
      },
    },
  };
}

function storeWhere(value) {
  if (!value) return null;
  return { store: { is: { OR: textCondition(value) } } };
}

function searchWhere(search) {
  if (!search) return null;
  const terms = meaningfulSearchTerms(search);
  return {
    OR: [
      { nameFa: { contains: search, mode: 'insensitive' } },
      { nameEn: { contains: search, mode: 'insensitive' } },
      {
        AND: terms.map(term => ({ OR: searchTextCandidates(term).flatMap(value => [
          { accessoryProfile: {is:{OR:[{partNumber:{contains:value,mode:'insensitive'}},{modelNumber:{contains:value,mode:'insensitive'}},{compatibility:{some:{laptopModel:{name:{contains:value,mode:'insensitive'}}}}}]}}},
          { code: { contains: value, mode: 'insensitive' } },
          { nameFa: { contains: value, mode: 'insensitive' } },
          { nameEn: { contains: value, mode: 'insensitive' } },
          { brand: { is: { OR: [
            { name: { contains: value, mode: 'insensitive' } },
            { faName: { contains: value, mode: 'insensitive' } },
          ] } } },
          { category: { is: { OR: [
            { name: { contains: value, mode: 'insensitive' } },
            { query: { contains: value, mode: 'insensitive' } },
          ] } } },
          { store: { is: { name: { contains: value, mode: 'insensitive' } } } },
          { variants: { some: {
            OR: [
              { sku: { contains: value, mode: 'insensitive' } },
              { options: { some: { attributeOption: { OR: [
                { labelFa: { contains: value, mode: 'insensitive' } },
                { labelEn: { contains: value, mode: 'insensitive' } },
              ] } } } },
            ],
          } } },
          { attributeValues: { some: { attributeOption: { is: { OR: [
            { labelFa: { contains: value, mode: 'insensitive' } },
            { labelEn: { contains: value, mode: 'insensitive' } },
          ] } } } } },
        ]) })),
      },
    ],
  };
}

function orderByFor(sort) {
  if (sort === 'price_asc') return [{ priceAed: 'asc' }, { createdAt: 'desc' }];
  if (sort === 'price_desc') return [{ priceAed: 'desc' }, { createdAt: 'desc' }];
  if (sort === 'discount') return [{ discountPercent: 'desc' }, { createdAt: 'desc' }];
  return [{ createdAt: 'desc' }];
}

export function serializePublicProduct(product) {
  const category = product.category?.query || product.category?.name || '';
  const images = serializeProductImages(product);
  const primaryImage = getProductPrimaryImage(product);
  return {
    id: product.id,
    publicHref: publicProductHref(product),
    productId: product.id,
    product_type: 'iran_inventory',
    ...productNameApiFields(product),
    description: product.description || '',
    slug: product.slug,
    priceAed: product.priceAed == null ? null : Number(product.priceAed),
    priceToman: product.priceToman == null ? null : product.priceToman.toFixed(0),
    supplyMode: product.supplyMode,
    weight: product.weight,
    originalLink: product.originalLink || '',
    link: product.originalLink || '',
    sourceType: product.store ? 'STORE' : (product.originalLink && product.brand?.url ? 'OFFICIAL_BRAND_WEBSITE' : null),
    sourceName: product.store?.name || (product.originalLink ? (product.brand?.faName || product.brand?.name || '') : ''),
    sourceUrl: product.originalLink || product.store?.url || '',
    image: getProductCoverImage(product, PUBLIC_PRODUCT_PLACEHOLDER),
    legacyImage: product.image || null,
    images,
    primaryImage,
    gender: product.gender || '',
    discountPercent: product.hasDiscount ? product.discountPercent : 0,
    hasDiscount: product.hasDiscount && product.discountPercent > 0,
    isBestSeller: product.isBestSeller,
    brandId: product.brand?.id || null,
    brand: product.brand?.faName || product.brand?.name || '',
    brandName: product.brand?.name || '',
    categoryId: product.category?.id || null,
    category,
    categoryName: product.category?.name || '',
    storeId: product.store?.id || null,
    store: product.store?.name || '',
    spec: product.category?.name || '',
  };
}

export function publicProductCardPriceSummary(product, settings, context) {
  const priced = (product.variants || []).flatMap(variant => {
    const available = product.supplyMode === 'EXTERNAL_DUBAI'
      || (variant.inventory && variant.inventory.stock - variant.inventory.reserved > 0);
    if (!available || (context && assess(product,variant,context,getPricingClock()).blocked)) return [];
    try {
      const pricing = serializePublicVariantPricing(product, variant, settings);
      return pricing.requiresPriceReview ? [] : [pricing];
    } catch {
      return [];
    }
  });
  if (!priced.length) return null;
  const byFinalPrice = [...priced].sort((left, right) => {
    const leftPrice = BigInt(left.finalPriceToman);
    const rightPrice = BigInt(right.finalPriceToman);
    return leftPrice < rightPrice ? -1 : leftPrice > rightPrice ? 1 : 0;
  });
  const minimum = byFinalPrice[0];
  const maximum = byFinalPrice[byFinalPrice.length - 1];
  return {
    minimumFinalPriceToman: minimum.finalPriceToman,
    maximumFinalPriceToman: maximum.finalPriceToman,
    minimumOriginalPriceToman: minimum.originalFinalPriceToman,
    discountPercent: minimum.discountPercent,
    nextPriceChangeAt: priced.map(p=>p.nextPriceChangeAt).filter(Boolean).sort()[0] || null,
    varies: minimum.finalPriceToman !== maximum.finalPriceToman,
    availableVariantCount: priced.length,
  };
}

function serializeInformationalAttributes(values) {
  const grouped = new Map();
  for (const row of values || []) {
    const assignment = row.categoryAttribute;
    const attribute = assignment?.attribute;
    if (!attribute) continue;
    const current = grouped.get(attribute.code) || {
      code: attribute.code,
      nameFa: attribute.nameFa,
      nameEn: attribute.nameEn,
      inputType: attribute.inputType,
      unitFa: attribute.unitFa,
      unitEn: attribute.unitEn,
      sortOrder: assignment.sortOrder,
      values: [],
    };
    current.values.push(row.attributeOption ? {
      code: row.attributeOption.code,
      labelFa: row.attributeOption.labelFa,
      labelEn: row.attributeOption.labelEn,
      swatchHex: row.attributeOption.swatchHex,
      sortOrder: row.attributeOption.sortOrder,
      value: null,
    } : {
      code: null,
      labelFa: null,
      labelEn: null,
      swatchHex: null,
      value: row.textValue ?? (row.numberValue == null ? row.booleanValue : row.numberValue.toString()),
    });
    grouped.set(attribute.code, current);
  }
  return [...grouped.values()]
    .map(attribute => ({
      ...attribute,
      values: attribute.values.sort((left, right) => (left.sortOrder ?? 0) - (right.sortOrder ?? 0)),
    }))
    .sort((left, right) => left.sortOrder - right.sortOrder || left.code.localeCompare(right.code));
}

function serializePublicVariantPricing(product, variant, settings) {
  return publicPricing(resolveProductVariantPriceFromData({ product, variant, settings, now:getPricingClock() }));
}

export function normalizePublicCatalogOptions(options = {}) {
  const page = Number(options.page || 1);
  const limit = Number(options.limit || 24);
  if (options.scope && !SCOPE_KEYS.has(options.scope)) throw new Error('INVALID_FILTER');
  if (options.sort && !SORT_KEYS.has(options.sort)) throw new Error('INVALID_FILTER');
  const scope = SCOPE_KEYS.has(options.scope) ? options.scope : 'all';
  const sort = SORT_KEYS.has(options.sort) ? options.sort : 'newest';
  return {
    page: Number.isSafeInteger(page) && page >= 1 && page <= 1_000_000 ? page : null,
    limit: Number.isSafeInteger(limit) && limit >= 1 && limit <= 60 ? limit : null,
    scope,
    sort,
    category: typeof options.category === 'string' ? options.category.trim().slice(0, 120) : '',
    brands: Array.isArray(options.brands)
      ? options.brands.filter(value => typeof value === 'string' && value.trim()).map(value => value.trim().slice(0, 120)).slice(0, 20)
      : [],
    store: typeof options.store === 'string' ? options.store.trim().slice(0, 120) : '',
    search: typeof options.search === 'string' ? options.search.trim().slice(0, 160) : '',
    sale: options.sale === true,
    bestSeller: options.bestSeller === true || sort === 'best_sellers',
  };
}

function publicProductWhere(options, { includeBrand = true } = {}) {
  const clauses = [
    options.search ? null : { accessoryProfile: { is: null } },
    scopeWhere(options.scope),
    categoryWhere(options.category),
    includeBrand ? brandWhere(options.brands) : null,
    storeWhere(options.store),
    searchWhere(options.search),
    options.sale ? productDiscountWhere('ACTIVE') : null,
    options.bestSeller ? { isBestSeller: true } : null,
  ].filter(Boolean);
  return { ...PUBLIC_PRODUCT_VISIBILITY, ...(clauses.length ? { AND: clauses } : {}) };
}

// Effective-price sorts use a single bounded bulk pricing projection and the same engine,
// then hydrate only the requested page. No per-product queries or independent SQL formula.
async function pricedCatalogPage(where, options, settingsPromise) {
  const [rows,settings]=await Promise.all([prisma.product.findMany({where,take:10001,select:{categoryId:true,id:true,supplyMode:true,priceAed:true,priceToman:true,weight:true,hasDiscount:true,discountPercent:true,discountPolicy:true,variants:{where:{isActive:true},select:{id:true,priceAedOverride:true,priceTomanOverride:true,weightOverride:true,discountPercentOverride:true,discountPolicy:true,inventory:{select:{stock:true,reserved:true}}}}}}),settingsPromise]);
  if(rows.length>10000)throw new Error('PRICED_SORT_CAPACITY_EXCEEDED');
  const ctx=await profitContext(prisma,rows);
  const ranked=rows.map(p=>({id:p.id,price:publicProductCardPriceSummary(p,p.supplyMode==='EXTERNAL_DUBAI'?settings:null,ctx)}));
  ranked.sort((a,b)=>{if(!a.price||!b.price)return a.price?-1:b.price?1:a.id.localeCompare(b.id);if(options.sort==='discount')return b.price.discountPercent-a.price.discountPercent||a.id.localeCompare(b.id);const l=BigInt(a.price.minimumFinalPriceToman),r=BigInt(b.price.minimumFinalPriceToman);const cmp=l<r?-1:l>r?1:0;return (options.sort==='price_desc'?-cmp:cmp)||a.id.localeCompare(b.id)});
  const ids=ranked.slice((options.page-1)*options.limit,options.page*options.limit).map(x=>x.id);
  const products=ids.length?await prisma.product.findMany({where:{...where,id:{in:ids}},select:PUBLIC_PRODUCT_SELECT}):[];
  const byId=new Map(products.map(p=>[p.id,p]));return ids.map(id=>byId.get(id)).filter(Boolean);
}

export async function getPublicCatalog(rawOptions = {}) {
  const options = normalizePublicCatalogOptions(rawOptions);
  if (!options.page || !options.limit) throw new Error('INVALID_PAGINATION');
  const where = publicProductWhere(options);
  const facetWhere = publicProductWhere(options, { includeBrand: false });
  const skip = (options.page - 1) * options.limit;

  const settingsPromise=getPricingSettings();
  const [products, total, brands, settings] = await Promise.all([
    ['price_asc','price_desc','discount'].includes(options.sort) ? pricedCatalogPage(where, options, settingsPromise) : prisma.product.findMany({
      where,
      select: PUBLIC_PRODUCT_SELECT,
      orderBy: orderByFor(options.sort),
      skip,
      take: options.limit,
    }),
    prisma.product.count({ where }),
    prisma.brand.findMany({
      where: { products: { some: facetWhere } },
      select: { id: true, name: true, faName: true },
      orderBy: { name: 'asc' },
    }),
    settingsPromise,
  ]);

  const context=await profitContext(prisma,products);
  return {
    data: products.map(product => {
      const priceSummary=publicProductCardPriceSummary(product, product.supplyMode === 'EXTERNAL_DUBAI' ? settings : null,context);
      return {...serializePublicProduct(product),priceSummary,available:Boolean(priceSummary)};
    }),
    pagination: {
      page: options.page,
      limit: options.limit,
      total,
      totalPages: Math.max(1, Math.ceil(total / options.limit)),
    },
    filters: {
      brands: brands.map(brand => ({ ...brand, displayName: brand.faName || brand.name })),
    },
  };
}

export async function getPublicProduct(identifier) {
  if (typeof identifier !== 'string' || !identifier || identifier.length > 180) return null;
  const product = await prisma.product.findFirst({
    where: { OR: [{ id: identifier }, { slug: identifier }], ...PUBLIC_PRODUCT_PAGE_VISIBILITY },
    select: {
      ...PUBLIC_PRODUCT_SELECT,categoryId:true,
      images: { orderBy: PUBLIC_PRODUCT_SELECT.images.orderBy, select: PUBLIC_PRODUCT_SELECT.images.select },
      brand: { select: { id: true, name: true, faName: true, url: true, showInBrandDirectory: true } },
      category: {
        select: {
          id: true,
          name: true,
          query: true,
          attributeAssignments: {
            where: { isVariantDefining: true, attribute: { isActive: true } },
            orderBy: { sortOrder: 'asc' },
            select: {
              isRequired: true,
              sortOrder: true,
              attribute: {
                select: {
                  id: true,
                  code: true,
                  nameFa: true,
                  nameEn: true,
                  inputType: true,
                  unitFa: true,
                  unitEn: true,
                  sortOrder: true,
                },
              },
            },
          },
        },
      },
      attributeValues: {
        where: {
          categoryAttribute: {
            isVariantDefining: false,
            attribute: { isActive: true },
          },
        },
        select: {
          textValue: true,
          numberValue: true,
          booleanValue: true,
          categoryAttribute: {
            select: {
              sortOrder: true,
              attribute: {
                select: {
                  code: true,
                  nameFa: true,
                  nameEn: true,
                  inputType: true,
                  unitFa: true,
                  unitEn: true,
                },
              },
            },
          },
          attributeOption: {
            select: {
              code: true,
              labelFa: true,
              labelEn: true,
              swatchHex: true,
              sortOrder: true,
            },
          },
        },
      },
      variants: {
        where: { isActive: true },
        orderBy: [{ isDefault: 'desc' }, { sortOrder: 'asc' }, { createdAt: 'asc' }],
        select: {
          id: true,
          sku: true,
          optionSignature: true,
          isDefault: true,
          isActive: true,
          sortOrder: true,
          priceAedOverride: true,
          priceTomanOverride: true,
          discountPercentOverride: true,
      discountPolicy: true,
          weightOverride: true,
          options: {
            orderBy: { attribute: { code: 'asc' } },
            select: {
              attributeId: true,
              attributeOptionId: true,
              attribute: { select: { id: true, code: true, nameFa: true, nameEn: true, inputType: true, sortOrder: true } },
              attributeOption: { select: { id: true, code: true, labelFa: true, labelEn: true, swatchHex: true, sortOrder: true } },
            },
          },
          inventory: { select: { stock: true, reserved: true } },
        },
      },
    },
  });
  if (!product) return null;
  const variantAssignments = product.category?.attributeAssignments || [];
  const variantAxes = publicVariantAxes(product.variants, variantAssignments);
  const variantAxisCount = variantAssignments.length;
  const settings = product.supplyMode === 'EXTERNAL_DUBAI' ? await getPricingSettings() : null;
  const context=await profitContext(prisma,[product]);
  const resolutionProduct = { ...product, variantAxisCount };
  const variants = product.variants.map(variant => {
    let line;
    // Page presentation may retain a historical price; cart/order services never override status.
    try { line = resolveProductCartLineFromData({
      product: { ...resolutionProduct, status: 'active' },
      line: { productVariantId: variant.id, quantity: 1, requestKey: null },
      settings,
    });
    line.pricing = serializePublicVariantPricing(resolutionProduct, variant, settings);
    if(line.available&&assess(product,variant,context,getPricingClock()).blocked){line.available=false;line.code='PRICE_REVIEW';line.pricing.requiresPriceReview=true;}
    } catch {
      return { id: variant.id, sku: variant.sku || null, optionSignature: variant.optionSignature, isDefault: variant.isDefault, options: publicVariantOptions(variant), pricing: null, inventory: null, available: false, unavailableCode: 'PRICE_UNAVAILABLE' };
    }
    if (product.status !== 'active') { line.available = false; line.code = 'PRODUCT_UNAVAILABLE'; }
    return {
      id: variant.id,
      sku: variant.sku || null,
      optionSignature: variant.optionSignature,
      isDefault: variant.isDefault,
      options: publicVariantOptions(variant),
      pricing: line.pricing,
      inventory: line.inventory,
      available: line.available,
      unavailableCode: line.code,
    };
  });
  const defaultVariant = variantAxisCount === 0 && variantAxes.length === 0 && variants.length === 1 && variants[0].isDefault
    ? variants[0]
    : null;
  const resolvedPrices = variants.filter(variant => variant.pricing).map(variant => BigInt(variant.pricing.finalPriceToman));
  const minimumPrice = resolvedPrices.length ? resolvedPrices.reduce((minimum, price) => price < minimum ? price : minimum) : null;
  const maximumPrice = resolvedPrices.length ? resolvedPrices.reduce((maximum, price) => price > maximum ? price : maximum) : null;
  return {
    ...serializePublicProduct(product),
    brandVisible: product.brand?.showInBrandDirectory === true,
    informationalAttributes: serializeInformationalAttributes(product.attributeValues),
    variantAxes,
    colorGalleries: serializeProductColorGalleries(product).filter(gallery => variantAxes.find(axis => axis.inputType === 'COLOR')?.options.some(option => option.id === gallery.colorOptionId)),
    variants,
    requiresVariantSelection: variantAxisCount > 0 || variantAxes.length > 0,
    productVariantId: defaultVariant?.id || null,
    variant: defaultVariant || null,
    priceRange: minimumPrice === null ? null : {
      minimumFinalPriceToman: minimumPrice.toString(),
      maximumFinalPriceToman: maximumPrice.toString(),
      varies: minimumPrice !== maximumPrice,
    },
    inStock: defaultVariant ? defaultVariant.available : variants.some(variant => variant.available),
  };
}

export async function getPublicDiscovery({ search = '', category = '', limit = 60 } = {}) {
  const cleanSearch = typeof search === 'string' ? search.trim().slice(0, 160) : '';
  const cleanCategory = typeof category === 'string' ? category.trim().slice(0, 160) : '';
  const take = Number.isSafeInteger(Number(limit)) && Number(limit) >= 1 && Number(limit) <= 100 ? Number(limit) : 60;
  const brandClauses = [
    cleanCategory ? { OR: [
      { cat: { equals: cleanCategory, mode: 'insensitive' } },
      { categoryMappings: { some: { category: { OR: [
        { id: cleanCategory },
        { name: { equals: cleanCategory, mode: 'insensitive' } },
        { query: { equals: cleanCategory, mode: 'insensitive' } },
      ] } } } },
    ] } : null,
    cleanSearch ? { OR: [
      { name: { contains: cleanSearch, mode: 'insensitive' } },
      { faName: { contains: cleanSearch, mode: 'insensitive' } },
      { cat: { contains: cleanSearch, mode: 'insensitive' } },
    ] } : null,
  ].filter(Boolean);
  const brandWhereClause = {
    showInBrandDirectory: true,
    ...(brandClauses.length ? { AND: brandClauses } : {}),
  };
  const storeWhereClause = cleanSearch ? { OR: [
    { name: { contains: cleanSearch, mode: 'insensitive' } },
    { desc: { contains: cleanSearch, mode: 'insensitive' } },
  ] } : {};
  const categoryWhereClause = cleanSearch ? { OR: [
    { name: { contains: cleanSearch, mode: 'insensitive' } },
    { query: { contains: cleanSearch, mode: 'insensitive' } },
  ] } : {};

  const [brands, stores, categories] = await Promise.all([
    prisma.brand.findMany({
      where: brandWhereClause,
      select: {
        id: true, name: true, faName: true, cat: true, url: true, img: true, fallback: true, hasImage: true,
        categoryMappings: {
          select: { category: { select: { id: true, name: true, query: true } } },
          orderBy: { category: { name: 'asc' } },
        },
      },
      orderBy: { name: 'asc' },
      take,
    }),
    prisma.store.findMany({
      where: storeWhereClause,
      select: { id: true, name: true, desc: true, url: true, img: true, fallback: true, hasImage: true },
      orderBy: { name: 'asc' },
      take,
    }),
    prisma.category.findMany({
      where: categoryWhereClause,
      select: { id: true, name: true, icon: true, query: true, countText: true },
      orderBy: { name: 'asc' },
      take,
    }),
  ]);
  return {
    brands: brands.map(({ categoryMappings, ...brand }) => ({
      ...brand,
      categories: categoryMappings.map(mapping => mapping.category),
    })),
    stores,
    categories,
  };
}
