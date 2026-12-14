import { getPublicAccessories } from '@/lib/publicAccessories';
import { publicProductHref } from '@/lib/productUrl';
import { brandGuides, guides } from '@/lib/commerceGuides';
import { prisma } from '@/lib/prisma';
import { absoluteUrl } from '@/lib/seo';
import { isPreviewDeployment } from '@/lib/env';
import { PUBLIC_PRODUCT_PAGE_VISIBILITY } from '@/lib/publicCatalog';
import { getPublicLaptopModelGroups } from '@/lib/publicLaptopSeo';

export const dynamic = 'force-dynamic';

export default async function sitemap() {
  if (isPreviewDeployment()) return [];

  const staticEntries = [
    ...Object.keys(guides).map(slug => ({ url: absoluteUrl(`/guides/${slug}`), changeFrequency: 'monthly', priority: 0.6 })),
    { url: absoluteUrl('/'), changeFrequency: 'weekly', priority: 1 },
    { url: absoluteUrl('/buy-from-dubai'), changeFrequency: 'monthly', priority: 0.95 },
    { url: absoluteUrl('/about'), changeFrequency: 'yearly', priority: 0.55 },
    { url: absoluteUrl('/brands'), changeFrequency: 'monthly', priority: 0.75 },
    { url: absoluteUrl('/stock-laptops'), changeFrequency: 'daily', priority: 0.8 },
    { url: absoluteUrl('/mobile'), changeFrequency: 'weekly', priority: 0.75 },
    { url: absoluteUrl('/electronics'), changeFrequency: 'weekly', priority: 0.75 },
    { url: absoluteUrl('/watches'), changeFrequency: 'weekly', priority: 0.75 },
    { url: absoluteUrl('/sports-shoes'), changeFrequency: 'weekly', priority: 0.75 },
    { url: absoluteUrl('/bags-accessories'), changeFrequency: 'weekly', priority: 0.75 },
    { url: absoluteUrl('/beauty-health'), changeFrequency: 'weekly', priority: 0.75 },
    { url: absoluteUrl('/clothing'), changeFrequency: 'weekly', priority: 0.75 },
    { url: absoluteUrl('/women'), changeFrequency: 'weekly', priority: 0.75 },
    { url: absoluteUrl('/men'), changeFrequency: 'weekly', priority: 0.75 },
    { url: absoluteUrl('/kids'), changeFrequency: 'weekly', priority: 0.75 },
  ];
  try {
    const [products, laptopModels, stores, brands] = await Promise.all([
      prisma.product.findMany({ where: PUBLIC_PRODUCT_PAGE_VISIBILITY, select: { id: true, slug: true, accessoryProfile: {select:{categorySlug:true}}, updatedAt: true } }),
      getPublicLaptopModelGroups(),
      prisma.store.findMany({
        where: { OR: [{ id: { in: ['amazon', 'noon', 'namshi'] } }, { products: { some: PUBLIC_PRODUCT_PAGE_VISIBILITY } }] },
        select: { id: true },
      }),
      prisma.brand.findMany({
        where: { showInBrandDirectory: true, OR: [{ id: { in: Object.keys(brandGuides) } }, { products: { some: PUBLIC_PRODUCT_PAGE_VISIBILITY } }] },
        select: { id: true },
      }),
    ]);
    const accessories=await getPublicAccessories();
    const categories=[...new Set(accessories.map(p=>p.accessoryProfile.categorySlug))];
    return [
      ...staticEntries,
      ...(accessories.length ? [{url:absoluteUrl('/laptop-accessories')},...categories.map(c=>({url:absoluteUrl(`/laptop-accessories/${c}`)}))] : []),
      ...stores.map(store => ({ url: absoluteUrl(`/stores/${store.id}`), changeFrequency: 'monthly', priority: 0.7 })),
      ...brands.map(brand => ({ url: absoluteUrl(`/brands/${brand.id}`), changeFrequency: 'weekly', priority: 0.7 })),
      ...products.map(product => ({ url: absoluteUrl(publicProductHref(product)), lastModified: product.updatedAt, changeFrequency: 'weekly', priority: 0.7 })),
      ...laptopModels.map(model => ({ url: absoluteUrl(`/laptops/${model.slug}`), lastModified: model.updatedAt, changeFrequency: 'daily', priority: 0.8 })),
    ];
  } catch (error) {
    console.error('Unable to load dynamic sitemap records:', error);
    return staticEntries;
  }
}
