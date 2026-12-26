import { guardLaptop } from '@/lib/profitService';
import { validateDiscountPolicy, DiscountPricingError } from '@/lib/discountPricing';
import { captureIndexNowState, scheduleIndexNowChange } from '@/lib/indexnow';
import { scheduleLaptopTelegramPublication } from '@/lib/telegram/laptopService';
import { NextResponse } from 'next/server';
import { authorizeAdminApiRequest } from '@/lib/adminApiAuth';
import { logAdminActivity } from '@/lib/adminActivity';
import {
  assertLaptopTransition,
  assertLaptopCatalogSelection,
  isValidLaptopId,
  LaptopDomainError,
  serializeLaptop,
  validateLaptopPayload,
} from '@/lib/adminLaptops';
import { ADMIN_PERMISSIONS } from '@/lib/adminPermissions';
import { ownedLaptopBlobPathnames } from '@/lib/laptopImageOwnership';
import { deleteUnreferencedLaptopBlobs } from '@/lib/laptopImageStorage';
import { buildLaptopModelGroups, laptopModelIdentity } from '@/lib/laptopSeoDomain';
import { prisma } from '@/lib/prisma';

function domainError(error, fallback) {
  if (error instanceof LaptopDomainError || error instanceof DiscountPricingError) {
    return NextResponse.json({ error: error.message, code: error.code }, { status: error.status });
  }
  if (error?.code === 'P2002') return NextResponse.json({ error: 'شماره سریال یا کد داخلی قبلاً ثبت شده است.' }, { status: 409 });
  console.error(fallback, error);
  return NextResponse.json({ error: 'عملیات لپ‌تاپ با خطا مواجه شد.' }, { status: 500 });
}

export async function GET(request, { params }) {
  const { response } = await authorizeAdminApiRequest(request, ADMIN_PERMISSIONS.LAPTOPS_VIEW);
  if (response) return response;
  const { id } = await params;
  if (!isValidLaptopId(id)) return NextResponse.json({ error: 'شناسه لپ‌تاپ معتبر نیست.' }, { status: 400 });
  try {
    const laptop = await prisma.laptop.findUnique({ where: { id } });
    if (!laptop) return NextResponse.json({ error: 'لپ‌تاپ پیدا نشد.' }, { status: 404 });
    return NextResponse.json(serializeLaptop(laptop));
  } catch (error) {
    return domainError(error, 'Error fetching admin laptop:');
  }
}

export async function PATCH(request, { params }) {
  const { admin, response } = await authorizeAdminApiRequest(request, ADMIN_PERMISSIONS.LAPTOPS_EDIT);
  if (response) return response;
  const { id } = await params;
  if (!isValidLaptopId(id)) return NextResponse.json({ error: 'شناسه لپ‌تاپ معتبر نیست.' }, { status: 400 });
  let body;
  try { body = await request.json(); }
  catch { return NextResponse.json({ error: 'بدنه درخواست معتبر نیست.' }, { status: 400 }); }
  const validated = validateLaptopPayload(body, { partial: true });
  if (validated.error) return NextResponse.json({ error: validated.error }, { status: 400 });

  try {
    const indexNowBefore = await captureIndexNowState('laptop', id);
    const result = await prisma.$transaction(async tx => {
      const previous = await tx.laptop.findUnique({ where: { id } });
      if (!previous) throw new LaptopDomainError('لپ‌تاپ پیدا نشد.', 404, 'LAPTOP_NOT_FOUND');
      const nextStatus = validated.data.status;
      const brandChanged = validated.data.brand && validated.data.brand.trim().toLowerCase() !== String(previous.brand || '').trim().toLowerCase();
      const modelChanged = validated.data.model && validated.data.model.trim().toLowerCase() !== String(previous.model || '').trim().toLowerCase();
      const next = { ...previous, ...validated.data };
      const seriesChanged = (next.series || '') !== (previous.series || '');
      if (brandChanged || modelChanged || seriesChanged) {
        await assertLaptopCatalogSelection(tx, {
          brandName: validated.data.brand || previous.brand,
          modelName: validated.data.model || previous.model,
          series: next.series,
        });
      }
      if (next.discountPolicy) validateDiscountPolicy(next.discountPolicy, {currency:'TOMAN', originalPrice: next.priceToman});
      assertLaptopTransition(previous.status, nextStatus);
      const profitStatus=await guardLaptop(tx,previous,next,LaptopDomainError);
      const data = {
        ...validated.data,
        ...(nextStatus === 'SOLD' && previous.status !== 'SOLD' ? { soldAt: new Date() } : {}),
      };
      if (laptopModelIdentity(previous.brand, previous.model, previous.series) !== laptopModelIdentity(next.brand, next.model, next.series)) {
        const oldGroup = buildLaptopModelGroups(await tx.laptop.findMany({ where: { status: 'AVAILABLE', archivedAt: null, reservedOrderId: null } })).find(group => group.units.some(unit => unit.id === id));
        if (oldGroup) data.previousModelSlugs = [...new Set([...(Array.isArray(previous.previousModelSlugs) ? previous.previousModelSlugs : []), oldGroup.slug])];
      }
      if (nextStatus === 'SOLD') {
        const updated = await tx.laptop.updateMany({ where: { id, status: { not: 'SOLD' } }, data });
        if (updated.count !== 1) throw new LaptopDomainError('این لپ‌تاپ قبلاً فروخته شده است.', 409, 'LAPTOP_ALREADY_SOLD');
      } else {
        await tx.laptop.update({ where: { id }, data });
      }
      return { previous,profitStatus, laptop: await tx.laptop.findUnique({ where: { id } }) };
    }, { isolationLevel: 'Serializable' });
    scheduleIndexNowChange(indexNowBefore);
    scheduleLaptopTelegramPublication(id);
    const statusChanged = result.previous.status !== result.laptop.status;
    await logAdminActivity({
      adminId: admin.id,
      action: statusChanged && result.laptop.status === 'SOLD' ? 'LAPTOP_SOLD' : statusChanged ? 'LAPTOP_STATUS_CHANGED' : 'LAPTOP_UPDATED',
      entityType: 'Laptop', entityId: id,
      metadata: {
        changedFields: Object.keys(validated.data),profitStatus:result.profitStatus??null,
        previousPrice:String(result.previous.priceToman??''),nextPrice:String(result.laptop.priceToman??''),discount:result.laptop.discountPolicy,
        ...(statusChanged ? { previousStatus: result.previous.status, newStatus: result.laptop.status } : {}),
        serialNumber: result.laptop.serialNumber,
      },
      request,
    });
    const currentPathnames = new Set(ownedLaptopBlobPathnames(result.laptop));
    const removedPathnames = ownedLaptopBlobPathnames(result.previous)
      .filter(pathname => !currentPathnames.has(pathname));
    await deleteUnreferencedLaptopBlobs(prisma, removedPathnames);
    return NextResponse.json(serializeLaptop(result.laptop));
  } catch (error) {
    if(error.code==='UNSAFE_PRICE')await logAdminActivity({adminId:admin.id,action:'UNSAFE_PRICE_REJECTED',entityType:'Laptop',entityId:id,metadata:{reason:error.message},request});
    return domainError(error, 'Error updating admin laptop:');
  }
}

export async function DELETE(request, { params }) {
  const { admin, response } = await authorizeAdminApiRequest(request, ADMIN_PERMISSIONS.LAPTOPS_EDIT);
  if (response) return response;
  const { id } = await params;
  if (!isValidLaptopId(id)) return NextResponse.json({ error: 'شناسه لپ‌تاپ معتبر نیست.' }, { status: 400 });
  try {
    const indexNowBefore = await captureIndexNowState('laptop', id);
    const previous = await prisma.laptop.findUnique({ where: { id } });
    if (!previous) return NextResponse.json({ error: 'لپ‌تاپ پیدا نشد.' }, { status: 404 });
    if (previous.archivedAt) return NextResponse.json({ error: 'این لپ‌تاپ قبلاً بایگانی شده است.' }, { status: 409 });
    const laptop = await prisma.laptop.update({
      where: { id },
      data: { archivedAt: new Date(), ...(previous.status === 'SOLD' ? {} : { status: 'INACTIVE' }) },
    });
    await logAdminActivity({
      adminId: admin.id, action: 'LAPTOP_DEACTIVATED', entityType: 'Laptop', entityId: id,
      metadata: { previousStatus: previous.status, newStatus: laptop.status, archived: true }, request,
    });
    scheduleIndexNowChange(indexNowBefore);
    return NextResponse.json(serializeLaptop(laptop));
  } catch (error) {
    return domainError(error, 'Error archiving admin laptop:');
  }
}
