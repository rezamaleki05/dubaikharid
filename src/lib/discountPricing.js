// Shared pure arithmetic/validation. Only server-loaded records may authorize checkout.
export class DiscountPricingError extends Error {
  constructor(message, code = 'INVALID_DISCOUNT', status = 400) { super(message); this.name = 'DiscountPricingError'; this.code = code; this.status = status; }
}
const fail = (message, code) => { throw new DiscountPricingError(message, code); };
export function normalizePricingDigits(value) {
  return String(value).replace(/[۰-۹]/g, c => String(c.charCodeAt(0) - 1776)).replace(/[٠-٩]/g, c => String(c.charCodeAt(0) - 1632)).replace(/٫/g, '.').trim();
}
export function decimalFraction(value) {
  const s = normalizePricingDigits(value);
  if (!/^\d+(?:\.\d{1,12})?$/.test(s) || s.length > 40) fail('مبلغ یا درصد معتبر نیست.');
  const [a, b = ''] = s.split('.'); return { n: BigInt(a + b), d: 10n ** BigInt(b.length) };
}
export function roundFraction(n, d) { return (n * 2n + d) / (2n * d); }
export function fractionString(n, d, scale = 2) {
  const units = roundFraction(n * 10n ** BigInt(scale), d); const s = units.toString().padStart(scale + 1, '0');
  return scale ? s.slice(0, -scale) + '.' + s.slice(-scale) : s;
}
export function normalizeMoney(value, currency) {
  if(!['AED','TOMAN'].includes(currency)) fail('واحد پول پشتیبانی نمی‌شود.', 'INVALID_CURRENCY');
  const raw = normalizePricingDigits(value); const scale = currency === 'AED' ? 2 : 0;
  if (!/^\d+(?:\.\d+)?$/.test(raw) || (raw.split('.')[1]?.length || 0) > scale) fail('دقت مبلغ با واحد پول سازگار نیست.');
  const f = decimalFraction(raw); if (f.n <= 0n) fail('قیمت باید بیشتر از صفر باشد.');
  const integer = raw.split('.')[0].replace(/^0+(?=\d)/, '');
  if (integer.length > (currency === 'AED' ? 10 : 18)) fail('مبلغ از محدوده مجاز بیشتر است.');
  return fractionString(f.n, f.d, scale);
}
function date(value) {
  if (value == null || value === '') return null;
  if (typeof value !== 'string' || !/^\d{4}-\d\d-\d\dT\d\d:\d\d(?::\d\d(?:\.\d{1,3})?)?(?:Z|[+-]\d\d:\d\d)$/.test(value) || !Number.isFinite(Date.parse(value))) fail('زمان تخفیف باید تاریخ معتبر همراه منطقه زمانی باشد.');
  const [y,m,d]=value.slice(0,10).split('-').map(Number); const check=new Date(Date.UTC(y,m-1,d));
  if(check.getUTCFullYear()!==y||check.getUTCMonth()!==m-1||check.getUTCDate()!==d)fail('تاریخ تخفیف معتبر نیست.');
  return new Date(value).toISOString();
}
export function validateDiscountPolicy(input, { variant = false, currency = null, originalPrice = null } = {}) {
  if (input === null) return null; // explicit legacy opt-out
  if (!input || typeof input !== 'object' || Array.isArray(input) || Object.keys(input).some(k => !['version','mode','exactPrice','percent','startsAt','endsAt'].includes(k))) fail('ساختار تخفیف معتبر نیست.');
  if (input.version !== 1 || !['NORMAL','EXACT','PERCENT', ...(variant ? ['INHERIT'] : [])].includes(input.mode)) fail('نوع تخفیف معتبر نیست.');
  const p = { version: 1, mode: input.mode };
  if (p.mode === 'NORMAL' || p.mode === 'INHERIT') {
    if (['exactPrice','percent','startsAt','endsAt'].some(k => input[k] != null && input[k] !== '')) fail('در این حالت مبلغ، درصد یا زمان تخفیف نباید ارسال شود.');
    return p;
  }
  p.startsAt = date(input.startsAt); p.endsAt = date(input.endsAt);
  if (p.startsAt && p.endsAt && p.startsAt >= p.endsAt) fail('پایان تخفیف باید بعد از شروع باشد.');
  if (p.mode === 'EXACT') {
    if (input.percent != null && input.percent !== '') fail('قیمت دقیق و درصد هم‌زمان مجاز نیست.');
    p.exactPrice = currency ? normalizeMoney(input.exactPrice, currency) : normalizePricingDigits(input.exactPrice);
    const f = decimalFraction(p.exactPrice); if (f.n <= 0n) fail('قیمت تخفیف باید مثبت باشد.');
    if (originalPrice != null) { const b = decimalFraction(originalPrice); if (f.n * b.d >= b.n * f.d) fail('قیمت تخفیف باید کمتر از قیمت اصلی باشد.'); }
  } else {
    if (input.exactPrice != null && input.exactPrice !== '') fail('قیمت دقیق و درصد هم‌زمان مجاز نیست.');
    const f = decimalFraction(input.percent); if (f.n <= 0n || f.n >= 100n * f.d || f.d > 100n) fail('درصد تخفیف باید بیشتر از صفر و کمتر از صد، با حداکثر دو رقم اعشار باشد.');
    p.percent = fractionString(f.n, f.d, 2);
  }
  return p;
}
export function discountStatus(policy, now = new Date()) {
  if (!policy || ['NORMAL','INHERIT'].includes(policy.mode)) return 'NORMAL';
  const time = new Date(now).getTime(); if (!Number.isFinite(time)) fail('زمان سرور معتبر نیست.');
  if (policy.startsAt && time < Date.parse(policy.startsAt)) return 'SCHEDULED';
  if (policy.endsAt && time >= Date.parse(policy.endsAt)) return 'EXPIRED';
  return 'ACTIVE';
}
export function resolveDiscount({ originalPrice, currency, policy = null, legacyPercent = 0, now = new Date() }) {
  const original = normalizeMoney(originalPrice, currency); const b = decimalFraction(original);
  const p = policy == null ? null : validateDiscountPolicy(policy, { currency, originalPrice: original });
  const status = p ? discountStatus(p, now) : 'LEGACY';
  let n = b.n, d = b.d;
  if (p?.mode === 'EXACT' && status === 'ACTIVE') ({ n, d } = decimalFraction(p.exactPrice));
  else if ((p?.mode === 'PERCENT' && status === 'ACTIVE') || !p) {
    const percent = decimalFraction(p?.percent ?? legacyPercent); if (percent.n > 100n * percent.d) fail('درصد تخفیف معتبر نیست.');
    n = b.n * (100n * percent.d - percent.n); d = b.d * 100n * percent.d;
  }
  // Legacy AED retained fractional fils before conversion. New policies honor currency precision.
  const scale = currency === 'AED' ? (!p ? 8 : 2) : 0;
  const effective = fractionString(n, d, scale); const e = decimalFraction(effective);
  if (e.n <= 0n) fail('قیمت نهایی صفر یا منفی مجاز نیست.', 'ZERO_EFFECTIVE_PRICE');
  const savingsN = b.n * e.d - e.n * b.d; const savingsD = b.d * e.d;
  const discountPercent = Number(fractionString(savingsN * 100n, b.n * e.d, 2));
  return { originalPrice: original, effectivePrice: effective, discountPercent, savings: fractionString(savingsN, savingsD, currency === 'AED' ? 2 : 0), hasDiscount: savingsN > 0n, discountMode: p?.mode || 'LEGACY', discountStatus: status, discountEndsAt: status === 'ACTIVE' ? p?.endsAt || null : null, nextPriceChangeAt: status === 'SCHEDULED' ? p?.startsAt : status === 'ACTIVE' ? p?.endsAt || null : null, requiresPriceReview: currency === 'AED' && status === 'EXPIRED' };
}
export function effectiveVariantPolicy(product, variant, currency, basePrice) {
  const own = variant?.discountPolicy;
  if (own && own.mode !== 'INHERIT') return own;
  // Explicit legacy percentage override always wins for unconverted variants.
  if (!own && variant?.discountPercentOverride != null) return null;
  const inherited = product.discountPolicy;
  if (inherited?.mode === 'EXACT' && variant && (currency === 'AED' ? variant.priceAedOverride : variant.priceTomanOverride) != null) {
    const parentBase = currency === 'AED' ? product.priceAed : product.priceToman;
    if (normalizeMoney(parentBase, currency) !== normalizeMoney(basePrice, currency)) fail('تنوع با قیمت اصلی متفاوت باید حالت تخفیف اختصاصی یا بدون تخفیف داشته باشد.', 'INCOMPATIBLE_EXACT_INHERITANCE');
  }
  return inherited || null;
}
export function resolveLaptopPrice(laptop, now = new Date()) {
  const result = resolveDiscount({ originalPrice: laptop.priceToman, currency: 'TOMAN', policy: laptop.discountPolicy, now });
  return { ...result, currencySource:'TOMAN', discountPolicy:laptop.discountPolicy??null, originalFinalPriceToman: result.originalPrice, finalPriceToman: result.effectivePrice, savingsToman: result.savings };
}
// Public projection deliberately excludes commission, shipping internals, exchange rate and supplier costs.
export function publicPricing(pricing) {
  return Object.fromEntries(['currencySource','customerDiscountPercent','basePrice','discountedBasePrice','finalPriceToman','originalFinalPriceToman','discountPercent','retailerDiscountPercent','savingsToman','hasDiscount','discountMode','discountStatus','discountEndsAt','requiresPriceReview','nextPriceChangeAt','variantId'].filter(k => pricing[k] !== undefined).map(k => [k, k === 'discountPercent' ? (pricing.customerDiscountPercent ?? pricing[k]) : pricing[k]]));
}
export function pricingSnapshot(pricing) {
  return JSON.parse(JSON.stringify({ version: 1, ...pricing }));
}
export function assertProductDiscountPolicies(product, variants = []) {
  const currency = product.supplyMode === 'IRAN_STOCK' ? 'TOMAN' : 'AED';
  const base = currency === 'AED' ? product.priceAed : product.priceToman;
  if (product.discountPolicy) validateDiscountPolicy(product.discountPolicy, { currency, originalPrice: base });
  for (const v of variants) {
    const original = (currency === 'AED' ? v.priceAedOverride : v.priceTomanOverride) ?? base;
    if (!original) continue; // Existing independent missing-price validation remains authoritative.
    const p = effectiveVariantPolicy(product, v, currency, original);
    if (p) validateDiscountPolicy(p, { currency, originalPrice: original });
  }
}
export function sumDecimalLines(lines) {
  const denominator=10n**12n;
  const numerator=lines.reduce((sum,{value,quantity=1})=>{const f=decimalFraction(value);if(!Number.isSafeInteger(quantity)||quantity<1)fail('تعداد معتبر نیست.');return sum+f.n*(denominator/f.d)*BigInt(quantity)},0n);
  return fractionString(numerator,denominator,12).replace(/\.?0+$/,'')||'0';
}
export function isCheckoutTotal(value) {
  if (typeof value === 'number') return Number.isSafeInteger(value) && value > 0;
  return typeof value === 'string' && /^[1-9][0-9]{0,17}$/.test(value);
}

export function assertExpectedPrice(expected, actual) {
  if (isCheckoutTotal(expected) && String(expected) === String(actual)) return;
  const error = new DiscountPricingError(
    'مبلغ سفارش تأیید نشد. صفحه را تازه کنید یا مبلغ به‌روز را بررسی و دوباره تأیید کنید.',
    'PRICE_CHANGED',
    409,
  );
  error.details = { totalToman: String(actual) };
  throw error;
}
