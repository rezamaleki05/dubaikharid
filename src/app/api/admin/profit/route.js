import { profitReport } from '@/lib/profitReport';
import { authorizeAdminApiRequest } from '@/lib/adminApiAuth';
import { ADMIN_PERMISSIONS as P } from '@/lib/adminPermissions';
import { prisma } from '@/lib/prisma';
import { validateTarget, contribution } from '@/lib/profitProtection';
import { normalizeMoney } from '@/lib/discountPricing';
import { revalidatePublicCatalog } from '@/lib/publicCatalogRevalidation';

const json = (body, status = 200) =>
  Response.json(body, {
    status,
    headers: { 'Cache-Control': 'private, no-store' },
  });
export async function GET(request) {
  const { response } = await authorizeAdminApiRequest(
    request,
    P.FINANCIAL_REPORTS_VIEW,
  );
  if (response) return response;
  const url = new URL(request.url);
  const id = url.searchParams.get('id');
  const single = id !== null;
  const records = await profitReport(prisma, id);
  if (single) return json(records);
  const rules = await prisma.setting.findMany({
    where: { key: { startsWith: 'profit:' } },
    select: { key: true, value: true },
  });
  return json({
    records,
    rules: Object.fromEntries(
      rules.map((r) => [r.key.slice(7), JSON.parse(r.value)]),
    ),
  });
}
export async function POST(request) {
  const { admin, response } = await authorizeAdminApiRequest(
    request,
    P.SETTINGS_EDIT,
  );
  if (response) return response;
  if (!admin.permissions?.includes(P.FINANCIAL_REPORTS_VIEW))
    return json({}, 403);
  const body = await request.json().catch(() => null);
  if (
    !body ||
    typeof body.scope !== 'string' ||
    !/^(global|(?:category|product|cost):[a-zA-Z0-9_-]{1,160})$/.test(
      body.scope,
    )
  )
    return json({}, 400);
  const [type, id] = body.scope.split(':');
  const key = type === 'cost' ? body.scope : 'profit:' + body.scope;
  try {
    await prisma.$transaction(
      async (tx) => {
        let value;
        if (type === 'cost') {
          const v = await tx.productVariant.findUniqueOrThrow({
            where: { id },
            include: { product: true },
          });
          const external = v.product.supplyMode === 'EXTERNAL_DUBAI';
          const currency = external ? 'AED' : 'TOMAN';
          const { shipping, extras, feePercent, until } = body;
          if (
            body.currency !== currency ||
            body.verified !== true ||
            (external &&
              (!/Z$/.test(until) || !(Date.parse(until) > Date.now())))
          )
            throw Error();
          value = {
            purchase: normalizeMoney(body.purchase, currency),
            currency,
            shipping,
            extras,
            feePercent,
            weight: String(v.weightOverride ?? v.product.weight),
            until: external ? new Date(until).toISOString() : null,
          };
          if (
            [shipping, extras, feePercent].some(
              (x) => typeof x !== 'string' || x.length > 20,
            ) ||
            contribution({ ...value, purchase: 1, sale: 1, original: 1 })
              .state === 'UNKNOWN'
          )
            throw Error();
        } else {
          if (type === 'category')
            await tx.category.findUniqueOrThrow({ where: { id } });
          if (
            type === 'product' &&
            !(await tx.product.findUnique({ where: { id } }))
          )
            await tx.laptop.findUniqueOrThrow({ where: { id } });
          value = body.clear === true ? null : validateTarget(body);
        }
        const previous = await tx.setting.findUnique({ where: { key } });
        if (value)
          await tx.setting.upsert({
            where: { key },
            create: { key, value: JSON.stringify(value) },
            update: { value: JSON.stringify(value) },
          });
        else await tx.setting.deleteMany({ where: { key } });
        await tx.adminActivityLog.create({
          data: {
            adminId: admin.id,
            action: 'PROFIT_POLICY_UPDATED',
            entityType: 'FinancialPolicy',
            entityId: key,
            metadata: {
              previous: previous ? JSON.parse(previous.value) : null,
              next: value,
            },
          },
        });
      },
      { isolationLevel: 'Serializable' },
    );
  } catch {
    return json(
      { error: 'اطلاعات هزینه، اعتبار منبع یا حداقل سود معتبر نیست.' },
      400,
    );
  }
  revalidatePublicCatalog();
  return json({ ok: true });
}
