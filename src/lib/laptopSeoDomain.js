import { resolveLaptopPrice } from './discountPricing.js';
import { laptopDisplayName, laptopIdentityName } from './laptopIdentity.js';
import { meaningfulSearchTerms, normalizeSearchText, searchTokens } from './searchNormalization.js';

const LAPTOP_CATALOG_TERMS = new Set(['لپ', 'تاپ', 'لپتاپ', 'استوک']);

function normalizedIdentityPart(value) {
  return normalizeSearchText(value).toLocaleLowerCase('en-US');
}

function stableHash(value) {
  let hash = 2166136261;
  for (const character of value) {
    hash ^= character.codePointAt(0);
    hash = Math.imul(hash, 16777619);
  }
  return (hash >>> 0).toString(36).slice(0, 6);
}

function slugPart(value) {
  return normalizeSearchText(value)
    .toLocaleLowerCase('en-US')
    .replace(/[\u064B-\u065F\u0670]/g, '')
    .replace(/[^\p{L}\p{N}]+/gu, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 120);
}

export function laptopModelIdentity(brand, model, series) {
  const normalizedBrand = normalizedIdentityPart(brand);
  const normalizedModel = normalizedIdentityPart(model);
  return normalizedBrand && normalizedModel ? [normalizedBrand, ...(normalizedIdentityPart(series) ? [normalizedIdentityPart(series)] : []), normalizedModel].join('|') : '';
}

export function laptopModelBaseSlug(brand, model, series) {
  const identity = laptopModelIdentity(brand, model, series);
  const slug = slugPart(laptopIdentityName({ brand, series, model }));
  return slug || (identity ? `laptop-${stableHash(identity)}` : 'laptop-model');
}

export function isPublicLaptopUnit(laptop) {
  return Boolean(laptop && !laptop.archivedAt && ['AVAILABLE', 'RESERVED', 'SOLD', 'INACTIVE'].includes(laptop.status)
    && laptopModelIdentity(laptop.brand, laptop.model, laptop.series));
}

export function isSellableLaptopUnit(laptop, now = new Date()) {
  let validPrice=false;try{validPrice=BigInt(resolveLaptopPrice(laptop, now).finalPriceToman)>0n}catch{}
  return !laptop?.priceReview && validPrice && laptop?.status === 'AVAILABLE'
    && !laptop.archivedAt
    && !laptop.reservedOrderId
    && Number(laptop.priceToman) > 0
    && Boolean(laptopModelIdentity(laptop.brand, laptop.model, laptop.series));
}

export function publicImageList(laptop) {
  const images = Array.isArray(laptop.images)
    ? laptop.images.filter(image => typeof image === 'string' && image.trim())
    : [];
  if (typeof laptop.image === 'string' && laptop.image.trim() && !images.includes(laptop.image)) {
    images.unshift(laptop.image);
  }
  return [...new Set(images)];
}

function serializeUnit(laptop, now) {
  const images = publicImageList(laptop);
  let pricing = null; try { pricing = resolveLaptopPrice(laptop, now); } catch {}
  return {
    id: laptop.id,
    brand: String(laptop.brand || '').trim(),
    model: String(laptop.model || '').trim(),
    series: String(laptop.series || '').trim(),
    name: laptopDisplayName(laptop),
    nameEn: laptopDisplayName(laptop, 'en'),
    displayNameFa: laptop.displayNameFa || null,
    displayNameEn: laptop.displayNameEn || null,
    previousModelSlugs: Array.isArray(laptop.previousModelSlugs) ? laptop.previousModelSlugs : [],
    cpu: laptop.cpu || null,
    ram: laptop.ram || null,
    storage: laptop.storage || null,
    secondaryStorage: laptop.secondaryStorage || null,
    gpu: laptop.gpu || null,
    screen: laptop.screen || null,
    isTouchscreen: laptop.isTouchscreen ?? null,
    displayResolution: laptop.displayResolution || null,
    manufactureYear: laptop.manufactureYear ?? null,
    batteryHealth: laptop.batteryHealth ?? null,
    color: laptop.color || null,
    weightKg: laptop.weightKg == null ? null : String(laptop.weightKg),
    hardwareTests: laptop.hardwareTests && typeof laptop.hardwareTests === 'object' ? laptop.hardwareTests : null,
    accessories: laptop.accessories && typeof laptop.accessories === 'object' ? laptop.accessories : null,
    condition: laptop.condition || null,
    description: laptop.description || null,
    priceToman: pricing?.finalPriceToman || String(laptop.priceToman),
    originalPriceToman: pricing?.originalFinalPriceToman || String(laptop.priceToman),
    pricing,
    image: images[0] || '/images/product-placeholder.svg',
    images,
    updatedAt: laptop.updatedAt,
    product_type: 'laptop_stock',
    category: 'electronics',
    store: 'انبار ایران',
    status: laptop.status,
    priceReview: laptop.status==='AVAILABLE' && Boolean(laptop.priceReview),
    inStock: isSellableLaptopUnit(laptop, now),
    available: isSellableLaptopUnit(laptop, now),
  };
}

export function buildLaptopModelGroups(laptops, now = new Date()) {
  const grouped = new Map();
  for (const laptop of laptops || []) {
    if (!isPublicLaptopUnit(laptop)) continue;
    const identity = laptopModelIdentity(laptop.brand, laptop.model, laptop.series);
    const units = grouped.get(identity) || [];
    units.push(serializeUnit(laptop, now));
    grouped.set(identity, units);
  }

  const groups = [...grouped.entries()].map(([identity, units]) => {
    units.sort((left, right) => {const l=/^\d+$/.test(left.priceToman)?BigInt(left.priceToman):0n,r=/^\d+$/.test(right.priceToman)?BigInt(right.priceToman):0n;return (l<r?-1:l>r?1:0)||left.id.localeCompare(right.id)});
    const representative = units.find(unit => unit.image !== '/images/product-placeholder.svg') || units[0];
    const availableUnits = units.filter(unit => unit.available);
    const prices = availableUnits.map(unit => BigInt(unit.priceToman));
    const lowPrice = prices.length ? prices.reduce((minimum, price) => price < minimum ? price : minimum) : null;
    const highPrice = prices.length ? prices.reduce((maximum, price) => price > maximum ? price : maximum) : null;
    return {
      identity,
      baseSlug: laptopModelBaseSlug(representative.brand, representative.model, representative.series),
      brand: representative.brand,
      model: representative.model,
      series: representative.series,
      name: laptopDisplayName(units.find(unit => unit.displayNameFa) || units.find(unit => unit.displayNameEn) || representative),
      nameEn: laptopDisplayName(units.find(unit => unit.displayNameEn) || representative, 'en'),
      previousModelSlugs: [...new Set(units.flatMap(unit => unit.previousModelSlugs))],
      image: representative.image,
      images: representative.images,
      description: representative.description,
      lowPriceToman: lowPrice?.toString() ?? null,
      highPriceToman: highPrice?.toString() ?? null,
      priceVaries: lowPrice !== highPrice,
      startingPricing: availableUnits[0]?.pricing ? {...availableUnits[0].pricing, nextPriceChangeAt: availableUnits.map(u=>u.pricing?.nextPriceChangeAt).filter(Boolean).sort()[0]||null} : null,
      availableCount: availableUnits.length,
      available: availableUnits.length > 0,
      updatedAt: units.reduce((latest, unit) => unit.updatedAt > latest ? unit.updatedAt : latest, units[0].updatedAt),
      units,
    };
  });

  const slugCounts = new Map();
  for (const group of groups) slugCounts.set(group.baseSlug, (slugCounts.get(group.baseSlug) || 0) + 1);
  return groups
    .map(group => ({
      ...group,
      slug: slugCounts.get(group.baseSlug) > 1
        ? `${group.baseSlug}-${stableHash(group.identity)}`
        : group.baseSlug,
    }))
    .sort((left, right) => left.brand.localeCompare(right.brand, 'en') || left.model.localeCompare(right.model, 'en'));
}

export function searchLaptopModelGroups(groups, query, limit = 24) {
  const rawTokens = searchTokens(query);
  if (!rawTokens.length) return [];
  const hasLaptopIntent = rawTokens.includes('لپتاپ')
    || (rawTokens.includes('لپ') && rawTokens.includes('تاپ'));
  const tokens = meaningfulSearchTerms(query).filter(token => !LAPTOP_CATALOG_TERMS.has(token));
  if (!tokens.length) return hasLaptopIntent ? (groups || []).slice(0, limit) : [];
  return (groups || []).filter(group => {
    const haystack = normalizeSearchText([
      group.brand,
      group.model,
      group.series,
      group.nameEn,
      group.name,
      [group.brand, group.series].map(value => ({ dell: 'دل', precision: 'پرسیژن', lenovo: 'لنوو', thinkpad: 'تینک پد', hp: 'اچ پی' }[String(value || '').toLowerCase()] || value)).join(' '),
      ...group.units.flatMap(unit => [unit.cpu, unit.ram, unit.storage, unit.secondaryStorage, unit.gpu, unit.screen]),
    ].filter(Boolean).join(' ')).toLocaleLowerCase('fa-IR');
    return tokens.every(token => haystack.includes(token));
  }).slice(0, limit);
}

export function laptopConditionLabel(value) {
  return {
    excellent: 'عالی',
    very_good: 'خیلی خوب',
    good: 'خوب',
    fair: 'متوسط',
  }[value] || value || null;
}

// Canonical groups win. Redirect only when a historic slug has exactly one current target.
export function resolveLaptopModelSlug(groups, slug) {
  const direct = groups.find(group => group.slug === slug);
  if (direct) return direct;
  const targets = groups.filter(group => group.previousModelSlugs?.includes(slug));
  return targets.length === 1 ? targets[0] : null;
}

export function laptopModelOffer(group, url) {
  const base = { url, itemCondition: 'https://schema.org/UsedCondition' };
  if (group.availableCount > 0 && group.lowPriceToman && group.highPriceToman) {
    return { ...base, '@type': 'AggregateOffer', priceCurrency: 'IRR',
      lowPrice: (BigInt(group.lowPriceToman) * 10n).toString(),
      highPrice: (BigInt(group.highPriceToman) * 10n).toString(),
      offerCount: group.availableCount, availability: 'https://schema.org/InStock' };
  }
  // Historical device prices are not current offers. Never invent a zero price.
  return { ...base, '@type': 'Offer', availability: 'https://schema.org/OutOfStock' };
}
