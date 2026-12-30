// The shared row lock must live through the caller's entire transaction.
// Only authenticated server code can set the transaction-local generation.
export async function requireAdmission(tx, pricing = false) {
  const [gate] = await tx.$queryRaw`SELECT paused FROM dk_cutover.control WHERE singleton FOR SHARE`;
  if (gate?.paused !== false) {
    throw Object.assign(new Error(pricing
      ? 'تغییر قیمت موقتاً متوقف است. پس از بازگشایی دوباره تلاش کنید.'
      : 'ثبت سفارش جدید موقتاً متوقف است. پرداخت سفارش‌های قبلی فعال است. چند دقیقه دیگر صفحه را تازه کنید و مبلغ را دوباره بررسی کنید.'), {
      code: pricing ? 'PRICING_MAINTENANCE' : 'CHECKOUT_MAINTENANCE', status: 503,
    });
  }
  if (!pricing) await tx.$queryRaw`SELECT set_config('dk_cutover.order_v2','on',true)`;
}

export function maintenanceResponse(error) {
  if (!['CHECKOUT_MAINTENANCE', 'PRICING_MAINTENANCE'].includes(error?.code)) return null;
  return Response.json({ error: error.message, code: error.code }, {
    status: 503, headers: { 'Retry-After': '120', 'Cache-Control': 'no-store' },
  });
}
