import { NextResponse } from 'next/server';
import { authorizeAdminApiRequestAny } from '@/lib/adminApiAuth';
import { ADMIN_PERMISSIONS as P } from '@/lib/adminPermissions';
import { getSettings } from '@/lib/settings';
export const dynamic = 'force-dynamic';
export async function GET(request) {
  const {response} = await authorizeAdminApiRequestAny(request, [P.PRODUCTS_EDIT, P.LAPTOPS_EDIT, P.LAPTOP_ACCESSORIES_EDIT]);
  if (response) return response;
  const {values} = await getSettings(['timezone','aedRate','commissionPercent','shippingPerKgAed','minWeightClass','roundingMethod']);
  return NextResponse.json({data:values}, {headers:{'Cache-Control':'private, no-store'}});
}
