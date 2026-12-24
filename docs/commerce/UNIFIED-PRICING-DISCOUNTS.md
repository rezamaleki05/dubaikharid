# Unified pricing and discounts

Status: architecture audit and implementation in progress; NOT a Production release.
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

No Production migrations, prices, environment variables, visibility, orders, payments or Telegram operations. Neon connector is currently scoped to another project and correctly rejects dubaikharid project access; never omit project ID to query that unrelated database. Verify an isolated Neon connection before migration/data tests or Preview creation. Continue pure local implementation/tests if unavailable. Capture evidence and remaining limitations accurately.

## Implementation / QA

Pending. This document will be updated as each layer is implemented and tested. No readiness claim yet.
