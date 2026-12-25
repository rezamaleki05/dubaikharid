# Unified pricing and discounts

Status: implementation and isolated Preview QA; NOT a Production release.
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
- Full suite: **785 tests;772 passed,13 existing guarded tests skipped,0 failed**. Preview integration ran against the real isolated PostgreSQL branch, not mocks. The final run includes the null-safe metadata fallback, real timed scheduling, device Admin modes and stable invoice/financial-report invariants.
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

A controlled local comparison uses the unchanged Production commit4f267e79 and this candidate, same isolated database and existing Cassey Product, mobile/desktop Lighthouse. Lab observations are not field INP/CWV proof; remote image and Neon wake/connection variance must be disclosed. Final measurements are recorded below after QA settles. No additional performance package or unrelated SEO optimization was introduced.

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

“Verified” below means the stated local/isolated evidence, not a Production rollout or a search-engine guarantee. Deployed-Preview evidence is appended separately once available.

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

Preview release preparation: automatic Git deployments are disabled only for this feature branch in vercel.json. A manual exact-Git-archive Preview receives explicit build/runtime database and integration overrides; existing project/Production environment variables are not edited. Cloud deployment evidence is pending below.
