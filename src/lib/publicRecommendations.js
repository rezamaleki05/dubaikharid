import {profitContext} from './profitService';
import 'server-only';
import { prisma } from '@/lib/prisma';
import { PUBLIC_PRODUCT_SELECT, serializePublicProduct, publicProductCardPriceSummary } from '@/lib/publicCatalog';
import { getPricingSettings } from '@/lib/settings';
import { getPublicLaptopModelGroups } from '@/lib/publicLaptopSeo';
import { getPublicAccessories } from '@/lib/publicAccessories';
import { rankSimilarLaptops, rankSimilarProducts } from './similarRecommendations';
export async function similarLaptopCards(group) {
  return rankSimilarLaptops(group, await getPublicLaptopModelGroups()).map(g => ({id:g.slug,href:`/laptops/${g.slug}`,name:g.name,image:g.image,priceToman:g.lowPriceToman,pricing:g.startingPricing,brand:g.brand}));
}
export async function similarProductCards(product) {
  if (!product.categoryId) return [];
  const rows=await prisma.product.findMany({where:{status:'active',id:{not:product.id},categoryId:product.categoryId,accessoryProfile:{is:null}},select:PUBLIC_PRODUCT_SELECT,orderBy:[{updatedAt:'desc'},{id:'asc'}],take:100});
  const settings=rows.some(p=>p.supplyMode==='EXTERNAL_DUBAI') ? await getPricingSettings() : null;
  const ctx=await profitContext(prisma,rows);
  const candidates=rows.map(p=>{const card=serializePublicProduct(p), price=publicProductCardPriceSummary(p,settings,ctx);return {...card,status:p.status,available:Boolean(price),priceToman:price?.minimumFinalPriceToman,pricing:price ? {finalPriceToman:price.minimumFinalPriceToman,originalFinalPriceToman:price.minimumOriginalPriceToman,discountPercent:price.discountPercent}:null,href:card.publicHref};});
  return rankSimilarProducts(product,candidates);
}
export async function similarAccessoryCards(product) {
  const category=product.accessoryProfile.categorySlug;
  const ids=p=>p.accessoryProfile.compatibility.map(c=>c.laptopModel.id);
  const current={id:product.id,accessoryCategory:category,compatibleModelIds:ids(product),name:product.nameFa,brandId:product.brand?.id,priceToman:product.priceFrom};
  if (!current.compatibleModelIds.length) return [];
  const candidates=(await getPublicAccessories({category})).map(p=>({id:p.id,status:p.status,available:p.variants.some(v=>v.available>0 && Number(v.priceTomanOverride)>0),accessoryCategory:category,compatibleModelIds:ids(p),brandId:p.brand?.id,name:p.nameFa,priceToman:p.priceFrom,pricing:p.startingPricing,href:p.publicHref,image:p.images.find(x=>x.isPrimary)?.url || p.images[0]?.url || p.image}));
  return rankSimilarProducts(current,candidates);
}
