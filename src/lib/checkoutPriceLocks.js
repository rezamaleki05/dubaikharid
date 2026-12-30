import 'server-only';
import { Prisma } from '@/generated/prisma/client';

// Serialize price edits with quotes until the order and payment snapshot commit.
// Lock parents before variants, always in the same order across carts.
export async function lockCatalogPrices(tx, productIds) {
  const ids = Prisma.join([...new Set(productIds)]);
  await tx.$queryRaw`SELECT id FROM "Product" WHERE id IN (${ids}) ORDER BY id FOR SHARE`;
  await tx.$queryRaw`SELECT id FROM "ProductVariant" WHERE "productId" IN (${ids}) ORDER BY id FOR SHARE`;
}
