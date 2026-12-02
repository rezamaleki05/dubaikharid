# اجرای P1های تأییدشده — ۲ دسامبر ۲۰۲۶

شاخه: `codex/seo-recovery-audit-v1`؛ مبنای این مرحله `f0c72d95236b62a1e2e61ecbb6e4149a277021bd`.

## تغییرات اجراشده

1. **UTM:** اصلاح موجود حفظ و تکمیلِ تست شد. `utm_source`، `utm_medium`، `utm_campaign` و `utm_id` به فیلدهای campaign رسمی GA4 منتقل می‌شوند؛ فقط شناسه‌های محدود و معتبر پذیرفته می‌شوند. Query صفحه، اطلاعات فرم، شماره تماس، URL خصوصی، پارامتر تکراری و مقدار نامعتبر ارسال نمی‌شود. campaign فقط هنگام راه‌اندازی تنظیم می‌شود؛ ناوبری داخلی آن را بازنویسی نمی‌کند. تست جدید تأیید می‌کند بازدیدهای Admin، Preview و مرورگر خودکار حتی با UTM نیز GA را راه‌اندازی نمی‌کنند. `utm_term`/`utm_content` آزاد و Click IDها همچنان خارج از این سیاست محدود هستند؛ این تغییر وعده پشتیبانی از هر مقدار دلخواه UTM نیست. Measurement ID و تنظیمات حساب GA تغییر نکرد.
2. **CLS کفش:** داده نخستین کاتالوگ با همان سرویس عمومی موجود روی سرور خوانده می‌شود و برندها/محصولات از HTML اولیه حضور دارند. هوک، پاسخ سرور را برای همان درخواست می‌پذیرد و در Hydration همان API را دوباره نمی‌خواند. تب انتخاب‌شده در Query نیز لحاظ می‌شود؛ فیلتر/مرتب‌سازی بعدی همچنان API موجود را استفاده می‌کند. فضای خالی مصنوعی یا انیمیشن جایگزین داده نشده است. حالت خالی و خطای خواندن، پیام خود را حفظ می‌کنند.
3. **لینک طبیعی:** یک لینک مرتبط به بخش «چطور از برند مورد نظر خرید کنم؟» در `/brands` اضافه شد و به `/buy-from-dubai#send-link` می‌رود. لینک در موبایل چندخطی هم سطح کلیک کامل دارد. صفحات Store، Brand detail، Guide و صفحه کفش از قبل لینک‌های مرتبط دارند؛ لینک تکراری بی‌دلیل اضافه نشد.

## CLS و Lighthouse

| محیط سنجش | موبایل CLS | دسکتاپ CLS |
| --- | --- | --- |
| قبل، Production با محصولات واقعی | ۰٫۴۳۹ | ۰٫۱۲۱ |
| بعد، کاندید محلی با همان کاتالوگ عمومی و اتصال Read-only | **۰** | **۰** |

در هر دو Trace بعد از اصلاح، درخواست تکراری `/api/products` در Hydration صفر است. کاتالوگ دارای سه کفش و دو برند بود؛ نتیجه از Preview خالی استنتاج نشده است. تصویر نخستین Paint و خلاصه Traceها در پوشه شواهد هستند.

**محدودیت مهم:** میزبان سنجش قبل Production و بعد localhost است؛ کاهش CLS با حذف انتقال هندسی تأیید شد، ولی مقایسه مستقیم TTFB/LCP یا امتیاز کلی Performance معتبر نیست. اجرای نهایی محلی بدون تست هم‌زمان، Performance موبایل۷۸/دسکتاپ۹۶ و LCP موبایل۵٫۹ثانیه/دسکتاپ۱٫۳ثانیه داشت. زمان پاسخ سند محلی حدود۱٫۶۴ثانیه/۰٫۶۶ثانیه بود و خواندن DB از شبکه محلی در آن دخیل است. در اجرای قبلی تحت بار تست نیز CLS هر دو صفر بود، ولی LCP موبایل۳٫۹ثانیه بود. این نوسان و تفاوت میزبان، **اثبات بهبود یا پسرفت LCP واقعی Production نیست**؛ هیچ ادعای بهبود CWV میدانی یا رتبه گوگل نمی‌شود. اجرای Cloud با کاتالوگ واقعی هم‌ارز، پیش از تصمیم عملکردی Rollout ارزشمند است. Preview دیتابیس جدا و کاتالوگ خالی دارد؛ رکورد جعلی برای پرکردن آن ساخته نشد.

## بررسی `/buy-from-dubai`

| کنترل Production به‌صورت Read-only | نتیجه |
| --- | --- |
| HTTP | ۲۰۰ |
| robots.txt | مسیر مسدود نیست |
| Meta/X-Robots Noindex | وجود ندارد |
| Canonical | `https://dubaikharid.shop/buy-from-dubai` |
| Sitemap | URL اصلی موجود است |
| لینک داخلی | Header/Footer، Store/Brand/Guide و مسیرهای مرتبط موجودند؛ یک لینک محتوایی جدید در کاندید |
| Renderability | یک H1، متن اصلی و FAQ در HTML سرور حاضر است؛ وابسته به اجرای JS برای متن راهنما نیست |

مانع فنی واقعی برای Indexability پیدا نشد، بنابراین robots، Noindex، Canonical و Sitemap دست‌کاری نشدند. آخرین URL Inspection در Audit: **Discovered – currently not indexed**؛ این وضعیت انتخاب Crawl/Index گوگل است و با قابل‌ایندکس‌بودن فنی یکی نیست. Request Indexing یا تغییر حساب GSC انجام نشد و Index شدن تضمین نمی‌شود. در Vercel Preview، Noindex و robots مسدودکننده و Sitemap خالی **عمدی** هستند و حفظ شدند.

## تست و QA

- تست کامل در کاندید: **۷۲۵ تست، ۷۱۷ موفق، ۸ Skip محیطی، صفر شکست**. تست‌های HTTP جدید، HTML نخستین کفش را با API برای تب‌های دارای محصول/همه/خالی تطبیق دادند و Canonical، SSR، FAQ، robots، Sitemap و لینک راهنما را بررسی کردند.
- ESLint: صفر خطا، ۴۸ هشدار موجود. Prisma Validate/Generate موفق؛ هیچ Migration/Seed اجرا نشد. بررسی TypeScript موجود پروژه و Build تولیدی webpack همراه با مرحله TypeScript موفق بود.
- تست نخست HTTP به‌علت استفاده از robots مخصوص Preview شکست خورد؛ تنظیم محلی مناسب SEO اصلاح شد و کل مجموعه دوباره بدون خطا اجرا شد. تست ضعیف یا حذف نشد.
- بررسی مرورگر: کاتالوگ دارای محصول در عرض۳۹۰ و۷۶۸، فیلتر برند، تب خالی و انتخاب مرتب‌سازی؛ حالت خالی Preview؛ لینک جدید چندخطی موبایل و مقصد واقعی آن؛ Canonical راهنما و هندسه دسکتاپ۱۴۴۰. Page-level overflow مشاهده نشد. حالت خطای DB به‌صورت تزریق خطای زنده آزمایش نشده است.

## Preview و ایمنی

Preview بررسی‌شده: https://dubaikharid-1g6tz99lv-rezamaleki05s-projects.vercel.app

Deployment: `dpl_45MH8QMREkrRRZKZaHu7ZN8io49z`؛ READY؛ commit `228b621673bb214ebd04bb767b14638b625670b0`.

کنترل نهایی همین Preview موفق بود: صفحات عمومی، Health و Readiness پاسخ۲۰۰؛ API مدیریتی بدون Session۴۰۱ و مسیر نامعتبر۴۰۴. Noindex و خاموش‌بودن GA در Preview تأیید شد؛ نتایج در فایل شواهد ثبت شده است. Runtime Analytics در Preview خاموش و دیتابیس Preview جدا و Read-only است. خواندن کاتالوگ عمومی برای سنجش محلی با URL محدود به `default_transaction_read_only=on` بود؛ هیچ داده‌ای نوشته نشد.

Homepage از نظر H1، Title، Canonical، Noindex و ساختار اصلی تغییر نکرد. متن راهنمای خرید بازنویسی نشد. قیمت، موجودی، محصولات، تنظیمات Production، Telegram، GA/Clarity، Migration، Seed و `origin/main` تغییر نکردند. Production Deploy یا Promote نشده است. تصاویر شخصی `generated_images/` دست‌نخورده مانده‌اند.

**Rollout Production فقط پس از تأیید جداگانه مالک.**


## Production rollout — ۳ دسامبر ۲۰۲۶ (دبی)

انتشار با تأیید صریح مالک، از Git source دقیق شاخه `codex/seo-recovery-audit-v1` انجام شد؛ هیچ فایل محلی Untracked آپلود نشد.

- **Production SHA:** `ab8af8f3f7ec427b2ffbb14261e10bfc5d2e9eb3`
- **Deployment:** `dpl_7LUa4WYyrLKaD4kHtHZXxVS3DL8D`؛ **READY**؛ دامنه‌های Production تخصیص داده شده‌اند.
- URL اختصاصی: https://dubaikharid-hpmi48h5l-rezamaleki05s-projects.vercel.app
- URL عمومی: https://dubaikharid.shop
- **Rollback candidate:** SHA `6f5fffddcd5826991efeb53d548acf8b4800485c`، deployment `dpl_Ca3mgskq48CxDVLptcn94UVGHyyd`، URL `https://dubaikharid-6a0a92gm7-rezamaleki05s-projects.vercel.app`. Rollback انجام نشده است.

### فایل‌های اجرایی منتشرشده

فقط این هفت فایل اجرایی نسبت به Production قبلی تغییر دارند:

- `src/lib/analytics.js`
- `src/lib/analyticsPolicy.js`
- `src/app/sports-shoes/page.js`
- `src/app/men/page.js`
- `src/hooks/usePublicCatalog.js`
- `src/app/brands/page.js`
- `src/app/brands/Brands.module.css`

دو فایل تست `tests/analyticsCampaignAttribution.test.mjs` و `tests/seoP1Runtime.test.mjs` و مستندات/شواهد Audit نیز در commit هستند؛ فهرست دقیق تمام فایل‌ها در `p1-production-2026-12-03/released-files.txt` آمده است. هیچ تغییر اجرایی خارج از attribution، کاتالوگ/CLS و لینک تأییدشده وجود ندارد. Homepage Title/H1/content، Canonicalها، robots/noindex، دستورهای راهنمای خرید و استراتژی Sitemap تغییر نکردند. هیچ تغییر جدید کد در مرحله Rollout انجام نشد.

### Build و تست

Build ابری همان SHA در Production موفق بود: Prisma Generate، Next production build و TypeScript؛ Build هیچ دستور Migration/Seed ندارد. Prisma Validate و ESLint مرحله Preview نیز برای همان کد معتبرند (صفر خطا؛ ۴۸ هشدار موجود).

تکرار مجموعه کامل بدون سرور محلی اختصاصی: **۷۲۵ تست؛ ۷۱۴ موفق، ۱۱ Skip محیطی، صفر شکست**. اجرای قبلی با سرور runtime: **۷۱۷ موفق، ۸ Skip، صفر شکست**. تفاوت سه Skip به فعال‌نبودن محیط runtime اختصاصی مربوط است؛ کنترل‌های HTTP زنده پس از انتشار جدا اجرا شدند. لاگ هر دو مرحله به‌صورت محلی نگهداری شده است.

### QA پس از انتشار

| کنترل | نتیجه |
| --- | --- |
| `/api/health` و `/api/health/ready` | هر دو۲۰۰؛ ok/ready |
| `/`، `/buy-from-dubai`، `/sports-shoes` | هر سه۲۰۰ |
| `/robots.txt` و `/sitemap.xml` | هر دو۲۰۰؛ متن دقیقاً برابر baseline پیش از انتشار |
| Homepage Canonical | `https://dubaikharid.shop`؛ بدون تغییر |
| Buying-guide Canonical | `https://dubaikharid.shop/buy-from-dubai`؛ بدون تغییر |
| Noindex عمومی ناخواسته | مشاهده نشد |
| WWW | ۳۰۸ به Apex، مطابق سیاست موجود |
| Product واقعی | `/product/cmwjqkhnc000007i4kikomlcu` پاسخ۲۰۰ و UI انتخاب محصول سالم |
| Laptop و Accessories | صفحات عمومی۲۰۰؛ داده و مسیر قبلی حفظ شده |
| Cart | `/cart`۲۰۰؛ تست‌های موجود Cart/Checkout موفق |
| Checkout | CheckoutModal موجود در Cart؛ `/checkout` از قبل مسیر مستقلی نبود و قبل/بعد۴۰۴ است. سفارش/پرداخت واقعی برای QA ثبت نشد |
| Admin | صفحه ورود۲۰۰؛ API محصولات بدون Session۴۰۱. داشبورد دارای Session در این Rollout مجدداً تست نشد |
| Catalog | HTML اولیه محصولات حاضر؛ فیلتر ALDO دو کفش مرتبط؛ ناوبری Product سالم؛ overflow صفحه در عرض۳۹۰/۱۴۴۰ مشاهده نشد |

**Lighthouse زنده Production:** موبایل **CLS۰، LCP۲٫۳۵ثانیه، Performance۹۸**؛ دسکتاپ **CLS۰، LCP۱٫۱۰ثانیه، Performance۹۸**. baseline قبلی همین Production: CLS موبایل۰٫۴۳۹ و دسکتاپ۰٫۱۲۱. در هر دو اجرای زنده بعد از اصلاح، تعداد fetch اولیه `/api/products` صفر بود. این یک سنجش Lab است؛ بهبود CWV میدانی/INP یا رشد رتبه از آن نتیجه‌گیری نمی‌شود.

GA4 روی صفحه عمومی با Measurement ID قبلی بارگذاری شد. در Admin و Preview هیچ اسکریپت GA مشاهده نشد؛ Lighthouse خودکار نیز صفر درخواست Tag/Collect داشت. برای تست UTM، ارسال به GA/Clarity در همان تب موقت **پیش از بازکردن URL تست مسدود شد**: چهار campaign field صحیح در config مرورگر وجود داشتند، ولی `page_location` و رویداد صفحه فاقد Query/Fragment بودند؛ sentinelهای آزمایشی به payload نرفتند. تب تست بسته شد و هیچ تنظیم حساب/کد/محیط تغییر نکرد. این کنترلِ config واقعی کد منتشرشده است، نه تأیید ingestion داده تست در گزارش GA؛ ارسال Campaign جعلی به GA انجام نشد.

### ایمنی و وضعیت نهایی

اتصال بررسی DB با TLS معتبر و `BEGIN READ ONLY` بود. **تمام جدول‌های بررسی‌شده، قبل/بعد Count و Hash یکسان دارند**؛ از جمله Product، Laptop، Order، Setting، `_prisma_migrations` و هر دو جدول انتشار Telegram. Migrationها **۳۱→۳۱** و Failed **۰→۰**. هیچ داده Production، تنظیم Telegram، مقصد انتشار، متغیر Vercel یا `origin/main` تغییر نکرد. هیچ Migration، Seed، Lead/Order/Product جعلی یا درخواست Telegram انجام نشد.

Worktree پیش از انتشار از نظر فایل‌های tracked تمیز بود؛ فقط `generated_images/` قبلی Untracked و دست‌نخورده بود و از Git-source deployment خارج ماند. پس از ثبت شواهد، commit مستندات روی همین شاخه انجام می‌شود؛ آن commit مستندات، SHA اجرایی Production را تغییر نمی‌دهد.

**وضعیت: P1 PRODUCTION ROLLOUT COMPLETE.** تغییر خودکار SEO دیگری انجام نمی‌شود. مرحله بعد فقط پایش GSC و GA4 برای **۷–۱۴ روز**؛ بازبینی اولیه **۱۰ دسامبر ۲۰۲۶** و بازبینی تکمیلی **۱۷ دسامبر ۲۰۲۶**. این تاریخ‌ها پیشنهاد بررسی هستند؛ Automation یا تغییر حساب ایجاد نشده است. تغییر گسترده Homepage نیازمند شواهد جدید و تأیید مالک است.

شواهد منتشرشده در این پوشه خلاصه و Sanitized هستند؛ Hashها/Countهای تفصیلی جداول و لاگ خام Production فقط در مسیر محلی QA نگهداری شدند و وارد Repository عمومی نشدند.
