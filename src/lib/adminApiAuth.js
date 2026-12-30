import { prisma } from '@/lib/prisma';
import { requireAdmission, maintenanceResponse } from './checkoutMaintenance.js';
import { accessoryAdminBoundary } from '@/lib/accessoryAdminBoundary';
import 'server-only';

import { NextResponse } from 'next/server';
import {
  AdminAuthorizationError,
  requireAnyAdminPermission,
  requireAdminPermission,
} from '@/lib/adminAuthorization';

export async function authorizeAdminApiRequest(request, permission) {
  try {
    const admin=await requireAdminPermission(request.cookies,permission);
    const response=await accessoryAdminBoundary(request,admin) || await pricingBoundary(request);
    return {admin:response?null:admin,response};
  } catch (error) {
    if (error instanceof AdminAuthorizationError) {
      return {
        admin: null,
        response: NextResponse.json(
          { error: error.status === 403 ? 'Forbidden' : 'Unauthorized' },
          { status: error.status },
        ),
      };
    }

    throw error;
  }
}

export async function authorizeAdminApiRequestAny(request, permissions) {
  try {
    const admin=await requireAnyAdminPermission(request.cookies,permissions);
    const response=await accessoryAdminBoundary(request,admin) || await pricingBoundary(request);
    return {admin:response?null:admin,response};
  } catch (error) {
    if (error instanceof AdminAuthorizationError) {
      return {
        admin: null,
        response: NextResponse.json(
          { error: error.status === 403 ? 'Forbidden' : 'Unauthorized' },
          { status: error.status },
        ),
      };
    }

    throw error;
  }
}

// Friendly early rejection. Database triggers enforce the boundary at write time.
async function pricingBoundary(request) {
  if (!request?.url || !['POST','PATCH','PUT','DELETE'].includes(request.method)) return null;
  if (!/^\/api\/admin\/(products|product-variants|inventory|laptop-accessories|laptops|settings|profit)(?:\/|$)/.test(new URL(request.url).pathname)) return null;
  try {
    await requireAdmission(prisma, true);
    return null;
  } catch (error) {
    const response = maintenanceResponse(error);
    if (response) return response;
    throw error;
  }
}
