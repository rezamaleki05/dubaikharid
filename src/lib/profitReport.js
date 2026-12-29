import 'server-only';
import { profitContext } from './profitService.js';
import { assess, forecast } from './profitProtection.js';

export async function profitReport(prisma, id = null, activeOnly = false) {
  const single = id !== null;
  const now = new Date();
  const records = [];
  let context;
  for (const type of ['product', 'laptop']) {
    let cursor;
    do {
      const rows = await prisma[type].findMany({
        where: single
          ? { id }
          : type === 'laptop'
            ? { archivedAt: null, status: 'AVAILABLE' }
            : activeOnly ? { status: 'active' } : {},
        orderBy: { id: 'asc' },
        take: 100,
        ...(cursor ? { cursor: { id: cursor }, skip: 1 } : {}),
        select:
          type === 'product'
            ? {
                id: true,
                nameFa: true,
                status: true,
                supplyMode: true,
                categoryId: true,
                weight: true,
                priceToman: true,
                priceAed: true,
                hasDiscount: true,
                discountPercent: true,
                discountPolicy: true,
                variants: {
                  where: { isActive: true },
                  select: {
                    id: true,
                    sku: true,
                    priceTomanOverride: true,
                    priceAedOverride: true,
                    discountPolicy: true,
                    discountPercentOverride: true,
                    weightOverride: true,
                  },
                },
              }
            : {
                id: true,
                name: true,
                status: true,
                priceToman: true,
                purchasePriceAed: true,
                extraCostsAed: true,
                discountPolicy: true,
              },
      });
      if (!rows.length) break;
      context = await profitContext(prisma, rows);
      if (single) {
        const {variants,...product}=rows[0];
        return { ...context, product, variants };
      }
      for (const p of rows)
        for (const v of p.variants?.length ? p.variants : [null]) {
          const result = (activeOnly ? assess : forecast)(p, v, context, now);
          records.push({
            id: p.id,
            category: p.categoryId,
            variant: v?.id,
            sku: v?.sku,
            name: p.nameFa ?? p.name,
            currency: p.supplyMode === 'EXTERNAL_DUBAI' ? 'AED' : 'TOMAN',
            status: p.status,
            result,
          });
        }
      cursor = rows.length === 100 ? rows.at(-1).id : null;
    } while (cursor);
  }
  return single ? profitContext(prisma, []) : records;
}
