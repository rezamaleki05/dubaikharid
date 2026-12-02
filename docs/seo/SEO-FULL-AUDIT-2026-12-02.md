# DubaiKharid — Full SEO audit · 2026-12-02

Audit date: 2 December 2026, Asia/Dubai. Production-safe, evidence-first audit. Initial findings recorded before implementation. Focused Homepage findings are in sections20–23; final Preview/safety results are in section24.

## Executive summary

**Fact:** Google organic sessions fell in the latest 7/14-day windows. This is not a uniform 28-day collapse: GSC Web clicks increased from 32 to 53, while Homepage clicks fell from 29 to 17. GA4 Organic Search sessions fell 59→54 over 28 days, 38→16 over the latest 14-day comparison, and 13→3 over the latest 7-day comparison. Small samples make percentage movements volatile; no forecast is implied.

**Finding:** Homepage visibility weakened while shoes, Amazon, sizing and brand pages gained. Main-query average position is 8.8 over the current GSC 28-day window, not a guaranteed current rank. No current Homepage crawl/canonical outage or P0 was found. Follow-up URL Inspection found the buying guide discovered but not indexed, a separate P1 discovery issue. The 14 “crawled, not indexed” examples are assets, not 14 rejected commercial HTML pages.

**Finding:** Analytics comparison quality changed: prior-period Admin page views exist, current-period Admin views are zero. Code removes every landing query parameter before GA configuration, including UTM campaign attribution. This is a confirmed attribution risk; its historical contribution to Direct growth is **Not verified**. It cannot explain GSC ranking/impression changes.

**Recommendation:** preserve Homepage targeting and canonical structure; restore explicitly sanitized campaign attribution on an isolated candidate, investigate category layout movement, improve useful catalog depth and query-specific store/category answers, and monitor real conversions. No Production deployment is authorized by this audit.

Terminology: **Fact** = directly observed data/code; **Finding** = interpretation of cited observations; **Risk** = potential effect not proved; **Recommendation** = proposed action; **Implemented change** = only changes actually made, recorded separately below. `Not available / Not verified` is deliberate, not a zero.

## 1. Baseline and provenance

| Item | Observed baseline |
| --- | --- |
| Production commit | `6f5fffddcd5826991efeb53d548acf8b4800485c` |
| Deployment | `dpl_Ca3mgskq48CxDVLptcn94UVGHyyd`, READY, created 2026-11-15 |
| Deployment URL | https://dubaikharid-6a0a92gm7-rezamaleki05s-projects.vercel.app |
| Starting branch / HEAD | `codex/laptop-accessories-v1` / `3335c9d0427c0454496dad94e89028968cd8ad26` |
| Starting tree | tracked files clean; untracked user `generated_images/` preserved |
| Starting HEAD vs Production | two later documentation commits; 5 documentation files, 147 insertions / 138 deletions; no app difference |
| origin/main | `9422d4f8ee004da3c5f2b45b34ceb264a8b032a4`; 300 files differ from Production, 15,705 insertions / 3,260 deletions; stale integration baseline, never reset Production to it |
| Runtime dependencies | Next 16.2.6, React/ReactDOM 19.2.4, Prisma/client/adapter 7.8.0 |
| Database | neondb; verified expected Production compute, explicitly READ ONLY transaction |
| Migrations | 31 applied, 0 unfinished/non-rolled-back failures; no migration executed |
| Apex / WWW | apex HTTPS 200; WWW HTTPS 308→apex; HTTP apex308→HTTPS; HTTP WWW308→HTTPS WWW308→apex |
| Health | `/api/health`200 and `/api/health/ready`200 at audit baseline |
| robots / sitemap | HTTP200 / HTTP200; 36 canonical sitemap URLs |
| siteUrl | default apex https://dubaikharid.shop; Production environment gate and canonical SSR agree |
| GA4 | DubaiKharid, property551798888; DubaiKharid Website stream15508118896, apex URL, traffic received in past48h |
| Clarity | public-only implementation and Production variable metadata present; dashboard signed out, recordings/heatmaps **Not available / Not verified** |
| GSC | verified domain property dubaikharid.shop, real report UI read |
| IndexNow | Production-gated change-triggered implementation; key endpoint/submit receipt verified separately below; no manual submission in this audit |
| Schema | parsed live JSON-LD, inventory below; Google rich-result eligibility not guaranteed by syntactic validity |

Evidence: aggregate CSVs in [audit-2026-12-02](audit-2026-12-02/). Raw signed-in DOM captures, crawl HTML, deployment metadata and Lighthouse JSON are retained outside Git at `/tmp/dk-seo-audit-2026-12-02/`; account email and credentials are excluded from deliverables. Source hashes identify captures. This is a dated snapshot, not continuous monitoring.

GSC Web latest complete day is **Nov30**; GA4 latest complete day is **Dec1**. Dates differ by one day and systems measure different things. GSC reporting timezone and GA4 property timezone were not independently verified. Do not subtract GA sessions from GSC clicks to diagnose missing tracking.

## 2. Search Console: real performance

| Window | Current dates | Previous dates | Clicks current/prior | Impressions current/prior | CTR current/prior | Position current/prior |
| --- | --- | --- | --- | --- | --- | --- |
| 7 days | Nov24–30 | Nov17–23 | 6 / 8 | 59 / 88 | 10.2% / 9.1% | 29.3 /16.4 |
| 14 days | Nov17–30 | Nov3–16 | 14 /39 |147 /613 |9.5% /6.4% |21.6 /10.0 |
| 28 days | Nov3–30 | Oct6–Nov2 |53 /32 |760 /366 |7.0% /8.7% |12.3 /9.8 |
| 3 months | Aug31–Nov30 | not compared |106 |1,402 |7.6% |10.9 |
| 6-month selector | available daily rows Aug25–Nov30 | insufficient full6-month coverage |107 |1,460 |7.3% |10.8 |

The 1,460 six-month impressions are the sum of all98 visible daily rows (UI rounded1.46K). Full6-month trend is **Not available** because the returned daily coverage is shorter. Daily CSV is supplied. GSC query anonymity means query-row totals do not equal property totals.

Derived changes: 7d clicks−25%, impressions−32.95%;14d clicks−64.10%, impressions−76.02%;28d clicks+65.63%, impressions+107.65%. Average position worsens with a higher number; changing query mix can move it without every query losing rank.

### Top ten current reported queries (sorted by clicks)

| query_or_url | clicks | impressions | ctr | position |
| --- | --- | --- | --- | --- |
| خرید از امازون امارات | 3 | 10 | 30% | 33.5 |
| خرید از دبی | 2 | 92 | 2.2% | 28.8 |
| خرید از امارات | 2 | 4 | 50% | 21.8 |
| خرید از آمازون امارات | 1 | 18 | 5.6% | 32.3 |
| سایت خرید از دبی | 1 | 13 | 7.7% | 8.6 |
| مایکل کورس دبی | 1 | 11 | 9.1% | 4.2 |
| خرید مستقیم از دبی | 1 | 10 | 10% | 8.8 |
| شین امارات | 1 | 8 | 12.5% | 11.4 |
| خرید از سایت نون دبی | 1 | 6 | 16.7% | 7.3 |
| خرید از نایک دبی | 1 | 4 | 25% | 9.5 |

Full51 current query rows,61 three-month query rows, and58 current/previous28-day union rows are in CSVs. These are all *reported* rows, not every search performed.

### Query opportunities and target ownership

| Evidence, current28d | Opportunity | Intended target / action |
| --- | --- | --- |
| شین دبی pos2.0,1 impression; نون امارات pos3.0,1 | 1–3, very small exposure | existing `/brands/shein`, `/stores/noon`; preserve, do not extrapolate demand |
| مایکل کورس دبی pos4.2,11 impressions; تمو امارات4.8,20; دبی کتونی7.3,34; خرید مستقیم از دبی8.8,10 | 4–10; Temu and shoe terms zero clicks | existing MichaelKors brand ID route; `/guides/temu-ordering`; `/sports-shoes`; Homepage respectively |
| شین امارات11.4,8; بهترین سایت خرید از آمازون امارات19.7,3 | 11–20 | `/brands/shein`, `/stores/amazon`; improve answers supported by real ordering policy |
| خرید از دبی28.8,92; خرید از آمازون امارات32.3,18; خرید از سایت های امارات44,1; خرید لپ تاپ استوک از دبی23,1 | 21–50 | Homepage broad service; Amazon store; comparison/buying guide; `/stock-laptops` |
| خرید از دبی92imp/2.2%CTR; تمو امارات20/0%; دبی کتونی34/0% | highest observed exposure with lowCTR, not an industry-volume claim | inspect real snippet/intent before changing metadata; retain honest service/availability |
| خرید از امازون امارات clicks0→3,imp2→10; مایکل کورس دبی0→1,imp0→11 | growing / newly reported | strengthen contextual relevant links to existing store/brand pages |
| خرید مستقیم از دبی clicks4→1,imp21→10,pos7.1→8.8; خرید از دبی clicks3→2,pos22.3→28.8 | declining | monitor Homepage query+page split; no automatic title/canonical rewrite |

Lost/new classifications describe presence in the reported comparison table, **not proof of deindexing or search-volume disappearance**. Full per-query deltas and groups are generated in the opportunity inventory below. Terms such as Dell/HP, charger, battery, RAM, SSD and dock have no verified material demand in the returned query sample; do not invent volumes or create doorway pages. “سفارش از دبی”, “خرید لباس از دبی” and exact “خرید کفش از دبی” may be absent while related variants appear; absent rows = not reported, not demand zero.

### Landing pages, winners and losers

| query_or_url | clicks | previous_clicks | delta_clicks | impressions | previous_impressions | delta_impressions | ctr | previous_ctr | delta_ctr | position | previous_position | delta_position |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| https://dubaikharid.shop/ | 17 | 29 | -12 | 223 | 291 | -68 | 7.6% | 10% | -2.3% | 15.5 | 10.1 | 5.3 |
| https://dubaikharid.shop/sports-shoes | 5 | 0 | 5 | 116 | 16 | 100 | 4.3% | 0% | 4.3% | 7.6 | 8 | -0.4 |
| https://dubaikharid.shop/stores/amazon | 5 | 1 | 4 | 60 | 8 | 52 | 8.3% | 12.5% | -4.2% | 34.7 | 16.4 | 18.4 |
| https://dubaikharid.shop/guides/shoe-sizing | 5 | 0 | 5 | 16 | 0 | 16 | 31.3% | 0% | 31.3% | 6.6 | 0 | 6.6 |
| https://dubaikharid.shop/watches | 4 | 0 | 4 | 31 | 1 | 30 | 12.9% | 0% | 12.9% | 7 | 3 | 4 |
| https://dubaikharid.shop/brands/nike | 3 | 0 | 3 | 17 | 3 | 14 | 17.6% | 0% | 17.6% | 7.8 | 12 | -4.2 |
| https://dubaikharid.shop/guides/temu-ordering | 2 | 0 | 2 | 68 | 1 | 67 | 2.9% | 0% | 2.9% | 5.9 | 3 | 2.9 |
| https://dubaikharid.shop/brands/cmuubu7ug000104i3lvmujadw | 2 | 0 | 2 | 47 | 2 | 45 | 4.3% | 0% | 4.3% | 5.8 | 5.5 | 0.3 |
| https://dubaikharid.shop/brands/aldo | 2 | 0 | 2 | 42 | 4 | 38 | 4.8% | 0% | 4.8% | 7.4 | 7.3 | 0.1 |
| https://dubaikharid.shop/brands/shein | 2 | 0 | 2 | 34 | 2 | 32 | 5.9% | 0% | 5.9% | 11.9 | 9.5 | 2.4 |
| https://dubaikharid.shop/stores/noon | 1 | 0 | 1 | 20 | 1 | 19 | 5% | 0% | 5% | 7.4 | 14 | -6.6 |
| https://dubaikharid.shop/bags-accessories Copy URL to clipboard Open URL in a new tab Inspect URL | 1 | 1 | 0 | 14 | 7 | 7 | 7.1% | 14.3% | -7.1% | 6.6 | 4.9 | 1.7 |
| https://dubaikharid.shop/brands/adidas | 1 | 0 | 1 | 12 | 5 | 7 | 8.3% | 0% | 8.3% | 7.3 | 5.4 | 1.9 |
| https://dubaikharid.shop/clothing | 1 | 0 | 1 | 9 | 1 | 8 | 11.1% | 0% | 11.1% | 11.3 | 6 | 5.3 |
| https://dubaikharid.shop/stock-laptops | 1 | 0 | 1 | 5 | 1 | 4 | 20% | 0% | 20% | 12.4 | 2 | 10.4 |
| https://dubaikharid.shop/laptops/dell-latitude-5580 | 1 | 0 | 1 | 2 | 2 | 0 | 50% | 0% | 50% | 4 | 6 | -2 |
| https://dubaikharid.shop/laptops/dell-precision-5510 | 1 | 0 | 1 | 1 | 3 | -2 | 100% | 0% | 100% | 5 | 6 | -1 |
| https://dubaikharid.shop/men | 0 | 0 | 0 | 14 | 7 | 7 | 0% | 0% | 0% | 12.6 | 7.3 | 5.4 |
| https://dubaikharid.shop/mobile | 0 | 0 | 0 | 12 | 3 | 9 | 0% | 0% | 0% | 8.9 | 10.7 | -1.7 |
| https://dubaikharid.shop/women | 0 | 0 | 0 | 7 | 7 | 0 | 0% | 0% | 0% | 12.3 | 8 | 4.3 |
| https://dubaikharid.shop/guides/uae-store-comparison | 0 | 0 | 0 | 7 | 0 | 7 | 0% | 0% | 0% | 19.3 | 0 | 19.3 |
| https://dubaikharid.shop/laptops/dell-precision-5530 | 0 | 0 | 0 | 5 | 0 | 5 | 0% | 0% | 0% | 5.6 | 0 | 5.6 |
| https://dubaikharid.shop/brands | 0 | 0 | 0 | 4 | 1 | 3 | 0% | 0% | 0% | 20 | 1 | 19 |
| https://dubaikharid.shop/laptops/hp-zbook-15-g3 | 0 | 0 | 0 | 2 | 1 | 1 | 0% | 0% | 0% | 8.5 | 6 | 2.5 |
| https://dubaikharid.shop/product/cmvdz3xu3000007le3wbmpu5t | 0 | 0 | 0 | 1 | 0 | 1 | 0% | 0% | 0% | 4 | 0 | 4 |
| https://dubaikharid.shop/about | 0 | 0 | 0 | 1 | 0 | 1 | 0% | 0% | 0% | 5 | 0 | 5 |
| https://dubaikharid.shop/product/cmuudp9y0000604l3ned4ckft | 0 | 0 | 0 | 1 | 0 | 1 | 0% | 0% | 0% | 9 | 0 | 9 |
| https://dubaikharid.shop/laptops/dell-precision-7510 | 0 | 1 | -1 | 1 | 1 | 0 | 0% | 100% | -100% | 19 | 23 | -4 |
| https://dubaikharid.shop/beauty-health | 0 | 0 | 0 | 0 | 2 | -2 | 0% | 0% | 0% | 0 | 10 | -10 |

Three-month and current28 complete page tables are supplied. Seven-day pages captured fully;14-day page/query capture is top10 only and labelled as such. `/laptop-accessories` has no reported GSC row; this is consistent with its intentional empty-catalog noindex state, not a failure to index a populated offer.

Homepage28d: clicks29→17 (−41.38%), impressions291→223 (−23.37%), position10.1→15.5. GSC overview separately flagged Homepage impressions−86% for Nov16–22 vsNov9–15. Sitewide growth is coming from shoes, Amazon, sizing and brands, not Homepage recovery.

## 3. GA4: actual traffic and conversion measurements

Dates:7dNov25–Dec1 vsNov18–24;14dNov18–Dec1 vsNov4–17;28dNov4–Dec1 vsOct7–Nov3. Source report session totals differ slightly from `session_start` event counts; do not replace session metrics with event counts.

| Metric | 7d current / prior | 14d current / prior | 28d current / prior |
| --- | --- | --- | --- |
| Total users, Events report |24 /27 |50 /59 |108 /52 |
| Active users, Pages report |23 /27 |50 /58 |107 /52 |
| New users, Landing report |23 /25 |48 /58 |106 /45 |
| Sessions |28 /41 |69 /70 |139 /127 |
| Engaged sessions |17 /22 |39 /49 |88 /92 |
| Engagement rate |60.71% /53.66% |56.52% /70% |63.31% /72.44% |
| Bounce rate, derived100−engagement |39.29% /46.34% |43.48% /30% |36.69% /27.56% |
| Views |65 /83 |148 /206 |354 /596 |
| Views/session, derived |2.32 /2.02 |2.14 /2.94 |2.55 /4.69 |
| Avg engagement/session |34s /26s |29s /56s |43s /3m38s |
| Avg engagement/activeuser |41s /39s |40s /1m08s |56s /8m53s |
| Key events |0 /0 |0 /0 |0 /5 |
| Recorded revenue |dh0 /dh0 |dh0 /dh0 |dh0 /dh0 |

Revenue is displayed in the property's reporting currency (dh). Application ecommerce emits IRR from Toman amounts; zero GA revenue is not proof of zero real business revenue. No financial DB report was read. Users can overlap sources/periods and must not be summed as unique people.

28d event counts current/prior: `lead_created`0/2, `whatsapp_click`0/6, `add_to_cart`0/3, `begin_checkout`1/3, `view_item`2/38, `form_start`15/31, `form_submit`0/1. `purchase` is absent from the full current/prior event list; recorded purchase events were not present, real purchases **Not verified**. Seven/fourteen-day conversion-event details are retained in aggregate captures; a missing event row is not fabricated as a backend lead count.

### Channels

| Channel / actual source | Sessions28d/prior | Engagement current/prior | Key events current/prior | Users |
| --- | --- | --- | --- | --- |
| Direct `(direct)/(none)` |85 /53 |61.18% /66.04% |0 /3 |69 /20 active users, source-filtered follow-up |
| Organic Search `google/organic` |54 /59 |66.67% /76.27% |0 /2 |39 /24 active users, source-filtered follow-up |
| Referral `accounts.google.com/referral` |0 /6 |no current sessions /83.33% |0 /0 |Not available |
| Unassigned `chatgpt.com/ai-assistant` |0 /9 |no current sessions /77.78% |0 /0 |0 /8 active users, source-filtered follow-up |
| Organic/Paid Social, Paid Search, Email, Cross-network, Other |not present in complete channel/source table |Not available |Not available |Not available |

Organic sessions:−8.47%28d,−57.89%14d,−76.92%7d. Direct share rises41.73→61.15%28d,76.81%14d,89.29%7d. This is an attribution investigation trigger, not proof of AI traffic or bot traffic. Referral self-domain is absent from the complete4-row source report; Google authentication referral is a prior-period hygiene issue. Referral-exclusion/account internal-filter rules **Not verified**; no settings changed.

## 4. AI traffic: measured, not inferred

| Platform | Current28d identifiable sessions | Prior28d identifiable sessions | Users / views / landing pages | Conversion evidence |
| --- | --- | --- | --- | --- |
| ChatGPT `chatgpt.com/ai-assistant` |0 |9 |Current:0 active users,0 views; prior:8 active users,19 views. Landing pages: Home4sessions, buying guide5sessions. |0 key events; prior7engagedsessions,77.78%,47s/session,48total events |
| chat.openai.com |no separate source row |no separate source row |Not available |Not available |
| Perplexity |no source row |no source row |Not available |Not available |
| Claude |no source row |no source row |Not available |Not available |
| Gemini |no source row |no source row |Not available |Not available |
| Copilot / Bing Chat |no source row |no source row |Not available |Not available |
| Grok / You.com / Poe / otherAI |no source row |no source row |Not available |Not available |

**Identifiable AI total:**0current sessions vs9prior, all identified prior sessions ChatGPT. This is not “zero actual AI visitors.” Direct and stripped/hidden referrers **Cannot be reliably attributed**. A separate session-source-filtered Landing/Pages report verified prior8 active users and19 views. Prior landings: `/buy-from-dubai`5sessions, Homepage4sessions. Prior page views: Home10, buying guide7, Beauty1, Mobile1. Current cohort has0 sessions,0 active users and0 views. No users are inferred from event counts; source-cohort user counts are not additive across pages.

**Independent Google AI evidence:** GSC Generative AI features Beta, Aug31–Nov30:0clicks,16impressions; Homepage14, shoes1, brands1. No AI Overview/AI Mode/platform split supplied. One personalized Dubai/Persian Google search during this audit showed Homepage cited in the primary-query AI overview and `/sports-shoes` cited in footwear AI overview. This is observed discoverability, not visit/session evidence or universal visibility.

**Risk:** the code drops UTMs before configuration and strips referrer to origin. Origin preserves a recognizable source domain but removes source page context. No proof that an unwanted-referral rule is excluding AI domains; account setting remains unverified. Recommendation: restore sanitized campaign fields, then compare source distributions over a fresh28-day period without relabelling old Direct sessions.

## 5. Analytics quality

Fact: single GA script boundary; manual page_view with `send_page_view:false`; SPA pathname guard; Production-only environment gate; exactHTTPS host allowlist; Admin/API exclusion before history handlers; webdriver/QA/local owner opt-out exclusions. Live owner config: Page loadsON, browser-history pageviewsOFF, all7enhanced measurement categoriesON. Key events: `lead_created`, `whatsapp_click`, default`purchase`; form_submit/add_to_cart/begin_checkout are not in the3-row Key Events table. Do not treat form_submit as lead success.

Fact: full GA Pages table contains13Admin paths: zero current views versus prior Admin views (including/admin22,/dashboard39,/laptops36,/products28,/settings26). Prior engagement and pageview baselines are contaminated; current public-vs-prior all-site comparisons are not clean customer cohorts. This explains **part of views/engagement changes**, not a proven cause of Organic ranking decline. A fresh customer-only baseline is required.

Finding: `initializePublicAnalytics` overrides `page_location` with origin+pathname, deleting allUTMs; route guard repeats cleanpath. Recommendation P1: pass a narrow sanitized campaign allowlist at initial config while keeping URL/query/form/customer data redacted. Paid click-ID handling remains unverified; noPaidSearch rows observed. No measurementID change or account reconfiguration.

Duplicate network-level pageviews, consent acceptance loss by geography, browser cookie restrictions, adblock share and historical bot proportion: **Not available / Not verified**. Code tests support intended behavior but do not prove historical collection completeness. No fake leads, purchases or campaign clicks generated.

## 6. Homepage audit and cannibalization

Live title: **خرید مستقیم از دبی و امارات | دبی خرید**. Description: خرید مستقیم از فروشگاه‌های دبی و امارات، محاسبه برآورد قیمت با نرخ درهم و ثبت سفارش برای ارسال به ایران در دبی خرید. OneH1 visually separates “خرید مستقیم از دبی / و ارسال به ایران”. Initial copy covers product categories, ordering, Iran delivery, authenticity and lead calculator. H2s include enquiry, categories and stockLaptops; CTA connects calculator/request, WhatsApp and buying guide. Organization/WebSite schema; no Homepage FAQ schema (the long guide has visibleFAQ+FAQPage). DecorativeHeroalt empty is appropriate; product images have descriptivealts.

Finding: core transactional targeting is correct, Homepage concise(~274tokenizedwords excluding nav/footer, not anSEO qualityscore), guide has deeper informational intent. Claims “۱۰ تا۱۵روز”, “۱۰۰٪”, “+۵۰۰برند” are live copy, **not independently validated business guarantees**. Owner should confirm against actual policy before future content expansion. About/contact links are trust surfaces, not independent authority proof.

Live Google primary-query result displayed “دبی خرید: خرید مستقیم از دبی و امارات”, different from current HTML title. Its snippet uses Hero copy about quick delivery/categories rather than exactmeta. **Observed rewrite**, not recommendation to forceGoogletitle. Personalized Dubai results, one-time snapshot; GSC average8.8 is the aggregate ranking measure. No universal rank claim.

| Potential overlap | Evidence | Decision |
| --- | --- | --- |
| `/` vs `/buy-from-dubai` for خرید مستقیم از دبی | exactquery28d:1click10imp,10%CTR,pos8.8; onlyHomepage inPages table | no confirmed cannibalization; preserve canonical/intent split |
| brand vs category | both receivebrand/category impressions but no query+page intersection proving harmful swapping | Not verified; do notnoindex/canonicalize |
| store vs guide | Amazon guide/store and broad guide have different tasks; no harmful query split verified | maintain contextual links |
| laptopcollection vs model | lowobservedGSCexposure, collection1click6imp3mo,5530zero5imp | no evidenced consolidationneed |
| accessories vs product | accessoriesempty,noindex,omittedfromsitemap | no currentindexcompetition |

## 7. Technical crawl and indexing

**Fact:** the read-only crawl requested 61 URLs plus robots, sitemap and health endpoints: 55 HTTP 200, four HTTP 308, two HTTP 404, and zero observed 5xx. Seven initial transport failures succeeded on retry. A timeout is not a server 500. All 36 sitemap URLs returned 200. This is a bounded public crawl, not an authenticated crawl of every database record.

HTTP redirects to HTTPS; WWW redirects to apex; `/buy-from-dubai/` redirects to its slashless canonical. HTTP WWW takes two hops. No loop was observed. The Homepage UTM probe canonicalizes to clean apex. `/men?sort=price` returns 200 with `X-Robots-Tag: noindex, follow`. Utility, search and Admin routes have intentional noindex metadata. A root canonical with or without its trailing slash identifies the same origin.

The synthetic nonexistent route and `/contact` returned 404. `/contact` was an audit probe and was not found as an incoming broken link; no new page is justified. No 410 was observed. A complete historical inventory of soft 404s, 410s and server errors is **Not available / Not verified**. Follow-up checks cover the three remaining observed navigation targets in the verification addendum.

Robots disallows Admin/API/profile/payment/cart/login/tracking/wishlist while allowing required `_next` assets. Sitemap excludes Admin, search, utility, filter and empty accessory routes. No sitemap URL is orphaned within the captured SSR link graph. Incoming counts include header/footer navigation: they are **not** counts of contextual editorial links. Client-only routes, hidden records and pagination beyond the small live catalog limit coverage.

GSC indexing, as of Nov 27: **32 indexed, 31 not indexed**. Reported reasons: noindex 10; redirects 3; crawled, currently not indexed 14; discovered, currently not indexed 4. All 14 crawled examples are JS/CSS/woff2 assets, including old deployment-query resources and old WWW assets. They are not 14 rejected commercial HTML pages. Noindex and redirect exclusions can be correct. Alternate page with proper canonical shows 0. Counts for duplicate without canonical, soft 404, 404, robots-blocked and server-error categories were not individually verified; they are **Not available / Not verified**, not assumed zero. Follow-up inspected the buying guide and confirmed one real discovered/unindexed HTML page; the remaining examples still require inspection.

GSC sitemap: submitted Oct 31, last read Nov 30, **Success, 36 discovered pages**. Current XML also contains 36 URLs, superseding older 35-URL documentation. Discovered count is not indexed count. Breadcrumb summary shows two valid and zero invalid items; that does not prove processing of every current URL. Both mobile and desktop field CWV reports show **No data**. No indexing request was submitted.

## 8. Public inventory, thin content and internal linking

The complete 36-URL inventory is [public-page-inventory.csv](audit-2026-12-02/public-page-inventory.csv), with status, title, description, canonical, H1, approximate main-text word count and incoming-page count. Word counts exclude scripts/nav/header/footer but include the head title and interface text. They are triage aids, not Google quality scores.

| Page group | Editorial finding | Index/content recommendation |
| --- | --- | --- |
| Buying guide, stock checklist, shoe sizing | Substantive task-oriented guidance; approximately 1,770 / 918 / 584 tokenized words | Keep indexed; update only verified costs, policy and examples |
| Store guides, Nike, Shein | Store selection and ordering answers; roughly 450–571 words | Keep distinct intent and contextual commercial links |
| About, Brands, ALDO, Michael Kors | Useful factual content but limited depth | Improve real policies/entity facts; do not invent trust badges or partnership |
| Electronics, Watches, Bags, Beauty, Clothing, Kids | Thin SSR category text: approximately 59 / 60 / 71 / 64 / 55 / 64 words | Review inventory plus query evidence; add genuinely useful selection/ordering help before deciding noindex |
| Mobile, Men, Women | Client catalog dependence; metadata and exact counts in inventory | Improve semantic crawl paths and real catalog content, subject to regression QA |
| Four Product detail pages | Specific descriptions, variants, prices and images; roughly 243–280 words | Preserve legitimate offers; no mass rewrite based on length |
| Five Laptop detail pages | Factual specification-driven pages; roughly 180–198 words | Add verified model/condition details when useful; no fabricated demand |
| Empty accessory catalog and subcategories | Already noindex, follow and omitted from sitemap | Keep current behavior until legitimate public offers exist |
| Search/account/cart/payment/tracking | Utility, intentionally excluded from search | Retain noindex; do not use as commercial landing pages |

`/watches` already has four clicks and 31 impressions in the current 28-day window: blanket noindex would discard measured visibility. The shoe page has 116 impressions and five clicks, with real selection guidance. Short text alone does not establish a soft 404 or justify consolidation. No mass noindex/canonical change was made.

Observed SSR paths include Homepage→buying guide/categories/stock; guides→stores/commercial pages; shoes→Nike/Adidas/Namshi/sizing; stock checklist→collection; and conditional Laptop/accessory compatibility paths. No fake accessory was created to force a positive link. Some client fashion grids use clickable `div` cards rather than semantic product anchors. **Risk/P1 follow-up:** client product discovery can be weaker than a server-rendered link even when detail URLs are in sitemap. Implementing a fix needs catalog, wishlist and keyboard regression QA; it was not bundled into the attribution change.

## 9. Content opportunities

Actual query evidence supports improving existing Amazon ordering answers, shoe-fit/code matching, Temu UAE explanations, Shein ordering and brand source verification. Examples: “خرید از دبی” has 92 impressions, “دبی کتونی” 34, “سایت دبی کتونی” 17, and “تمو امارات” 20 with zero clicks. These are observed impressions, not search-volume estimates.

The current buying guide already explains cost components and sizing uncertainty. Add owner-verified examples and restrictions rather than duplicate generic Dubai articles. Category depth must follow legitimate inventory and actual service scope. Claims about lead time, authenticity and supported brands need owner validation before expansion. A judgment that text sounds generic is not proof it was AI generated.

There is no verified material demand for charger, RAM, SSD, dock or model-specific Dell/HP keywords in the returned GSC query sample. Do not manufacture volumes or launch doorway pages. Prioritize existing store/category answers before new broad pages that could compete with Homepage.

## 10. Live competitors, SERPs and backlinks

Google UI was inspected on Dec 2 using Persian locale and the signed-in Dubai account. Results are personalized and location-dependent. Primary-query visible organic competitors included [Malltina](https://malltina.com/asia/uae), [Iranicard](https://www.iranicard.ir/payments/shopping/emirates/) and [AzDubai](https://azdubai.ir/). DubaiKharid also appeared and was cited in the AI overview. Laptop-stock results included Stokala, Technolife, Stokelapstore, Avvalstock and GSM Laptop. Footwear results mixed shopping services, official Nike/Adidas and buying guides; DubaiKharid's shoe page was an AI citation.

| Competitor | Directly observed gap | Limits |
| --- | --- | --- |
| Malltina UAE | UAE/Amazon title, extensive category navigation, product search and transactional ordering intent | DA/DR, backlink quality, full schema and CWV not measured |
| Iranicard UAE | Exact UAE/Dubai H1, calculator, ordering limitations, explicit delivery/cost explanations and store links | Its 3–4 working-week delivery statement is its claim, not a verified DubaiKharid policy |
| AzDubai | Many store/brand landing paths, categories and ordering CTAs | Broader navigation observed; freshness, authority and speed not independently quantified |
| Laptop-stock collections | Actual SERP favors inventory/category intent alongside buying guidance | No invented catalog counts, ranking volumes or authority scores |

These observations support deeper useful catalog navigation and verified ordering answers, not copying competitor claims. Full competitor CWV, schema validation, backlink comparison, content freshness and rich-result/sitelink comparison are **Not available / Not verified**. Other requested query-specific Google SERPs were not individually captured. Search-tool results were not labelled as Google first-page ranks.

GSC Links reports **0 external links**, with no top-domain or anchor data. This means zero links in that report's coverage, not proof that the entire web has zero links or referring domains. Current Ahrefs/Semrush data was unavailable. Follow/nofollow, new/lost, spam, high-value links and DA/DR are **Not verified**. Existing repository research is historical context, not fresh metrics. GSC internal links total 249; Home/Bags/Men 35 each, Brands/Stock/Women 34 each, About 31, Sports 5, Beauty/Clothing 2 each. No outreach, link purchase or disavow was performed.

## 11. Performance and images

Official Lighthouse CLI ran 12 navigation audits: six page types, mobile and desktop. These are throttled lab results, not field measurements. Full numeric results are in [lighthouse-baseline.csv](audit-2026-12-02/lighthouse-baseline.csv). **INP is Not available**: navigation TBT is not INP. GSC field CWV has no data.

| Page | Mobile/desktop performance | Mobile/desktop LCP | Mobile/desktop CLS | Mobile/desktop FCP | Mobile/desktop Speed Index |
| --- | --- | --- | --- | --- | --- |
| Homepage | 89 / 97 | 3.6s / 1.2s | .002 / .001 | 1.3s / .7s | 3.6s / 1.0s |
| Buying guide | 99 / 100 | 2.0s / .7s | 0 / 0 | 1.2s / .5s | 1.4s / .6s |
| Shoes category | 80 / 92 | 1.7s / 1.4s | .439 / .121 | 1.2s / .6s | 2.2s / 1.0s |
| Product | 96 / 100 | 2.7s / .5s | 0 / 0 | 1.2s / .5s | 1.9s / .8s |
| Laptop | 94 / 100 | 3.0s / .5s | 0 / 0 | 1.2s / .4s | 1.7s / .6s |
| Accessories | 100 / 100 | 1.7s / .7s | 0 / 0 | 1.2s / .5s | 1.5s / .6s |

Root document response audits were approximately 50–120ms; these are warm sample responses, not aggregate TTFB or an SLA. TBT was 0–30ms. Raw trace Homepage LCP components were TTFB228ms, load delay1113ms, load329ms and render527ms. Trace components differ from Lighthouse's simulated 3.6s LCP; do not add incompatible metrics. The LCP image is discoverable in initial HTML, eager and high priority. No large JS blocking regression was proved. Fonts and third parties remain investigation dimensions, not demonstrated ranking causes.

The shoe category has a confirmed lab layout shift in the grid section. Client brand/product loading changes geometry; Lighthouse also associates an unsized Footer logo, but that association does **not** establish the root cause of the above-fold shift. Reproduce the trace and stabilize the actual changing region before editing shared layout. The previous Homepage paint-delay item remains **MONITOR — unresolved lab variance; no proven code regression**. One run does not justify replacing Hero assets.

Image findings: Hero uses Next/Image, preload/high priority and `sizes=100vw`; its empty alt is appropriate for decoration. The sampled mobile image is 750px, q90, about61KB. Product/model images have descriptive alts. Several catalog/brand images are raw `img` without responsive sources/explicit dimensions. Footer logo is 988×390, displayed about132×52, about63KB. Some brand sources are up to5000px but displayed at tens of pixels. These are measured delivery opportunities; Lighthouse byte savings are estimates, not measured traffic gains. Preserve real covers, color galleries and branding. No Blob or image mutation was made.

Lighthouse SEO was100 except intentional-noindex Accessories92. Do not remove valid noindex to chase100. Accessibility was90–97 in this sample. Full accessibility remediation is outside this narrow tracking fix.

## 12. Structured data and commerce

All sitemap HTML JSON-LD parsed without an invalid-JSON result. Observed types: Organization and WebSite globally, nested SearchAction; BreadcrumbList on guide/store/brand/Product/Laptop routes; FAQPage on the buying guide; WebPage on guides; AboutPage on About; Product with nested Offer on Product and Laptop detail pages. ItemList, Article and Store are not universal; absence alone is not a defect. FAQ markup does not guarantee Google FAQ rich results.

The sampled ALDO Cassey Offer has IRR128,000,000, equal to12,800,000 Toman, InStock, real image/brand and apex URL. Product/Laptop schemas use public pricing paths. No fake aggregate rating/review was added. JSON parsing and code review are not complete Google Rich Results validation or an exhaustive variant eligibility test: those remain **Not verified**.

Commerce code and existing tests cover authoritative pricing, stock-aware cart, color/size selection, facet noindex and pagination policy. Hidden records are excluded publicly. Discontinued-product410/redirect behavior needs a legitimate case; no speculative lifecycle change was made. Current sitemap contains four Product URLs and five Laptop model URLs. No Product, price, variant, stock, gallery or Telegram state was changed.

## 13. Laptop and AI/LLM discoverability

Stock collection and model pages have canonical apex URLs, factual specifications and the buying checklist. Compatibility links depend on real available accessories. Current accessory pages are empty and intentionally noindex; first legitimate offers are the trigger for checking sitemap, indexability and bidirectional compatibility. Migration31 is already the baseline; this audit runs none.

Observed demand is limited: “خرید لپ تاپ استوک از دبی” has one impression at position23; the5530 page has five three-month impressions; HP model page three. These numbers do not justify a high-volume model/accessory campaign. Preserve accurate names, condition, real stock, cover, public Toman price and model facts.

For AI discoverability, current positives are factual server-authored guides, clear Brand/entity relationships, source-specific ordering facts, cost uncertainty, About/contact paths, Product facts and breadcrumbs. GSC's16AI impressions and the observed Google citations are real but limited visibility. Independent citations and cross-engine ChatGPT/Perplexity/Gemini coverage are **Not verified**. No fake FAQs, citations or `llms.txt` ranking promise was introduced.

## 14. Regression timeline and causal assessment

| Date | Observed change | Assessment |
| --- | --- | --- |
| Oct19 | Analytics isolation, multi-store content and Laptop apex-host fix | Predates the recent decline; historical Admin data affects comparisons |
| Oct20 | Clarity, IndexNow, image/paint preload and buying/shoe/stock guidance | Current crawl/schema healthy; no confirmed negative regression |
| Oct21 | Mobile RTL cost-table fix | No evidence of connection to recent Organic decline |
| Oct23–25 | Adidas, resources and documentation | No verified negative indexing event |
| Oct31 | SEO closeout documentation, sitemap registration | Current sitemap Success36; not a confirmed cause |
| Nov13–15 | Accessories release, migration31; current Production deployedNov15 | Temporal association with later visibility drop; causation unproved |
| Nov3–16→Nov17–30 | GSC impressions613→147, clicks39→14, position10→21.6 | Confirmed recent visibility decline |
| Nov4–17→Nov18–Dec1 | GA Organic sessions38→16 | Confirms direction, with different date/metric semantics |
| Dec2 audit | Healthy live routes/canonical/robots; Homepage mobile LCP3.6s | No evidence of a current P0 crawl outage |

**Confirmed measurement problems:** prior Admin contamination and code-level UTM deletion. **Confirmed search-loss mechanism:** fewer recent impressions and worse aggregate position, especially Homepage. **Likely driver, low confidence:** visibility/query-mix changes, rather than a sitewide deindexing event. **Possible contributors:** competitive/AI SERP changes, small samples, catalog depth, a Nov15 release interaction, and lost campaign attribution for GA only. **Not proven:** algorithm update, manual penalty, migration failure, duplicate canonical, deindexing or Homepage paint regression. Manual Actions was not independently exported, so no “penalty-free” assurance is made. There is no single demonstrated root cause yet.

## 15. SEO scorecard

These are transparent internal audit judgments, not Google ranking scores. Four checks per area are scored0(fail),1(partial),2(verified pass). Unknown checks are unscored; no estimated authority score or overall synthetic score is supplied.

| Area | Score and coverage | Checks / limitations |
| --- | --- | --- |
| Technical |7/8 =87.5 | HTTPS/host2, robots2, sitemap2, bounded crawl graph1 |
| On-page |7/8 =87.5 | Core title/H1 2, canonical2, metadata2, thin collections1 |
| Content |5/8 =62.5 | Guide intent2, catalog depth1, trust evidence1, query coverage1 |
| Performance |6/8 =75 | Desktop2, mobile LCP1, category CLS1, blocking2; INP unknown |
| Indexing |6/8 =75 | Sitemap2, intentional exclusions2, indexed Homepage2, discovered/unindexed buying guide0 |
| Internal linking |5/8 =62.5 | Navigation2, contextual links1, breadcrumbs1, client Product paths1 |
| Analytics, baseline |6/8 =75 | Environment2, SPA/owner config2, attribution0, conversion code/config2 |
| Authority |Not available / Not verified | GSC external0 does not establish web-wide authority |
| AI discoverability |5/6 =83.3;3checks | Factual answers2, crawl/schema2, limited observed citations1; cross-engine coverage unknown |

Content scores are editorial judgments. Lighthouse SEO100 is a separate automated test and cannot be compared as the same score.

## 16. Implementation decisions

No P0 is confirmed. One low-risk P1 candidate is justified: pass sanitized initial campaign fields to GA4 while retaining redacted page URLs and existing Admin/Preview/privacy guards. P1 follow-up investigations are category CLS and semantic/SSR product discovery. P2 is query-backed useful content and real catalog depth. P3 is independent authority with separate owner approval.

Not implemented: Homepage content/Hero redesign, canonical/noindex rewrites, blanket empty-category exclusions, fake Products, pricing or inventory changes, analytics measurement ID/account changes, Clarity/Bing/GSC changes, manual IndexNow submissions, Telegram, schema ratings, migrations, seeds or Production deployment. User's untracked image directory is preserved.

## 17. 30-day plan

1. Days1–7: review candidate tests and Preview; authorize Production separately if desired. Review the captured AI-source segment, inspect GSC's four discovered URLs and read unwanted-referral/internal-filter settings. Reproduce the shoe CLS trace.
2. Weekly: compare GSC7/14/28 windows and Homepage query/page cohorts. Compare Google Organic landing cohorts, Direct share and actual persisted leads using privacy-safe aggregate reconciliation. Do not generate fake activity.
3. Days8–14: improve existing Amazon, Temu and shoe-fit answers only where evidence supports it. Verify lead-time, costs and authenticity claims with owner.
4. Days15–30: publish only legitimate stock/accessories. Verify canonical, schema, sitemap and compatibility on the first real offer. Measure after recrawl without promising a ranking increase.

Next review: **9December2026**. Review weekly for four weeks, then monthly if stable. Track absolute counts beside percentages. No automation or Production write is created by this recommendation.

## 18. 90-day plan

Month1: measurement coherence and real catalog quality. Month2: query-backed store/brand/fit/spec updates and contextual commercial links. Month3: qualify source-worthy assets and seek owner approval before editorial outreach. Off-page outreach remains **DEFERRED BY OWNER**. Do not promise DA, rankings, traffic, leads or revenue. Measure qualified clicks, successful leads, real orders, brand/nonbrand visibility and attributable AI referrals.

## 19. Verification addendum

Initial report was created before the candidate application change. Actual implementation, test results, Preview URL and final no-change checks follow after execution; a pending check is never marked PASS.

### Candidate implementation and local checks

Implemented change: only `src/lib/analyticsPolicy.js` and `src/lib/analytics.js` change runtime behavior. Initial GA configuration now receives `campaign_source`, `campaign_medium`, `campaign_name`, `campaign_id` from `utm_source`, `utm_medium`, `utm_campaign`, `utm_id`. Values must be single, bounded public identifiers; duplicate, oversized, email/URL/free-text and phone-shaped values are rejected. `utm_term`, `utm_content` and ad click IDs remain excluded by the privacy policy. Campaigns using spaces or long numeric IDs require a deliberate follow-up policy review; this conservative fix does not claim to preserve every arbitrary UTM value.

Page URLs remain query-free; referrer remains origin-only. Campaign fields are set once at initialization, not rewritten by internal navigation. Production host/environment, Admin/API, webdriver and owner opt-out guards remain unchanged. No live GA event was sent to test this logic. This follows Google's documented [GA4 campaign configuration fields](https://developers.google.com/analytics/devguides/collection/ga4/reference/config).

Local full suite:722 tests,713 pass,9 environment-dependent skips,0 fail. ESLint:0 errors,48 existing warnings. Prisma validate and generate pass with a non-network placeholder URL. Explicit TypeScript check passes using the repository's mixed JS/TS configuration (`allowJs`, no JS type-checking); the first strict isolated invocation rejected the existing JS `env` import, so it is not claimed as a strict whole-project TS pass. Next production webpack build passes, including its integrated TypeScript stage, against the verified isolated Preview database with default read-only enforcement. No schema or migration file changed.

Read-only follow-up: `/best-sellers`, `/sale`, `/other-products` all200. `/indexnow.txt`200,32-byte hexadecimal key; no submit request issued. Both health endpoints remain200.

## 20. Focused Homepage root-cause closeout

This follow-up supersedes earlier provisional cannibalization/index-inspection limits. It does not replace the dated aggregate snapshots above.

### Confirmed Homepage query comparison

GSC Web, **Nov3–30 vs Oct6–Nov2**, exact page filter `https://dubaikharid.shop/`. The values below are Homepage-only, not sitewide query totals. Full16 reported query rows are in [gsc-home-28d-queries.csv](audit-2026-12-02/gsc-home-28d-queries.csv).

| Query | Clicks current / prior | Impressions current / prior | CTR current / prior | CTR change | Avg position current / prior | Position change |
| --- | --- | --- | --- | --- | --- | --- |
| خرید مستقیم از دبی |1 /4 |10 /21 |10% /19% |−9 percentage points |8.8 /7.1 |+1.7, worse |
| خرید از دبی |2 /3 |83 /64 |2.4% /4.7% |−2.3 percentage points |24.7 /22.3 |+2.5, worse |
| سفارش از دبی |0 /1 |0 /1 |N/A /100% |Not comparable: no current impressions |N/A /4.0 |Not comparable |
| خرید از امارات |2 /0 |3 /0 |66.7% /N/A |Not comparable: no prior impressions |14.0 /N/A |Not comparable |

GSC renders0CTR/position for an empty period; those raw fields remain in the CSV. A zero-impression period is **not rank0** and does not support a numerical ranking gain/loss. The apparent100% prior CTR for “سفارش از دبی” is one click out of one impression, not a stable benchmark.

**What actually dropped:** Homepage total clicks29→17 (−41.38%), impressions291→223 (−23.37%), CTR10.0→7.6% and average position10.1→15.5. The primary query lost both impressions and CTR, with a modest average-position decline. The broader “خرید از دبی” gained19impressions but lost one click as CTR nearly halved and position worsened. UAE gained two clicks from a tiny new exposure sample. The four requested queries net8→5clicks. All visible Homepage query rows total9→6clicks, while Homepage totals29→17: most of the aggregate decline cannot be allocated to named queries because GSC suppresses query detail. Do not claim these four terms explain all12lost clicks.

**Shorter-window confirmation, derived from the complete Homepage daily export:** Nov3–16 has16clicks/197impressions (8.12% CTR); Nov17–30 has1click/26impressions (3.85% CTR). This confirms a sharper recent visibility loss than the28-day summary alone. It is not merely an Analytics attribution artifact.

### Cause classification

| Candidate explanation | Evidence | Conclusion |
| --- | --- | --- |
| Ranking loss | Homepage aggregate position worsens; same primary/broad queries worsen1.7/2.5positions | Confirmed ranking deterioration in the reported sample; not a complete explanation for all suppressed queries |
| Impression loss | Homepage291→223 over28d;197→26 over matched14d windows | Confirmed visibility loss; especially severe in the recent fortnight |
| CTR loss | Homepage10→7.6%; broad query4.7→2.4% despite more impressions | Confirmed additional click-loss mechanism; no experiment isolates whether ranking, snippet or SERP features caused it |
| Cannibalization by buying guide | Guide0clicks/0impressions in both28-day periods; Google says not indexed | No evidence of guide stealing Homepage search traffic in these windows |
| Homepage indexing/canonical fault | URL Inspection: indexed, fetch successful, indexing allowed, user canonical apex, Google canonical inspected apex URL | Not supported as a current cause; historical transient faults cannot be ruled out without historical server/index evidence |
| SERP intent change / AI displacement | Current personalized results mix transactional services and guides; AI overview is present | Possible; no matched historical SERP snapshot proves a change |
| Competitor gains | Real competitors appear today, but no historical rank-share dataset | Unverified as the cause; presence alone is not measured gain |
| Single dominant underlying cause | Anonymous query gap, small samples, absent historical SERP/log evidence | Insufficient evidence to name one definitive root cause |

The defensible conclusion is **combined impression/visibility loss and lower CTR, accompanied by ranking deterioration**. There is no demonstrated reason to consolidate the guide into Homepage, change Homepage canonical, rewrite its H1/title broadly or roll back Production.

### Homepage versus `/buy-from-dubai`

The exact guide page filter returned0clicks/0impressions for both periods and no query rows. URL Inspection confirms **“Discovered – currently not indexed”**, sitemap discovery present, last crawlN/A and canonicalN/A in Google's index data. Live HTML separately returns200 with an apex self-canonical and useful server-rendered text. This is a real **P1 discovery/indexing follow-up**, distinct from a Homepage canonical failure.

In the observed window there is no reported query overlap to allocate between Homepage and guide, and no evidence of real cannibalization. That does not promise the two pages can never overlap after the guide is indexed. Preserve their commercial/informational intent split; inspect crawl/discovery and request indexing only in a separately authorized owner workflow. No indexing request was submitted during this audit.

### Decline onset versus actual Production deployments

[Homepage daily export](audit-2026-12-02/gsc-home-daily.csv) shows20/16/23/13impressions on Nov9/10/11/12, then2/3/1 on Nov13/14/15. The first sharp sustained break is therefore visible **around Nov13**, before the current release was deployed Nov15 at12:30Dubai. Weekly totals: Nov2–8=13clicks/135impressions; Nov9–15=5/78; Nov16–22=1/11; Nov23–29=1/14. There is no claim of a formal statistical change-point test.

Vercel's deployment history shows prior Production `abfc974f` created Oct25 at02:33Dubai, followed by current `6f5fffdd` on Nov15. Nov13/14 accessory Git work and failed/ready Preview deployments are not Production releases. Available history has no Production deployment between those two releases. Creation timestamps do not independently prove exact alias-promotion time, but they place the current deployment after the visible onset.

The direct Homepage page/Hero/content/metadata files, shared SEO helper, robots and Analytics files are unchanged between those Production SHAs. Relevant shared changes are three small Header/ProductSlider/Wishlist updates plus sitemap accessory eligibility. All four together are12insertions/5deletions. The broader release adds accessory commerce and migration31; chronology alone does not prove a ranking effect. Analytics attribution code last changed Oct19 before both28-day comparison windows. Current UTM fix is candidate-only and cannot explain historical Production changes.

**Confirmed:** the decline predates Nov15's current deployment. **Likely:** the observed impression/position mix reflects reduced search visibility. **Possible:** external SERP/competition changes, low sample variance, crawl prioritization or an unobserved transient issue. **Unverified:** algorithm update, penalty, competitor traffic gain, and a causal link to any release. There is not enough evidence for rollback or a broad Homepage rewrite.

## 21. AI traffic closeout: why9→0 remains unresolved

The source-filtered reports verify ChatGPT current0sessions/0activeusers/0views versus prior9sessions/8activeusers/19views. Prior landing sessions were buying guide5 and Homepage4. Engagement77.78%, seven engaged sessions,0keyevents and0recorded revenue. Prior views: Homepage10, guide7, Beauty1, Mobile1. These are actual GA cohort numbers, not estimates from total events.

**Confirmed:** GA has no identifiable `chatgpt.com / ai-assistant` session in the current window. **Not confirmed:** that actual AI exposure, citations or human visits globally fell to zero. Direct85sessions remains Direct; none is relabelled AI.

The reason for9→0 is **insufficiently evidenced**. Fewer real ChatGPT referrals, referrer suppression, campaign loss or collection/privacy exclusions are possible. Existing UTM stripping is a confirmed attribution weakness, but that code was already present in both windows, so it is not a newly introduced regression demonstrated to explain this change. Historical raw collection requests and the account's referral-exclusion change history were unavailable. A large Direct increase does not prove the missing9sessions moved there. No retrospective AI allocation or conversion estimate is made.

## 22. Exact shoe-page CLS diagnosis

The official Lighthouse trace reproduced **CLS0.4387948410**. The largest shifting node is:

`section.Men-module__DRnOqG__gridSection`

Source: `src/app/men/page.js` inside `MenContent`, reused by `/sports-shoes`. At the single shift, the grid's visible rectangle changes from `[12,388,388,255]` to `[12,439,388,384]`; it moves down51CSSpx. The loading text and the previously visible guidance heading leave their old visible rectangles as the catalog expands.

**Confirmed trigger:** the initial client catalog request starts at1636ms, finishes its response body at2076ms, and the layout shift occurs at2094ms after navigation—about18ms later. One `usePublicCatalog` state update inserts the ALDO/MichaelKors brand rows into the previously empty `.brandList` above the mobile grid and replaces `.noProducts` (“در حال دریافت محصولات...”) with the real `.grid`. The mobile column layout has no reserved brand/result geometry. The before/after filmstrip shows exactly this transition. Product images are still blank immediately after the shift; their eventual image decoding is not the trigger for this recorded shift.

The Footer logo warning is an independent unsized-image concern below the viewport; it is **not the demonstrated trigger of this0.439 shift**. Do not patch the Footer and claim this issue fixed.

Evidence: [trace summary](audit-2026-12-02/shoe-cls-trace-summary.json), [before](audit-2026-12-02/cls-before.jpg), [after](audit-2026-12-02/cls-after.jpg). Full trace/devtools log retained outside Git. Recommended first visual fix: stabilize the real brand-filter/result loading transition, preferably with a consistent initial catalog/geometry, and validate populated/empty/error/filter states at320–430px before release. No arbitrary tall spacer or broad Homepage redesign was introduced. This diagnosis is not proof that CLS caused the Homepage search decline.

## 23. Final priority queue

| Priority | Action | State / success condition |
| --- | --- | --- |
| P0 | No current confirmed outage; preserve healthy host/canonical and monitor health/indexing | No emergency deploy or rollback justified |
| P1 | Review/test the narrow campaign-attribution candidate | Candidate only; privacy guards intact; Production needs separate approval |
| P1 | Fix shoe catalog's measured brand/result loading shift | Exact trigger diagnosed; isolated visual patch and populated/empty/error mobile QA required |
| P1 | Follow up buying guide discovery/indexing |200/self-canonical/SSR present; inspect crawl/discovery, owner-authorized indexing workflow; do not consolidate |
| P1 | Monitor Homepage query/page/device/country cohorts and compare public-only GA baselines | Distinguish impression/rank/CTR changes; no fabricated cause |
| P2 | Improve real store/category answers and semantic Product links with regression QA | Based on observed Amazon/shoe/Temu demand and legitimate stock |
| P2 | Verify owner service guarantees and reconcile real lead totals privately | No fake lead or broad Analytics account change |
| P3 | Independent authority/backlink research and editorial work | Outreach remains DEFERRED BY OWNER; no outreach or link purchase in this task |

Do not change Homepage H1/title/content wholesale, canonical, empty-category index policy, pricing, real inventory, Telegram, GA measurement ID or Production deployment on the current evidence.

## 24. Final Preview, safety and handoff

**Reviewed Preview:** https://dubaikharid-ab72qphwg-rezamaleki05s-projects.vercel.app

- Deployment:`dpl_A9aPpPcjv7weA5EeU6EgnhEfBd5w`, READY, non-Production target.
- Exact reviewed commit:`2c51ceaf98aec3d8fad790aca0961df1cbd71b58`, branch`codex/seo-recovery-audit-v1`. Subsequent closeout documentation does not alter the two runtime files or test behavior.
- Existing isolated Neon branch was verified separately:31 migrations,2 Products,2 Laptops. Preview connection enforces `default_transaction_read_only=on`; no Preview or Production data writes were needed.
- Only five new environment entries were created, scoped exclusively to this Preview branch: database/direct URL, two fresh Preview session secrets and `TELEGRAM_ALLOW_SEND=false`. Production environment entries were not changed. No Production database credential was substituted for Preview.
- The initial branch build failed before its branch-scoped database variables existed; the reviewed build after configuration is READY. This was a Preview-only failure.

Read-only Preview smoke: Home, buying guide, shoe catalog, stock catalog, accessories, Admin login, robots and sitemap all200; health/readiness both200; unauthenticated Admin Products API401; synthetic missing page404. All inspected Preview responses carry noindex headers. Preview robots disallows all and its sitemap is intentionally empty; Production still has36 sitemap URLs. Sample canonical tags remain apex. No GA script is loaded on Preview.

Visual inspection: Homepage390px/mobile and1440px/desktop, buying guide390px/mobile and768px/tablet, shoe catalog320px/narrow mobile. No page-level horizontal overflow was measured in those states. Screenshot review found normal typography/layout; Preview shoe catalog is empty, so it is not claimed as a populated-catalog CLS fix. Production's populated trace remains the CLS evidence. Temporary viewport override was reset. No lead submission, checkout payment, Admin save, upload, Telegram send or fake activity was used.

Local validation: full722tests,713pass,9guarded environment skips,0fail; final focused SEO/analytics suite32pass/1local-HTTP-onlyskip/0fail. ESLint0errors/48existingwarnings; Prisma validate/generate pass; explicit mixed JS/TS check pass; Next production webpack build including integrated TypeScript pass. Existing business-flow tests passed; authenticated Admin CRUD, payment completion and mutating end-to-end order flows were **not exercised** in this read-only task. No claim of a newly completed full transactional browser regression is made.

Final Production verification: alias remains`dpl_Ca3mgskq48CxDVLptcn94UVGHyyd`, READY, SHA`6f5fffddcd5826991efeb53d548acf8b4800485c`. Both health endpoints200. Explicit READ ONLY transaction:neondb,31applied,0failed. Node client transport reports TLS encrypted=true and authorized=true. PostgreSQL's backend `pg_stat_ssl` flag was false on this connection; it is not used to negate the directly verified client transport TLS. Latest migration finished Nov15 at08:27:24UTC/12:27:24Dubai, after the observed Nov13 decline onset. No migration was run by this audit.

`origin/main` independently confirmed unchanged at`9422d4f8ee004da3c5f2b45b34ceb264a8b032a4`. No Production deploy/promotion, code/config/data write, seed, Telegram request, IndexNow submission, Search Console indexing request, Analytics account setting change, outreach or backlink purchase was performed. Tracked audit changes are committed on the isolated branch; pre-existing untracked`generated_images/` remains intact. Temporary connection material is removed after use; credentials and raw account snapshots are not committed.

**Handoff:** audit complete with explicit evidence limits. Candidate UTM attribution fix remains Preview-only. Homepage's recent loss is confirmed, its definitive external/technical root cause is not. First follow-ups are the diagnosed catalog loading CLS, guide discovery/indexing and fresh clean measurement; broad Homepage rewriting and Production rollout remain unjustified without separate review.
