import Link from 'next/link';
import { laptopModelOffer } from '@/lib/laptopSeoDomain';
import SimilarProducts from '@/components/product/SimilarProducts';
import { similarLaptopCards } from '@/lib/publicRecommendations';
import CompatibleAccessories from '@/components/accessories/CompatibleAccessories';
import { notFound, permanentRedirect } from 'next/navigation';
import Header from '@/components/Header';
import Footer from '@/components/Footer';
import JsonLd from '@/components/seo/JsonLd';
import { laptopPath, LAPTOP_ORIGIN } from '@/lib/laptopUrl';
import LaptopGallery from '@/components/laptop/LaptopGallery';
import LaptopModelUnits from '@/components/laptop/LaptopModelUnits';
import { getPublicLaptopModelBySlug } from '@/lib/publicLaptopSeo';
import { absoluteUrl, breadcrumbSchema, publicPageMetadata } from '@/lib/seo';
import styles from './LaptopModel.module.css';

function descriptionFor(group) {
  const availableSpecs = [...new Set(group.units.flatMap(unit => [unit.cpu, unit.ram, unit.storage, unit.gpu]).filter(Boolean))];
  const specSummary = availableSpecs.length ? ` مشخصات موجود شامل ${availableSpecs.slice(0, 4).join('، ')} است.` : '';
  return `خرید لپ تاپ استوک ${group.nameEn} (${group.name}). مشاهده قیمت، وضعیت دستگاه و مشخصات کامل در دبی خرید.${specSummary}`;
}

export async function generateMetadata({ params }) {
  const { slug } = await params;
  const group = await getPublicLaptopModelBySlug(slug);
  if (!group) return { title: 'مدل لپ تاپ پیدا نشد', robots: { index: false, follow: true } };
  const metadata = publicPageMetadata({
    title: `خرید لپ تاپ استوک ${group.nameEn} | قیمت و مشخصات`,
    robots: { index: true, follow: true },
    description: descriptionFor(group),
    path: laptopPath(group),
    image: group.image,
    type: 'website',
  });
  const canonical = LAPTOP_ORIGIN + laptopPath(group);
  return { ...metadata, alternates: { canonical }, openGraph: { ...metadata.openGraph, url: canonical } };
}

export default async function LaptopModelPage({ params }) {
  const { slug } = await params;
  const group = await getPublicLaptopModelBySlug(slug);
  if (!group) notFound();

  if (group.slug !== slug) permanentRedirect(laptopPath(group));

  const canonicalPath = laptopPath(group);
  const reviewing=group.units.some(unit=>unit.priceReview);
  const similar = group.availableCount === 0 ? await similarLaptopCards(group) : [];
  const productSchema = {
    '@context': 'https://schema.org',
    '@type': 'Product',
    '@id': `${(LAPTOP_ORIGIN + canonicalPath)}#product`,
    name: group.name,
    alternateName: group.nameEn,
    url: (LAPTOP_ORIGIN + canonicalPath),
    description: descriptionFor(group),
    image: group.images.length ? group.images.map(absoluteUrl) : [absoluteUrl(group.image)],
    brand: { '@type': 'Brand', name: group.brand },
    itemCondition: 'https://schema.org/UsedCondition',
    offers: laptopModelOffer(group, LAPTOP_ORIGIN + canonicalPath),
  };
  const breadcrumbs = breadcrumbSchema([
    { name: 'صفحه اصلی', path: '/' },
    { name: 'لپ تاپ استوک', path: '/stock-laptops' },
    { name: group.name, path: canonicalPath },
  ]);

  return (
    <div className={styles.pageWrapper}>
      <JsonLd data={[breadcrumbs, productSchema]} />
      <Header />
      <main className={styles.main} dir="rtl">
        <section className={styles.hero}>
          <div className={styles.imageStage}>
            <LaptopGallery images={group.images} cover={group.image} name={group.name} />
          </div>
          <div className={styles.summary}>
            <span className={styles.eyebrow}>{group.brand}</span>
            <h1>{group.name}</h1>
            <p lang="en" dir="ltr">{group.nameEn}</p>
            <p>{descriptionFor(group)}</p>
            <dl className={styles.summaryFacts}>
              <div><dt>موجودی</dt><dd>{group.availableCount > 0 ? 'موجود' : reviewing?'در حال بررسی':'ناموجود'}</dd></div>
              <div><dt>تعداد دستگاه قابل انتخاب</dt><dd>{group.availableCount.toLocaleString('fa-IR')}</dd></div>
              <div>
                <dt>{group.availableCount > 0 ? 'قیمت' : 'وضعیت خرید'}</dt>
                <dd>{group.availableCount > 0 ? `${group.priceVaries ? 'از ' : ''}${Number(group.lowPriceToman).toLocaleString('fa-IR')} تومان` : reviewing?'قیمت در حال به‌روزرسانی است.':'این محصول در حال حاضر ناموجود است.'}</dd>
              </div>
            </dl>
          </div>
        </section>

        <section className={styles.unitsSection} aria-labelledby="available-configurations">
          <div className={styles.sectionHeading}>
            <h2 id="available-configurations">{group.availableCount > 0 ? 'مشخصات دستگاه‌های موجود' : 'مشخصات دستگاه‌های ثبت‌شده'}</h2>
            <p>فقط دستگاه دارای وضعیت «موجود» قابل خرید است؛ اطلاعات دستگاه‌های ناموجود برای بررسی مشخصات نگهداری می‌شود.</p>
          </div>
          <LaptopModelUnits units={group.units} />
        </section>
        <SimilarProducts items={similar} />
        <Link href="/stock-laptops">مشاهده لپ‌تاپ‌های موجود ←</Link>
        <CompatibleAccessories group={group} />
      </main>
      <Footer />
    </div>
  );
}
