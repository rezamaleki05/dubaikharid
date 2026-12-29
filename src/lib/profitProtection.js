import {
  decimalFraction,
  normalizePricingDigits,
  resolveLaptopPrice,
} from './discountPricing.js';
import { resolveProductVariantPriceFromData } from './productSupplyPricingDomain.js';

const ceil = (n, d) => (n + d - 1n) / d;
const max = (a, b) => (a > b ? a : b);
const units = (value, scale = 1n) => {
  const { n, d } = decimalFraction(value);
  if ((n * scale) % d) throw Error('دقت مبلغ نامعتبر است');
  return (n * scale) / d;
};
export const unknown = (reason) => ({
  state: 'UNKNOWN',
  blocked: true,
  reason,
});
export function validateTarget(input = {}) {
  const margin = units(input.margin || '0', 100n);
  const fixed = units(input.fixed || '0');
  if (
    margin >= 10000n ||
    fixed > 9007199254740991n ||
    !['WARN', 'BLOCK'].includes(input.mode ?? 'WARN')
  )
    throw Error('حداقل سود نامعتبر است');
  return {
    margin: String(Number(margin) / 100),
    fixed: String(fixed),
    mode: input.mode ?? 'WARN',
  };
}
export function targetFor(rules, product) {
  return (
    rules['product:' + product.id] ??
    rules['category:' + product.categoryId] ??
    rules.global ??
    {}
  );
}
export function contribution({
  purchase,
  shipping,
  extras,
  feePercent,
  original,
  sale,
  target = {},
}) {
  try {
    const p = units(purchase),
      h = units(shipping),
      e = units(extras),
      f = units(feePercent, 100n);
    const s = units(sale),
      o = units(original),
      rule = validateTarget(target);
    const margin = units(rule.margin, 100n),
      fixed = units(rule.fixed);
    if (!p || !s || !o || f >= 10000n)
      return unknown('قیمت خرید، فروش یا کارمزد نامعتبر است');
    const base = p + h + e,
      fee = (x) => ceil(x * f, 10000n);
    const cost = base + fee(s),
      profit = s - cost,
      required = max(fixed, ceil(s * margin, 10000n));
    const floor = ceil(base * 10000n, 10000n - f);
    // Round each fee up. Advance to the first integer satisfying both constraints.
    let suggested =
      f + margin >= 10000n
        ? null
        : max(
            ceil((base + fixed) * 10000n, 10000n - f),
            ceil(base * 10000n, 10000n - f - margin),
          );
    if (suggested !== null)
      while (
        suggested - base - fee(suggested) <
        ceil(suggested * margin, 10000n)
      )
        suggested++;
    const limit = rule.mode === 'BLOCK' ? suggested : floor;
    const safe = limit !== null && limit <= o ? o - limit : null;
    const state =
      profit < 0n
        ? 'LOSS'
        : profit === 0n
          ? 'EVEN'
          : profit < required
            ? 'LOW'
            : 'HEALTHY';
    return {
      state,
      blocked: profit < 0n || (rule.mode === 'BLOCK' && profit < required),
      ...Object.fromEntries(
        Object.entries({
          purchase: p,
          shipping: h,
          extras: e,
          fee: fee(s),
          cost,
          profit,
          original: o,
          sale: s,
          required,
          floor,
          suggested,
          safe,
          margin: (profit * 10000n) / s,
          markup: (profit * 10000n) / cost,
          maxPercent: safe === null ? null : (safe * 10000n) / o,
        }).map(([k, v]) => [k, v === null ? null : String(v)]),
      ),
    };
  } catch {
    return unknown('قیمت خرید، حمل، کارمزد و هزینه‌های جانبی را بررسی کنید');
  }
}
function convert(aed, rate) {
  const r = decimalFraction(rate);
  if (!r.n) throw Error();
  return ceil(units(aed, 100n) * r.n, 100n * r.d);
}
export function assess(
  row,
  variant,
  context,
  now = new Date(),
  revenue = null,
) {
  const { rules = {}, settings = {}, costs = {} } = context;
  const target = targetFor(rules, row);
  try {
    if (!row.supplyMode) {
      if (row.extraCostsAed == null || String(row.extraCostsAed).trim() === '')
        return unknown('هزینه جانبی درهم را ثبت کنید');
      const quote = resolveLaptopPrice(row, now);
      const purchase = convert(row.purchasePriceAed, settings.aedRate);
      const rate = decimalFraction(settings.aedRate);
      const total = ceil(
        (units(row.purchasePriceAed, 100n) + units(row.extraCostsAed, 100n)) *
          rate.n,
        rate.d * 100n,
      );
      // Existing device ledger records all ancillary expenses together in AED.
      return contribution({
        purchase,
        extras: total - purchase,
        shipping: 0,
        feePercent: 0,
        original: row.priceToman,
        sale: revenue ?? quote.finalPriceToman,
        target,
      });
    }
    const cost = costs[variant?.id ?? row.id];
    if (!cost)
      return unknown('بهای خرید و هزینه‌های مستقیم این تنوع تأیید نشده است');
    const external = row.supplyMode === 'EXTERNAL_DUBAI';
    if (cost.currency !== (external ? 'AED' : 'TOMAN'))
      return unknown('واحد هزینه تغییر کرده است');
    if (
      external &&
      (!(Date.parse(cost.until) > +now) ||
        String(cost.weight) !== String(variant?.weightOverride ?? row.weight))
    )
      return unknown('اعتبار قیمت تأمین‌کننده یا وزن را بررسی کنید');
    const q = resolveProductVariantPriceFromData({
      product: row,
      variant,
      settings,
      now,
    });
    if (q.requiresPriceReview)
      return unknown('قیمت تأمین‌کننده نیاز به بازبینی دارد');
    return contribution({
      ...cost,
      purchase: external
        ? convert(cost.purchase, settings.aedRate)
        : cost.purchase,
      original: q.originalFinalPriceToman,
      sale: revenue ?? q.finalPriceToman,
      target,
    });
  } catch {
    return unknown('اطلاعات خرید، نرخ ارز یا قیمت فروش ناقص است');
  }
}
export function forecast(row, variant, context, now = new Date()) {
  const current = assess(row, variant, context, now);
  if (current.blocked) return current;
  const start = Date.parse(
    variant?.discountPolicy?.startsAt ?? row.discountPolicy?.startsAt,
  );
  if (start > +now) {
    const planned = assess(row, variant, context, new Date(start));
    if (planned.blocked || planned.state !== 'HEALTHY')
      return { ...planned, scheduled: true };
  }
  return current;
}
export function sellingChanged(before, after) {
  if (!before) return true;
  return (
    [
      'priceToman',
      'priceAed',
      'priceTomanOverride',
      'priceAedOverride',
      'hasDiscount',
      'discountPercent',
      'discountPercentOverride',
      'supplyMode',
      'categoryId',
      'weight',
      'weightOverride',
    ].some((k) => String(before[k] ?? '') !== String(after[k] ?? '')) ||
    ['mode', 'exactPrice', 'percent', 'startsAt', 'endsAt'].some(
      (k) =>
        normalizePricingDigits(before.discountPolicy?.[k] ?? '') !==
        normalizePricingDigits(after.discountPolicy?.[k] ?? ''),
    )
  );
}
