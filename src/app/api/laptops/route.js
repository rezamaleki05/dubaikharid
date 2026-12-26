import { getPublicLaptopModelGroups } from '@/lib/publicLaptopSeo';
import { NextResponse } from 'next/server';
import { serializePublicLaptop } from '@/lib/adminLaptops';
import { prisma } from '@/lib/prisma';
import { countAvailableLaptopGroups, laptopSpecGroupKey } from '@/lib/laptopCatalog';

function positiveInteger(value, fallback, maximum) {
  if (value === null) return fallback;
  if (!/^\d+$/.test(value)) return null;
  const parsed = Number(value);
  return Number.isSafeInteger(parsed) && parsed >= 1 && parsed <= maximum ? parsed : null;
}

export async function GET(request) {
  const { searchParams } = new URL(request.url);
  const page = positiveInteger(searchParams.get('page'), 1, 1_000_000);
  const limit = positiveInteger(searchParams.get('limit'), 24, 60);
  if (!page || !limit) return NextResponse.json({ error: 'پارامترهای صفحه‌بندی معتبر نیستند.' }, { status: 400 });
  const where = { status: 'AVAILABLE', archivedAt: null, reservedOrderId: null, priceToman: { gt: 0 }, brand: { not: null }, model: { not: null }, AND: [{ brand: { not: '' } }, { model: { not: '' } }] };
  try {
    const [laptops, total, availableUnits] = await Promise.all([
      prisma.laptop.findMany({ where, orderBy: { createdAt: 'desc' }, skip: (page - 1) * limit, take: limit }),
      prisma.laptop.count({ where }),
      prisma.laptop.findMany({
        where: { ...where, reservedOrderId: null },
        select: { id:true,brand: true, model: true, series: true, cpu: true, ram: true, storage: true, secondaryStorage: true, gpu: true, screen: true, condition: true, priceToman: true, status: true, archivedAt: true, reservedOrderId: true },
      }),
    ]);
    const canonicalGroups = await getPublicLaptopModelGroups();
    const safe=new Set(canonicalGroups.flatMap(g=>g.units.filter(u=>u.available).map(u=>u.id)));
    for(const laptop of laptops)laptop.priceReview=!safe.has(laptop.id);
    const groupCounts = countAvailableLaptopGroups(availableUnits.filter(l=>safe.has(l.id)));
    return NextResponse.json({
      data: laptops.map(laptop => ({ ...serializePublicLaptop(laptop), canonicalSlug: canonicalGroups.find(group => group.units.some(unit => unit.id === laptop.id))?.slug, image: canonicalGroups.find(group => group.units.some(unit => unit.id === laptop.id))?.image || serializePublicLaptop(laptop).image, availableCount: groupCounts.get(laptopSpecGroupKey(laptop)) || 0 })),
      pagination: { page, limit, total, totalPages: Math.max(1, Math.ceil(total / limit)) },
    });
  } catch (error) {
    console.error('Error fetching public laptops:', error);
    return NextResponse.json({ error: 'دریافت لپ‌تاپ‌ها با خطا مواجه شد.' }, { status: 500 });
  }
}
