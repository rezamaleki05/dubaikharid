# Unified pricing and discounts

Status: implementation and isolated QA complete with documented limits; final protected Preview READY. Recommendation: CONDITIONAL GO for a separately approved controlled rollout; NOT deployed to Production.
Branch: codex/unified-pricing-discount-system-v1.
Verified Production baseline: 4f267e79aace472bbdfbd24bdc4e54d770dff400, READY deployment dpl_FsWwczvHT29hRgSusWcEKs983Efc. This includes the previous out-of-stock feature and a newer Amazon store introduction. Feature branch starts at this exact commit. Existing untracked generated_images/ is preserved.

## Existing architecture (before implementation)

Product stores original priceAed Decimal(12,2) or priceToman Decimal(18,0), supplyMode, hasDiscount and integer discountPercent. ProductVariant overrides each price, percentage and weight; default variants represent simple products. Accessories are Products + LaptopAccessoryProfile + typed ProductVariant offers, compatibility and inventory, not a separate money model. ProductInventory stock/reserved and durable ProductInventoryReservation/Movement handle local stock. Physical Laptop stores independently sellable priceToman and separate purchasePriceAed/extraCostsAed; LaptopModel is catalog/compatibility identity with no sellable price. Model pages group physical devices. WarehouseItem is a legacy inventory projection with its own Float price/discount columns and links to Product; current authoritative Product checkout uses ProductVariant. PurchaseRequest quotes and existing payments have their own confirmation/price-lock lifecycle.

### Price entry/storage/flow map

- Product create/edit: AdminProductConfigurator -> configuration API -> adminProductConfigurationDomain/Service -> adminProducts validator. Older protected Product CRUD remains supported.
- Variant pricing: productVariantDomain -> adminProductVariantService, or atomic configuration transaction. Accessory offer form -> laptopAccessoryDomain/Service -> same ProductVariant prices.
- Laptop: admin/laptops -> laptopForm + adminLaptops -> protected Laptop API; original selling price distinct from procurement and extra costs.
- Price resolution: productSupplyPricingDomain.resolveProductVariantPriceFromData -> pricing.calculateProductPricing; server productSupplyPricingService supplies authoritative records/settings. Legacy local percentages already use BigInt; AED path uses floating multiplication.
- Price reads/SSR: publicCatalog (cards, detail, category, brand, store, sale, search, Homepage sliders); publicSeoData (Product JSON-LD/metadata); publicAccessories; publicLaptopSeo/laptopSeoDomain (model group prices/schema); publicRecommendations.
- Client display: ProductSlider, ProductClient, AccessoryCard/Detail, LaptopModelUnits, search/catalog pages, CartContext, WishlistContext. ProductClient legacy fallback discounts the shipping-inclusive total, unlike authoritative variant pricing: confirmed duplication/inconsistency.
- Cart: /api/cart/resolve -> productCartService/domain and a separate physical-Laptop branch. Client collection prices are hints; resolve response controls checkout eligibility.
- Checkout: publicOrders -> authoritative product resolver -> snapshot builder; local inventory path productVariantOrderTransactionService, Serializable retries and conditional reservation. Laptop path validates AVAILABLE/unreserved/nonarchived, then creates customer/order and conditionally reserves inside Serializable. Existing idempotency preserved.
- New Product orders snapshot original base, integer discount percent and final Toman but lack exact-policy/schedule/exchange/fees snapshot. Physical Laptop orders only snapshot the effective legacy price. Historical records are never repriced.
- Payments: manualPayments/paymentConfirmation use created Order/Payment amounts and reservation state, not fresh catalog prices. Preserve this lock. Financial/adminOrders reads stored OrderItems/Payments; current Laptop Admin margin preview is current selling price minus procurement/extra costs and is not historical profit accounting.
- PurchaseRequest pricing uses pricing.resolvePurchaseRequestPricing and a manually confirmed finalToman override. Keep existing semantics; no catalog discount stacking.
- No functional coupon/promotion-code model/service found. References in educational content are not implemented coupons. Do not invent coupon stacking.
- Settings: aed_toman_rate, commissionPercent, shipping_cost_per_kg, minWeightClass, roundingMethod. calculateProductPricing applies price + percentage commission + billableWeight * shipping then Math.round(Toman). Weight ceil/floor/round with minimum preserved. Existing timezone Setting is supported (default Asia/Tehran); discount inputs must identify the selected business timezone and store UTC.
- Caching: React cache is request memoization in publicLaptopSeo/publicAccessories/publicSeoData. Database pricing remains request-time; existing publicCatalogRevalidation globally invalidates many routes after writes. New schedule correctness must use server time without Cron dependence. AED Cron updates its existing five rate/status settings hourly; no new scheduled job required.
- Telegram delivery/outbox and IndexNow are independent side effects on existing Admin writes; isolated QA must disable all external sends. No Production writes authorized.

## Confirmed root causes / design decisions

1. No exact retailer-price persistence: 499 AED with advertised81% becomes94.81 instead of exact99. Need a distinct authoritative mode.
2. Duplicate public display calculations and accessory/Laptop original-price reads bypass unified resolution. Shipping must be computed independently for original/effective purchase costs.
3. No physical-device promotions/schedules or full immutable discount calculation snapshot.
4. Variant null percentage means inherit;0 disables inherited legacy discount. Preserve this when new policy is null.
5. Add nullable discountPolicy JSON to Product/ProductVariant/Laptop, reusing existing original-price columns; add nullable pricingSnapshot JSON to OrderItem. Typed runtime validation versions the document; decimals stored as strings. No existing data conversion/backfill. Null policy preserves legacy logic. Explicit NORMAL disables discount. INHERIT allowed only on variants. Exact-policy inheritance with a different original price requires an explicit variant mode rather than silently inheriting an incompatible amount.
6. Discount engine uses integer rational arithmetic and currency precision; displayed percentage never determines an exact price. Newly scheduled external offers past their end are blocked pending source-price review, rather than silently accepting unverified costs. Local expired discounts restore original selling price.
7. Product/variant/device availability stays separate from pricing: retained unavailable pages remain200, unbuyable, with OutOfStock; hidden/archived visibility unchanged.

## Safety and verification plan

No Production migrations, prices, environment variables, visibility, orders, payments or Telegram operations. The Neon connector was scoped to another project and was not used for this database. The authenticated Neon Console verified the correct project and created the isolated branch described below; never query the unrelated connected project.

## Implementation / QA

Evidence and remaining limits are recorded below.

## Implemented candidate (Preview only)

The implementation now covers Admin base/variant/device/accessory controls, nullable versioned policies, one shared decimal-safe engine, all existing priced storefront surfaces, effective-price sale filters/sorts, authoritative Cart/checkout, immutable OrderItem JSON snapshots, and matching IRR structured data. Procurement costs, historical orders/payments, inventory semantics and Product URLs are preserved. Markdown cleanup was committed independently as 6e8029bb; it changes metadata/JSON-LD descriptions, not the stored or visible body.

### Rules and calculation examples

- `null`: existing percentages and explicit legacy variant overrides retain their meaning. `NORMAL`: deliberately no discount. `EXACT`: stored exact selling/source amount, never reconstructed from an advertised percentage. `PERCENT`: decimal percentage, at most two decimal places. `INHERIT`: variants only.
- 499 AED -> exact 99 AED remains 99.00, rather than rounding an advertised 81% into 94.81. With the cloned business settings (79,700 Toman/AED, 25% commission, 45 AED billable shipping), the customer pair is 53,299,375 -> 13,449,375 Toman. Retailer saving is 80.16%; customer saving is 74.76%, because shipping is unchanged. These are QA calculations, not authorized catalog corrections.
- Parent 500 -> 300 AED; same-base inherited variant ->300, independent 550->350, explicit NORMAL ->500. A variant with a different original amount cannot silently inherit an exact parent price; choose a dedicated policy or NORMAL. Explicit INHERIT ignores a stale legacy percentage override.
- Local 60,000,000 Toman at20% ->48,000,000. Device/model minimum uses the same genuinely available physical device for the original/effective pair; SOLD, RESERVED and archived units cannot create a fake minimum.
- Accessories use independent ProductVariant policies. Preferred typed offers are ordered first; `isDefault` remains false, as the existing SQL constraint reserves it for the optionless `__default__` signature. This fixes a real save failure found in Preview without weakening the constraint or adding another migration.
- Prices accept normalized Persian/Arabic digits. Negative, zero, nonfinite/scientific values, exact>=original, invalid currency precision, incompatible fields, malformed dates and reversed intervals are rejected. Financial arithmetic uses BigInt fractions. Legacy gateway/order Float columns impose an explicit safe-integer ceiling; unsafe totals are rejected rather than silently truncated.

### Scheduling, caching and order locks

Admin datetime inputs use the existing business timezone (clone: Asia/Tehran), convert to UTC and reject invalid/ambiguous wall-clock values. Eligibility is `[startsAt, endsAt)` against a request/transaction instant. No new Cron/job is required. Expired external source discounts block purchasing pending source review; expired local discounts return to the original amount.

Server reads evaluate time on each request. Existing Admin catalog revalidation remains. Mounted price displays schedule one refresh at the next boundary and emit a shared refresh event; Cart, Wishlist and client catalogs also refresh on focus. No background polling loop was added. Existing pending Orders/Payments are never repriced. A changed expected total returns409 before customer/order writes. Idempotent retries resolve the original reservation before current stock/policy checks. Serializable stock reservation and retries remain authoritative.

Public projections exclude exchange rates, supplier costs and commission internals. Grouped external Cart shipping uses the same combined-weight rule as checkout, rather than adding per-card shipping twice. Payment confirmation continues to use locked stored amounts.

### SEO and availability

Canonical paths, indexing policy and sitemap strategy are unchanged. Product structured data uses the actual effective price in IRR (Toman x10), genuine availability and only a genuine configured promotion expiry. Model aggregates use eligible physical devices. Unavailable retained Product/model pages return200 with OutOfStock and disabled purchasing; hidden/archived pages return404. Similar-product availability rules remain server-derived. Empty accessory covers use the existing default metadata image rather than passing null to the URL helper.

References: [Google Product snippets](https://developers.google.com/search/docs/appearance/structured-data/product-snippet), [merchant listings](https://developers.google.com/search/docs/appearance/structured-data/merchant-listing), [Schema.org Offer](https://schema.org/Offer). No ranking/rich-result guarantee is claimed.

## Isolated database evidence

Neon project dubaikharid (`polished-bird-87924134`), Frankfurt, PostgreSQL18, database neondb. Production parent `br-flat-king-as9iz236` was cloned into **preview-unified-pricing-discounts-v1**, branch **br-odd-morning-aseii2h4**. Endpoint identity is `ep-young-…-aseuwxa1` (separate compute), TLS active. Console expiry: Dec31,2026 17:06:35 Dubai. Connection secrets are private local files, not repository files.

Only this pinned Preview endpoint was used by migration and writable QA scripts. Migration ledger **31 ->32 applied; zero failed**. The additive migration adds nullable JSONB Product/Variant/Laptop discountPolicy and OrderItem pricingSnapshot; original38 business-table counts/fingerprints matched immediately after migration. No backfill or existing-data transformation.

QA created clearly labeled Preview-only Admin/catalog/device/accessory/customer/order fixtures. No gateway initiation or payment confirmation was performed. Telegram network sends were blocked from the beginning (no token, TELEGRAM_ALLOW_SEND=false). Existing database triggers initially produced QA-only publication rows from inherited flags; five Telegram enable/auto flags were subsequently disabled **only in the Preview clone**, preventing further publication rows. Production Telegram configuration was never edited. No Telegram request was sent.

## Verification evidence

- Prisma validate/generate PASS; Next production webpack build and integrated TypeScript PASS.
- Full suite: **786 tests;773 passed,13 existing guarded tests skipped,0 failed**. Preview integration ran against the real isolated PostgreSQL branch, not mocks. The final run includes the null-safe metadata fallback, real timed scheduling, device Admin modes and stable invoice/financial-report invariants.
- ESLint:0 errors,48 existing warnings. `git diff --check` required before each final commit.
- Actual protected Admin API save/reopen: exact99.00, independent variants300/350/500, accessory exact4,990,000 and percentage3,600,000; compatibility preserved; unauthorized writes rejected.
- Real Cart/SSR/schema agreement, effective sorting/sale filtering, expired external review gate, all-unavailable model200, hidden/archived404 and stock-zero purchase blocking PASS.
- Two concurrent last-unit checkout requests ->exactly one201 and one409. Tampered expected total ->409 with no customer/order creation. Order snapshot and pending Payment stayed48,000,000 after changing only the new QA Product; idempotent replay returned the same locked Order.
- Outbox counts unchanged during the final isolated integration run; migrations32/failed0. Historical Production records were not used for writable QA.
- Browser Admin UI save/reopen PASS; inherited variant preview matches the parent exact amount. RTL desktop1280, tablet768 and mobile390 inspected; no horizontal document overflow at390. Public selected price and buy controls inspected on mobile. Evidence: [desktop](pricing-qa/admin-desktop.png), [tablet](pricing-qa/admin-tablet.png), [mobile Admin](pricing-qa/admin-mobile.png), [mobile Product](pricing-qa/product-mobile.png).

Initial failures were investigated rather than skipped: obsolete source-shape assertion, exact-policy PATCH normalization, missing typed-accessory default/signature compatibility, schema test expecting AggregateOffer instead of the existing Offer array, and null accessory metadata image. Preview inherited Telegram flags were isolated as described above.

## Existing catalog audit / owner review

Read-only fresh clone:24 Products,107 variants,10 physical Laptops,6 accessory Products. All13 requested named products are **hidden**; visibility, variants, inventory and prices were left untouched. Private detailed owner audit (IDs, original/legacy effective prices, source URLs and variants) is retained outside Git at `.pricing-qa/catalog-private.json` (ignored local folder; owner CSV: `.pricing-qa/CATALOG-OWNER-REVIEW.csv`).

Named review set: Adidas Adilette; Michael Kors Zuma; ALDO Pillowstep black/blue; ALDO Jacynthe; Adidas Gazelle Indoor; Michael Kors Byrdie; Calvin Klein Amira/Zermatt/Trailblazer; Puma Speedcat OG; New Balance530; Michael Kors Wesley.

The [exact official Wesley source](https://www.michaelkors.ae/en/wesley-suede-loafer/023327727508.html) showed850 AED original and425 AED sale during research. This verifies a source price at that time, not every size's availability or authorization to update the hidden Product. Namshi source pages could not be reliably retrieved; the other12 exact source prices remain unverified. User example price pairs are engine tests, never automatically assigned to existing Products. Source URL cleanup and publication remain outside this change.

## Performance and limitations

A controlled local comparison uses the unchanged Production commit4f267e79 and this candidate, same isolated database and existing Cassey Product, mobile/desktop Lighthouse. Lab observations are not field INP/CWV proof; remote image and Neon wake/connection variance must be disclosed. Final measurements are recorded below. No additional performance package or unrelated SEO optimization was introduced.

- Effective-price sorting uses one bounded price-only projection (maximum10,000 matching candidates), then hydrates the requested page; no per-card N+1 or parallel SQL price formula. Above the bound, sorting returns PRICED_SORT_CAPACITY_EXCEEDED. Normal pagination is unaffected. Larger catalogs need an explicitly designed indexed price projection.
- No new coupon stacking system. PurchaseRequest/manual quotes and legacy Warehouse/history are preserved.
- Live gateway completion, real Telegram delivery, real Production saves and field INP are intentionally not tested. They require separate approval; do not describe this candidate as Production-ready solely from Preview.
- Local screenshots include clearly labeled synthetic fixtures and intentionally use placeholders; no real Product images/prices were changed.

## Controlled Production plan (NOT executed)

1. Obtain explicit owner approval for the exact candidate; recheck current Production SHA for newer work. Take a fresh backup/restore checkpoint and confirm migration baseline31.
2. Review additive migration SQL and apply31->32 once in Production with the approved connection; confirm32/failed0 and unchanged business fingerprints. Generate Prisma/build exact candidate.
3. Deploy exact approved SHA, preserve all Production environment/settings and Telegram destinations. Smoke test readonly pricing/availability/SEO/health before activating any new discount policies on real records.
4. Any existing Product price conversion needs separate verified source data and owner approval. Never infer exact sale prices from rounded advertised percentages.
5. Rollback before any policy activation can use4f267e79 without dropping nullable columns. **After new policies are activated, old code ignores them and could charge the wrong price**: pause affected checkout and review financial policy/snapshots before rollback. Keep the additive columns, migration ledger and historical snapshots; no destructive rollback/backfill.

Production deployment, migration, catalog changes, environment changes and main merge are all pending explicit approval.

## 23-phase traceability checklist

“Verified” below means the stated local/isolated evidence, not a Production rollout or a search-engine guarantee. Deployed-Preview evidence and final-delta limits are recorded below.

| Phase | Scope | Implementation and evidence / limit |
|---|---|---|
|1|Architecture audit|Completed; entry/storage/display/checkout/reporting/cache map above; no coupon engine or separate sellable LaptopModel price invented.|
|2|Global coverage|Shared Product/Variant engine and physical Laptop adapter; accessories/spares use existing ProductVariant offers, future catalog categories inherit the flow.|
|3|Authoritative engine|BigInt rational arithmetic, server resolution and private/public projections; source/customer percentages separated.|
|4|Three modes|NORMAL/EXACT/PERCENT plus backward-compatible null and variant INHERIT;13 exact AED fixture pairs and Toman examples tested.|
|5|Database|One additive migration; existing isolated31->32 replay succeeded, ledger reverified32/failed0 after interruption; no duplicate branch/migration.|
|6|External Dubai|Exact source purchase price, separate original/effective fee calculations, fixed shipping preserved and expired-source review gate tested.|
|7|Iran stock|Toman-only selling-price policies, immutable procurement and transactional stock reservation preserved; real isolated checkout test.|
|8|Physical Laptops|Independent policies; same-device minimum, SOLD/RESERVED exclusion and all-unavailable retained200 tested; model has no fabricated sellable price.|
|9|Accessories/spares|Independent typed-offer discounts and compatibility; create/save/reopen tested; ordering resolves default-signature SQL constraint without schema weakening.|
|10|Variants|Inheritance, exact/percentage overrides, explicit disable, different-base exact conflict and stable identity tests.|
|11|Schedules|UTC half-open eligibility, business timezone/DST tests, live timed activation/expiry and client deadline tests. Long timers chunk safely beyond24.8 days.|
|12|Admin UI|Reusable RTL editor, financial previews/status/filter, validation and responsive screenshots; browser exact-price save/reopen verified.|
|13|Storefront|Shared price display on existing priced surfaces, real savings, no badge for NORMAL; selected variants/devices and unavailable policy preserved. Pages that previously contained only linked names were not given invented prices.|
|14|Cart/checkout/payments|Authoritative grouped totals, expected-price409, concurrency and idempotency; pending Payment amount frozen. No real gateway initiation/confirmation.|
|15|Orders/finance|New immutable JSON snapshots plus existing columns; invoice/admin DTO and financial-report checks compare stored transactions, not current catalog prices. Historical business data untouched.|
|16|Google/AI SEO|Effective IRR offers, correct availability and genuine expiry; SSR/schema/canonical tests. Canonical/robots/sitemap strategy preserved; no claim of external crawler acceptance/ranking.|
|17|Markdown cleanup|Separate commit6e8029bb; clean metadata/OG/full JSON-LD text, concise220-character snippets, Persian characters/fallbacks and stored/visible body preserved.|
|18|Cache/performance|Existing invalidation retained, request-time price eligibility, boundary/focus refresh; bounded bulk sort. Local lab/query/bundle comparison evidence and field-INP limitation recorded below.|
|19|Security|Existing protected Admin paths, strict mode/money/date validation, unauthorized-write rejection and public financial whitelist. Preview environment/DB/protection verified separately.|
|20|Regression coverage|13 required AED pairs, local/device/variant/schedule/fees/currency/tampering/order-lock and OOS tests. No coupon stacking test invented where no coupon system exists.|
|21|Read-only catalog audit|24 Products/107 variants/10 Laptops/6 accessories;13 named shoes reviewed, all hidden. Private owner CSV contains current prices/IDs/source and proposed verification actions.12 exact external prices remain unverified.|
|22|Production safety|Feature branch only; Production DB/environment/prices/visibility/main unchanged. Preview-specific flags and explicit build/runtime DB overrides; no Telegram request or real payment/order.|
|23|QA/delivery|Logical commits, Prisma/build/integrated TypeScript, ESLint/full suite and responsive evidence; cloud Preview/performance evidence and exact final counts appended after execution. Production approval remains required.|

### Guarded tests intentionally skipped

Thirteen existing tests require their original dedicated fixture databases or HTTP harnesses and were not redirected to unrelated records: accessory database replay/outbox(2), Product source round trip(1), prior out-of-stock Preview fixture suite(2), Laptop publication database(1), Laptop HTTP/canonical fixtures(4), SEO guide HTTP(1), prior P1 SEO runtime(2). Their endpoint/fixture guards remain intact. New unified Preview tests independently cover actual stock concurrency, retained unavailable pages, hidden/archived404, accessory constraints, canonical/schema, protected saves and financial snapshots on the current isolated branch. No assertion or regression test was removed to make a suite pass.

Preview release preparation: automatic Git deployments are disabled only for this feature branch in vercel.json. A manual exact-Git-archive Preview receives explicit build/runtime database and integration overrides; existing project/Production environment variables are not edited. Cloud deployment evidence is recorded below; authenticated content checks remain pending owner sign-in.


## Final local performance evidence

Unchanged baseline4f267e79 versus candidatea2f28926, production builds, identical isolated clone, Cassey Product `/product/cmvdz3xu3000007le3wbmpu5t`. One Lighthouse navigation per profile after warmup; this is a diagnostic sample, not a statistical performance guarantee. Network/image timing varies (the baseline mobile run transferred fewer image bytes), so the LCP difference must not be presented as a proven code improvement.

|Metric|Baseline mobile|Candidate mobile|Baseline desktop|Candidate desktop|
|---|---:|---:|---:|---:|
|Performance score|77|88|99|99|
|LCP ms|6308|3762|748|747|
|CLS|0|0|0|0|
|TBT ms|18|5|0|0|
|TTFB ms|1641|1660|1616|1629|

Product HTML script set:15->16 chunks,894,578->906,990 raw bytes;267,568->271,704 gzip bytes (**+4,136 bytes /1.55%**). Initial Product HTTP query count **26->26** (multiple sequential requests), measured by temporary local Node/pg instrumentation outside application code. No per-variant N+1 was added to this route. No field INP was available; TBT is reported as a separate lab metric, not INP. The observed13-19ms TTFB differences are not a proven regression under remote Neon/image variability. No broad performance rewrite was attempted.

## Protected Vercel Preview evidence

- Initial fully exercised cloud source SHA: **a2f289269f0d26c5cf5263420b01bb51da9fb470**. Superseded by the final Preview identified in the closeout below.
- Deployment: **dpl_GXevNQuyfqyDqBAeQwtVRPPCyfUQ**.
- URL: **https://dubaikharid-aw3pnntyl-rezamaleki05s-projects.vercel.app**.
- Project prj_gbrXXb1uKlTrpyKKHU0an4kSs0R2; target Preview (Vercel API uses null for the default Preview target); **READY**.
- Uploaded a clean archive of the exact Git commit, excluding all untracked generated_images/, private QA files and local .env files. Feature branch push has automatic deployment disabled; no unintended inherited-environment build was triggered.
- Explicit per-deployment build/runtime overrides point DATABASE_URL/DIRECT_URL at the pinned existing isolated endpoint, use independent session secrets, disable Telegram/IndexNow/analytics and clear inherited OAuth/Blob/receipt credentials/store identifiers. Existing project/Production environment variables were not modified. Owner API confirms all critical override keys exist in both build and runtime environments; values are kept private.
- Cloud build logs: Prisma Client7.8.0 generated; Next compiled successfully; integrated TypeScript completed; READY confirms build completion. No migration command is in the build or deployment workflow.
- Direct unauthenticated requests to Preview `/` and `/api/health` return302 to owner authentication, with **X-Robots-Tag:noindex**. Vercel Authentication remains enabled. No public share link was created.
- Owner completed normal authentication. Authenticated cloud health/readiness, isolated-only QA Admin login and fixture reads, Product exact save/reopen, Cart/checkout estimate, variants, physical devices, accessory switching/save/reopen, schema, hidden404 view, stock-zero retention/alternatives, empty Preview Sitemap and disallow-all Preview robots were subsequently verified. No share link was created. Latest narrow delta coverage is distinguished below.
- An automatic approval review rejected a temporary share-link request because anyone holding that URL could access this protected clone. No share link or alternative protection bypass was created. Continue through normal owner authentication only.

## Final safety evidence and next step

Latest Production remains **4f267e79aace472bbdfbd24bdc4e54d770dff400**, READY deployment **dpl_FsWwczvHT29hRgSusWcEKs983Efc**. Production `/api/health` and `/api/health/ready` both200 (ok/ready). origin/main remains9422d4f8ee004da3c5f2b45b34ceb264a8b032a4. No Production migration, environment change, price/visibility change, real order/payment, Telegram request, main merge or Production deployment was performed.

Reverified existing Preview ledger32/failed0/TLS/read-only identity before further QA; all four additive columns present. Five cloned Telegram flags remain false. New orders and pending Payment records are **synthetic isolated fixtures only**, never real gateway operations. Original migration fingerprint proof was completed before fixtures in the previous run; temporary raw logs were lost at interruption, so it was not represented as a new post-QA fingerprint comparison.

Final full local suite: **786 total;773 PASS;13 guarded SKIP;0 FAIL**, including actual database/HTTP integration. Final Prisma validate/generate, ESLint0 errors/48 existing warnings, production webpack build and integrated TypeScript PASS. All thirteen requested shoes are hidden; a separate RAM accessory matching “530” was excluded from that named-shoe set. Full private correction CSV lives in `.pricing-qa/CATALOG-OWNER-REVIEW.csv`; no current hidden catalog prices were committed publicly.

Additional responsive evidence: [accessory desktop](pricing-qa/accessory-desktop.png), [accessory mobile](pricing-qa/accessory-mobile.png), [Laptop desktop](pricing-qa/laptop-desktop.png), [Laptop mobile](pricing-qa/laptop-mobile.png). Both inspected mobile forms have document width382 within viewport390; no horizontal overflow. Real QA-only Product browser save/reopen and protected accessory/device API save/reopen passed.

Next: await explicit Production approval, then follow the controlled rollout/rollback plan. Remaining limits: last current-margin panel delta not visually rechecked on cloud after browser access became unavailable;12 unverified external source prices; field INP not measured;10,000-candidate effective-sort ceiling; no real gateway/Telegram send by design. These are not marked complete.

## Complete release file inventory

- `docs/commerce/UNIFIED-PRICING-DISCOUNTS.md`
- `docs/commerce/pricing-homepage-exceptions.json`
- `docs/commerce/pricing-qa/accessory-desktop.png`
- `docs/commerce/pricing-qa/accessory-mobile.png`
- `docs/commerce/pricing-qa/admin-desktop.png`
- `docs/commerce/pricing-qa/admin-mobile.png`
- `docs/commerce/pricing-qa/admin-tablet.png`
- `docs/commerce/pricing-qa/laptop-desktop.png`
- `docs/commerce/pricing-qa/laptop-mobile.png`
- `docs/commerce/pricing-qa/product-mobile.png`
- `prisma/migrations/20261222000000_unified_discount_policies/migration.sql`
- `prisma/schema.prisma`
- `src/app/admin/laptop-accessories/page.js`
- `src/app/admin/laptops/page.js`
- `src/app/admin/products/page.js`
- `src/app/api/admin/laptops/[id]/route.js`
- `src/app/api/admin/pricing-context/route.js`
- `src/app/api/admin/products/[id]/route.js`
- `src/app/api/admin/products/route.js`
- `src/app/api/cart/resolve/route.js`
- `src/app/bags-accessories/page.js`
- `src/app/best-sellers/page.js`
- `src/app/cart/page.js`
- `src/app/kids/page.js`
- `src/app/laptop-accessories/[category]/[slug]/page.js`
- `src/app/men/page.js`
- `src/app/product/[id]/ProductClient.js`
- `src/app/product/[id]/layout.js`
- `src/app/search/page.js`
- `src/app/wishlist/page.js`
- `src/app/women/page.js`
- `src/components/CheckoutModal.js`
- `src/components/ProductSlider.js`
- `src/components/accessories/AccessoryCard.js`
- `src/components/accessories/AccessoryDetail.js`
- `src/components/admin/products/AdminProductConfigurator.js`
- `src/components/laptop/LaptopModelUnits.js`
- `src/components/laptop/StockLaptopCatalog.js`
- `src/components/pricing/AdminDiscountSummary.js`
- `src/components/pricing/DiscountEditor.js`
- `src/components/pricing/DiscountEditor.module.css`
- `src/components/pricing/PriceDisplay.js`
- `src/components/pricing/PriceDisplay.module.css`
- `src/components/product/SimilarProducts.js`
- `src/context/CartContext.js`
- `src/context/SiteSettingsContext.js`
- `src/context/WishlistContext.js`
- `src/hooks/usePricingRevision.js`
- `src/hooks/usePublicCatalog.js`
- `src/lib/adminLaptops.js`
- `src/lib/adminOrders.js`
- `src/lib/adminProductConfigurationApi.js`
- `src/lib/adminProductConfigurationDomain.js`
- `src/lib/adminProductConfigurationService.js`
- `src/lib/adminProductVariantService.js`
- `src/lib/adminProducts.js`
- `src/lib/cartPricing.js`
- `src/lib/clientCollectionState.js`
- `src/lib/discountPricing.js`
- `src/lib/discountQuery.js`
- `src/lib/laptopAccessoryDomain.js`
- `src/lib/laptopAccessoryService.js`
- `src/lib/laptopForm.js`
- `src/lib/laptopSeoDomain.js`
- `src/lib/plainProductDescription.js`
- `src/lib/pricing.js`
- `src/lib/pricingClock.js`
- `src/lib/pricingDeadline.js`
- `src/lib/pricingTime.js`
- `src/lib/productCartDomain.js`
- `src/lib/productCartService.js`
- `src/lib/productSupplyPricingDomain.js`
- `src/lib/productSupplyPricingService.js`
- `src/lib/productVariantApi.js`
- `src/lib/productVariantDomain.js`
- `src/lib/productVariantOrderItemDomain.js`
- `src/lib/productVariantOrderItemService.js`
- `src/lib/productVariantOrderTransactionService.js`
- `src/lib/publicAccessories.js`
- `src/lib/publicCatalog.js`
- `src/lib/publicLaptopSeo.js`
- `src/lib/publicOrders.js`
- `src/lib/publicRecommendations.js`
- `src/lib/publicSeoData.js`
- `tests/catalogSearchSeoFoundation.test.mjs`
- `tests/discountPricing.test.mjs`
- `tests/laptopModelNaming.test.mjs`
- `tests/laptopOptionalFields.test.mjs`
- `tests/orderStatusAndPurchasePricing.test.mjs`
- `tests/plainProductDescription.test.mjs`
- `tests/pricingDeadline.test.mjs`
- `tests/publicProductVariantSelectors.test.mjs`
- `tests/schemaDriftReconciliation.test.mjs`
- `tests/seoGrowthFoundation.test.mjs`
- `tests/unifiedPricingPreview.test.mjs`
- `vercel.json`

Report/evidence-only follow-up commits do not change the deployed application source. The final delivery SHA may therefore follow the Preview source SHA above.


## Final closeout — shipping, margins, deployed SHA and recommendation

**Recommendation: CONDITIONAL GO.** No known failing pricing test or confirmed checkout/data-integrity defect remains in the executed scope. This is a recommendation for an owner-approved controlled rollout, never permission to deploy automatically. Conditions are a fresh Production backup/baseline review, explicit approval of the exact application SHA, normal Production-target rebuild and post-rollout smoke checks. If any newer Production change conflicts, stop and integrate/retest first. One narrow cloud visual check remains: the final current-margin panel described below.

### Final Preview / commit match

- Final implementation SHA: **11bc8d19e54db4b58bcf0e3818907506a9e7a3d4**.
- Protected Preview: **https://dubaikharid-5afmv31ip-rezamaleki05s-projects.vercel.app**.
- Deployment **dpl_FvWyW2Z8zLm4fJkccvNWfbRZ8gfc**, **READY**, existing dubaikharid project; owner API metadata matches the exact SHA above. Build/runtime overrides include pinned isolated database, independent authentication and disabled external integrations. No project/Production env change.
- Evidence-only delivery commit may follow this SHA; its diff must contain only this report and QA artifacts. Deploy the application SHA above, or rebuild a subsequently approved docs-only descendant after verifying application trees match.

### Last two presentation corrections

1. External Cart previously included source shipping correctly in its authoritative total but labeled the separate row “رایگان”. Final text is **«در مبلغ نهایی محاسبه شده»** for EXTERNAL_DUBAI. Local-stock policy remains unchanged. No formula/fee/amount changed. Authenticated corrected cloud Previewacbec6a7 was verified: original53,299,375, exact-source99.00AED, effective13,449,375 and savings39,850,000Toman; Checkout displayed13,449,375. QA cart item was removed; no cloud Order/Payment submitted. [Corrected cloud Cart](pricing-qa/cloud-cart.png).
2. The selected available Laptop's current Admin margin panel still used its original selling amount while the form/CSV used the effective amount. Commit11bc8d19 aligns only that available-device quote with resolveLaptopPrice. Sold/reserved/history and accounting queries are untouched. Example65m->55m at cloned cost83,685,000Toman gives current estimated margin-28,685,000, matching existing edit-form preview. Negative margins are not clamped into fake profit. Final build/regressions passed; final cloud panel visual recheck is **unverified** because Browser Use became unavailable in the latest chat. Do not claim that specific screenshot exists.

Cloud functional evidence from the shared application before the one-line Cart wording fix and narrow current-margin delta is in [browser verification](pricing-qa/cloud-browser-verification.json), [desktop](pricing-qa/cloud-product-desktop.png), [mobile](pricing-qa/cloud-product-mobile.png). Full isolated HTTP/database regression was rerun after both changes; actual final Vercel state/SHA is verified separately in [final deployment](pricing-qa/final-deployment.json).

### Normal / legacy / financial compatibility

Explicit regression covers no-discount external499AED remaining499, legacy81% remaining94.81AED, legacy local60m at20% remaining48m, explicit NORMAL restoring60m and legacy variant0 disabling inherited percentage. Existing legacy precision is preserved before conversion; exact99 is never reconstructed from81%. No existing Product was converted automatically.

The real isolated concurrent checkout test confirms one last-unit reservation, price-tampering409 before writes, locked pending Payment48m, original/final OrderItem60m/48m and idempotent replay after a catalog price change. Admin invoice DTO remains48m. Financial reports were compared before/after the QA Product edit with only generatedAt excluded: all stable report fields unchanged. Existing revenue/profit reports were not rewritten. Laptop procurement and serial identity stayed unchanged during policy save/reopen tests. No real gateway call or payment confirmation is represented as tested.

### Production indexing proof (distinct build-time policy)

Preview robots/sitemap are environment-dependent and can be generated during Build. Merely starting a Preview-built artifact with VERCEL_ENV=production does **not** prove Production robots behavior. A separate clean archive of the final implementation was therefore built locally with VERCEL_ENV=production, the pinned isolated database and all send guards still disabled. It passed Next/TypeScript and actual HTTP checks:

- robots200: public `/` allowed; private Admin/API/account/Cart/payment paths excluded; apex Sitemap advertised.
- sitemap200: apex URLs, `/buy-from-dubai`, retained unavailable5530 model and stock-zero Product included; hidden QA Product excluded.
- Homepage, guide, exact Product, stock-zero Product and existing unavailable5530 model:200, correct unchanged apex canonical, no accidental noindex.
- `robots.js`, `sitemap.js`, `seo.js`, `env.js` and Next configuration have no changes relative to4f267e79. [Production-policy evidence](pricing-qa/production-indexing-verification.json).

Rollout must build the approved source for the **Production target**. Never promote/reuse a Preview artifact that contains generated Preview indexing restrictions. No Production indexing directive was changed.

### Exact thirteen skipped tests and residual risk

These original tests remain in the suite and keep their dedicated fixture/endpoint guards. Skipping them is not equivalent to passing them. Current isolated runtime tests replace much of their risk coverage, but do not reproduce every older fixture scenario.

|#|Existing skipped test / file|Why skipped|Residual deployment risk / substitute evidence|
|---:|---|---|---|
|1|Accessory outbox separation, constraints/rollback — laptopAccessoriesDatabase|Original database URL absent; protected original fixture host differs.|Low for pricing: actual typed-offer SQL constraint/save/reopen tested. Real outbound delivery deliberately untested; Telegram must retain existing Production settings.|
|2|Accessory catalog replay preserves existing system rows — same file|Original fixture database absent.|Migration replay proven additive with unchanged38-table fingerprints before QA. Catalog seeding/reconfiguration is not in rollout; never run seed.|
|3|Laptop canonical5530 — laptopHttp|Original HTTP harness absent.|Final isolated Production-policy HTTP5530 returned200/correct canonical; current model/schema tests pass. No new URL/name change.|
|4|Laptop canonical7510 — laptopHttp|Original HTTP harness absent.|Existing naming/gallery unit coverage passes; current model HTTP tested. Exact7510 fixture-specific gallery check was not rerun.|
|5|Legacy Product/previous-slug permanent redirects — laptopHttp|Original fixture harness absent.|Out-of-stock/URL unit tests retained; redirect implementation untouched. Exact prior HTTP fixture coverage remains a low residual gap.|
|6|Unknown Laptop noindex — laptopHttp|Original fixture harness absent.|Current isolated hidden/archive404 and existing route unit tests pass; no visibility rewrite.|
|7|Laptop publication transaction/historical safety — laptopPublicationDatabase|Original guarded database absent.|No Telegram source change; publication unit suite passes and final isolated counts unchanged. Live publishing intentionally not exercised.|
|8|Old OOS HTTP retention/variants/recommendations/SEO/restock — outOfStockPreview|Pinned original branch/port fixtures absent.|New runtime tests: stock-zero200, all-unavailable model200, OutOfStock, hidden/archive404, Cart rejection. Cloud zero-stock/available alternatives verified. Old restock fixture not rerun.|
|9|Old real last-unit reservation — outOfStockPreview|Pinned original branch absent.|Replaced by real current isolated concurrent Order checkout:one201/one409, immutable Payment/snapshot and idempotency.|
|10|Source correction round trip/four variants/galleries — productSourceRoundTrip|Original source fixture and Admin harness absent.|Source/galleries not changed; current variant IDs/compatibility/inventory preserved. No real source edit included; exact old source fixture not rerun.|
|11|Guides/indexability/pagination/robots/sitemap HTTP — seoHttpFoundation|Original origin not supplied.|Final actual local Production-policy robots/sitemap/Homepage/guide checks passed; SEO unit suite intact.|
|12|Shoe SSR/tab/API equality — seoP1Runtime|Original P1 HTTP harness absent.|P1 rendering implementation preserved; current Product/card pricing and final build tested. Exact P1 historical fixture not rerun.|
|13|Guide canonical/FAQ/crawl/discovery — seoP1Runtime|Original P1 HTTP harness absent.|Final guide200/apex/noindex absence and existing FAQ/internal-link tests pass. No guide content/indexing changes.|

**No skipped test proves a known defect**, but low residual fixture-specific coverage gaps remain. Live notifications/payments are intentionally excluded; future delivery/gateway changes would require their own integration QA. The older guarded tests must not be repointed blindly at Production to remove skips.

### Genuinely incomplete or deferred requirements

- Last current Admin margin panel cloud visual recheck after11bc8d19: unverified. Final cloud build/SHA, local regression and form's already observed matching amount are evidence, not a substitute claim of visual verification.
- Field INP / long-term CWV: not measurable in this isolated session; local lab LCP/CLS/TBT/TTFB, bundle and query counts recorded. No performance guarantee from one sample.
-12 externally inaccessible exact shoe source prices: remain owner/source-review items. Read-only audit/correction proposals completed; no authorization to change any existing Product.
- Real gateway settlement, live Telegram delivery and Production migration/rollout: intentionally not executed. Synthetic isolated checkout/reservations/pending Payments were tested; no real order/payment.
- Effective sort above10,000 matching candidates is explicitly bounded and errors; current catalog24 Products is well below it. Scale expansion needs a price projection design before that bound is reached.

These limits justify **CONDITIONAL GO**, not an unconditional Production-ready claim. No additional implementation branch, migration, hidden publication, source-price conversion or broad SEO change is required in this phase.

Final regression run after11bc8d19:786 total,773 passed,13 guarded skips,0 failures. Tracked worktree will be clean after this documentation commit; pre-existing untracked generated_images/ is retained and excluded from every deployment/commit.
