import 'server-only';
import { forecast, sellingChanged, assess } from './profitProtection.js';
export const reviewMessage = 'قیمت در حال به‌روزرسانی است.';
export async function profitContext(db, rows) {
  const keys = new Set([
    'aed_toman_rate',
    'commissionPercent',
    'shipping_cost_per_kg',
    'minWeightClass',
    'roundingMethod',
    'profit:global',
  ]);
  for (const row of rows) {
    keys.add('profit:product:' + row.id);
    if (row.categoryId) keys.add('profit:category:' + row.categoryId);
    for (const v of row.variants || []) keys.add('cost:' + v.id);
  }
  const records = [],
    list = [...keys];
  for (let i = 0; i < list.length; i += 10000)
    records.push(
      ...(await db.setting.findMany({
        where: { key: { in: list.slice(i, i + 10000) } },
        select: { key: true, value: true },
      })),
    );
  const raw = Object.fromEntries(records.map((r) => [r.key, r.value]));
  const parse = (prefix) =>
    Object.fromEntries(
      records
        .filter((x) => x.key.startsWith(prefix))
        .map((x) => [x.key.slice(prefix.length), JSON.parse(x.value)]),
    );
  return {
    settings: {
      aedRate: raw.aed_toman_rate,
      commissionPercent: raw.commissionPercent,
      shippingPerKgAed: raw.shipping_cost_per_kg,
      minWeightClass: raw.minWeightClass,
      roundingMethod: raw.roundingMethod,
    },
    rules: parse('profit:'),
    costs: parse('cost:'),
  };
}
export function unsafeMessage(result, id) {
  return (
    id +
    ' — ' +
    (result.state === 'LOSS'
      ? 'هشدار فروش با ضرر'
      : result.reason || 'حداقل سود رعایت نشده است')
  );
}
export async function guardLaptop(tx, previous, next, ErrorType) {
  if (
    previous &&
    !sellingChanged(previous, next) &&
    (previous.status === next.status ||
      !['AVAILABLE', 'SOLD'].includes(next.status))
  )
    return;
  const context=await profitContext(tx,[next]);
  const result = forecast(next, null, context);
  if (
    result.blocked &&
    !(result.state === 'UNKNOWN' && next.status === 'INACTIVE')
  )
    throw new ErrorType(
      unsafeMessage(result, next.internalSku || next.id || 'دستگاه'),
      409,
      'UNSAFE_PRICE',
    );
  return {previous:previous?forecast(previous,null,context).state:null,next:result.state};
}
export async function guardProduct(tx, before, id, ErrorType) {
  const row = await tx.product.findUnique({
    where: { id },
    include: { variants: { where: { isActive: true } } },
  });
  const all =
    sellingChanged(before, row) ||
    (row.status === 'active' && before?.status !== 'active');
  const old = new Map(before?.variants?.map((v) => [v.id, v]));
  const changed = row.variants.filter(
    (v) => all || !old.get(v.id)?.isActive || sellingChanged(old.get(v.id), v),
  );
  if (all && row.status === 'active' && !row.variants.length)
    throw new ErrorType('فعال‌سازی به تنوع دارای بهای خرید تأییدشده نیاز دارد', 409, 'UNSAFE_PRICE');
  if (!changed.length && !(all && !row.variants.length)) return;
  const context = await profitContext(tx, [row]);
  const issues = [],states=[];
  for (const variant of changed.length ? changed : [null]) {
    const r = forecast(row, variant, context);
    const prior=old.get(variant?.id);
    states.push({id:variant?.id??id,previous:prior?forecast(before,prior,context).state:null,next:r.state,previousPrice:prior?String(prior.priceTomanOverride??prior.priceAedOverride??before.priceAed??before.priceToman??''):null,nextPrice:String(variant?.priceTomanOverride??variant?.priceAedOverride??row.priceAed??row.priceToman??''),discount:variant?.discountPolicy??row.discountPolicy??null});
    if (r.blocked && !(row.status === 'hidden' && r.state === 'UNKNOWN'))
      issues.push(unsafeMessage(r, variant?.sku || variant?.id || row.id));
  }
  if (issues.length)
    throw new ErrorType(issues.join('، '), 409, 'UNSAFE_PRICE');
  return states;
}
export async function guardOrder(tx, items, total, ErrorType) {
  const rows = await tx.product.findMany({
    where: { id: { in: items.map((x) => x.productId) } },
    include: { variants: { where: { isActive: true } } },
  });
  const ctx = await profitContext(tx, rows);
  const byId = new Map(rows.map((p) => [p.id, p]));
  const sum = items.reduce(
    (a, x) => a + BigInt(x.finalUnitPriceTomanSnapshot) * BigInt(x.quantity),
    0n,
  );
  for (const x of items) {
    const p = byId.get(x.productId),
      v = p?.variants.find((v) => v.id === x.productVariantId);
    // Conservative per-unit allocation of combined shipping savings. Never credit fractional residuals.
    const price = sum
      ? (BigInt(x.finalUnitPriceTomanSnapshot) * BigInt(total)) / sum
      : 0n;
    if (
      !v ||
      assess(p, v, ctx, new Date(), price).blocked ||
      assess(p, v, ctx).blocked
    )
      throw new ErrorType(reviewMessage, 409, 'PRICE_REVIEW');
  }
}
export async function initialCost(
  tx,
  adminId,
  variant,
  product,
  input,
  ErrorType,
) {
  if (input == null) return;
  const admin = await tx.adminUser.findUnique({
    where: { id: adminId },
    select: { role: true, status: true },
  });
  if (
    admin?.status !== 'ACTIVE' ||
    !['ADMIN', 'SUPER_ADMIN'].includes(admin.role)
  )
    throw new ErrorType('دسترسی مالی لازم است', 403, 'FORBIDDEN');
  const external = product.supplyMode === 'EXTERNAL_DUBAI';
  const { purchase, shipping, extras, feePercent, until, currency } = input;
  if (
    !input.verified ||
    input.verified !== true ||
    currency !== (external ? 'AED' : 'TOMAN') ||
    (external && !(Date.parse(until) > Date.now())) ||
    [purchase, shipping, extras, feePercent].some(
      (x) =>
        typeof x !== 'string' || x.length > 20 || !/^\d+(\.\d{1,2})?$/.test(x),
    )
  )
    throw new ErrorType('هزینه معتبر نیست', 400, 'INVALID_COST');
  const value = {
    purchase,
    shipping,
    extras,
    feePercent,
    currency,
    until: external ? new Date(until).toISOString() : null,
    weight: String(variant.weightOverride ?? product.weight),
  };
  await tx.setting.create({
    data: { key: 'cost:' + variant.id, value: JSON.stringify(value) },
  });
  await tx.adminActivityLog.create({
    data: {
      adminId,
      action: 'COST_VERIFIED',
      entityType: 'ProductVariant',
      entityId: variant.id,
      metadata: { currency },
    },
  });
}
