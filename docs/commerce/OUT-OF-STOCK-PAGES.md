# Out-of-stock pages — implementation and QA progress

Date: 2026-12-14 (Asia/Dubai). Branch: `codex/out-of-stock-seo-pages-v1`.
Status: implementation prepared; Preview database integration/HTTP/UI/Lighthouse QA pending authenticated Neon access. NOT approved for Production.

## Verified starting source

Vercel project `dubaikharid`, Production deployment `dpl_AYW5Cwt9ED6sW9cK2LrY1vxRB2yE`, READY, reports SHA `11209782a2161434237d2fa14badafc9f349fed3` (branch `codex/dk-nike-links-20261212`). This SHA is absent from the local Git object database and the configured origin (exact fetch returned “not our ref”). Do not claim Git ancestry to it.

The complete deployed source inventory was retrieved read-only: 712 uploaded source files. SHA-1 content hashes matched the existing checkout except three code/test files and an older documentation report. The three deployed files were recovered using the Vercel file API and verified against their deployment hashes:

- `src/app/not-found.js`
- `src/components/seo/ShoeSizingWorkflow.js`
- `tests/catalogSearchSeoFoundation.test.mjs`

These were committed separately as `993f0535` before feature implementation, preserving the latest deployed runtime source and current local documentation. The existing `generated_images/` directory was neither changed nor staged. Main was not checked out, reset or pushed.

## Root cause and architecture

`publicLaptopSeo` queried only AVAILABLE, unreserved, positively priced devices; `buildLaptopModelGroups` discarded every other physical unit. Detail routes, metadata, legacy Product redirects, internal discovery and Sitemap depended on those groups. Selling/reserving the last device therefore erased the model and caused notFound. This was a visibility filter, not a deleted model record.

The implementation separates public retention (`isPublicLaptopUnit`) from checkout eligibility (`isSellableLaptopUnit`). Nonarchived AVAILABLE/RESERVED/SOLD/INACTIVE devices retain model identity, images, names, stored descriptions and specifications. Archived devices remain excluded. Model prices and `availableCount` use only sellable devices. All-sold models have no current price range; stored device prices are explicitly historical. URL grouping includes retained units to avoid stock-driven collision-slug changes.

## Existing statuses, no migration

| Entity | Existing status | Result |
|---|---|---|
| Laptop | AVAILABLE, unreserved, positive price | Public; buyable |
| Laptop | RESERVED / reservedOrderId | Public; not buyable |
| Laptop | SOLD | Public; not buyable; historical order state retained |
| Laptop | INACTIVE | Public; not buyable |
| Laptop | archivedAt set | Excluded; model 404 if no other nonarchived device remains |
| Product/Accessory | active + purchasable variant | Public; variant-specific purchase |
| Product/Accessory | active + zero stock/no active offer | Public; not buyable |
| Product/Accessory | needs_update / broken_link | Informational page retained; purchase disabled |
| Product/Accessory | hidden | Removed from public page/search/Sitemap/recommendations; 404 |

Product Delete currently sets hidden; Laptop Delete sets archivedAt (and INACTIVE unless SOLD). These are soft removal/archive, not permanent database deletion. Admin copy explains this; no destructive path or 410 tombstone was added. Unknown/missing/removed pages use existing 404, never a Homepage/category redirect. Existing historic laptop-to-model and accessory canonical redirects remain.

No schema or migration changes are required. No existing status values are rewritten or mass-converted. For external Products, needs_update is the supported manual unavailable/review state; for local stock, inventory/active variants determine quantity availability. Sold Laptop records stay historical; adding/restoring a legitimate AVAILABLE unit of that identity restores the same model URL.

## SEO and rendering

- Retained pages use existing self canonicals and metadata; no stock-driven noindex.
- Laptop available models emit AggregateOffer in IRR from available units only; all-unavailable models emit OutOfStock without inventing a price.
- General Product SEO price ranges prefer priced buyable variants; a valid historical range can remain on an unavailable page with OutOfStock.
- Accessory Offers retain per-variant availability and omit invalid/missing prices.
- Sitemap includes retained public Product states and nonarchived Laptop groups; hidden/archived-only records stay excluded. Lastmod remains persisted updatedAt, never a generated timestamp.
- Search results label retained models unavailable without displaying a zero current price. General Product detail links back through the existing category-name search.
- Stock catalog shows available models normally and links to retained unavailable models separately. Initial detail rendering stays server-authored; recommendation image dimensions/aspect ratios reserve space.
- Preview must preserve its existing noindex/empty-Sitemap policy; this is separate from public Production indexability.

## Recommendations

Pure ranking functions are in `similarRecommendations.js`, data adapters in `publicRecommendations.js`, and one shared responsive component renders zero to eight genuine available alternatives. No unrelated filler to force four cards when suitable inventory is insufficient.

Laptop: exclude the current model and zero-available candidates; prioritize same brand/series, real CPU/RAM/GPU/storage token overlap and relative price. Unrelated candidates without meaningful similarity are excluded. Individual available devices of the same model remain on that model page; unavailable units cannot be bought.

General Products: same category, active and valid purchasable priced variants, then same brand/name type overlap/relative price. Accessory alternatives additionally require the same accessory category and an intersection of explicitly registered compatible LaptopModel IDs. No compatibility inference from brand, no fabricated specification or stock.

## Backend safety

Cart and order services keep their active-only Product lookup. A domain-level status guard now additionally rejects inactive Product statuses before variant/price resolution. Variant activity, positive price, stock minus reservations, and exact selected variant rules remain authoritative. Public page presentation can read historical pricing without relaxing the cart/order path.

Existing Laptop order creation rejects non-AVAILABLE/reserved/archived devices, reserves with a conditional updateMany, and runs Serializable. Product stock reservation retains conditional stock/reserved updates inside the existing transaction. No parallel stock/order system was added. Integration/concurrency replay on the isolated Preview database still needs to run before sign-off.

Telegram configuration/delivery/outbox code is unchanged; no Telegram request has been made. IndexNow's model-read projection was aligned with retained pages; no request was sent during local work.

## Verification so far / remaining gates

- Unit/SEO/domain regression suite: 739 tests, 728 passed, 11 environment-dependent skips, zero failures. Skips are not claimed as integration passes.
- ESLint: zero errors, 48 existing warnings.
- Prisma Validate/Generate: PASS; no migration, seed, db push or Production SQL mutation.
- Production webpack build and TypeScript: PASS after final source refinements with a dummy local database URL. Initial sandbox build could not fetch the existing Google font; network-enabled retry passed without code/font changes.
- Production runtime/data/env/Telegram have not been modified or deployed. A TLS-verified READ ONLY inspection confirmed 31 applied migrations and that all four currently available model slugs remain identical in the nine retained groups. No database state was changed.
- Preview URL: pending; no branch push before isolated Preview DB and send-disable configuration are verified.
- HTTP status, unavailable-page UI at desktop/tablet/mobile, live Schema/Sitemap, Cart/Checkout API rejection, restock, similarity and Lighthouse: pending Preview DB access. Do not report these as passed.

Current Neon MCP is scoped to a different project (`red-meadow-89718709`); the DubaiKharid project is `polished-bird-87924134`. The Neon console is signed out. Use the existing isolated Preview branch `br-lively-hill-as5hq3vx`, or a correctly authorized test branch; never fall back to the local Production DATABASE_URL. Reconnect Neon to DubaiKharid or complete console sign-in before any database fixture/testing/deployment steps.

Production rollout requires a separate explicit owner approval after Preview acceptance.

## Changed feature files

- `src/app/admin/laptops/page.js`
- `src/app/admin/products/page.js`
- `src/app/api/laptops/[id]/route.js`
- `src/app/laptop-accessories/[category]/[slug]/page.js`
- `src/app/laptops/[slug]/LaptopModel.module.css`
- `src/app/laptops/[slug]/page.js`
- `src/app/product/[id]/Product.module.css`
- `src/app/product/[id]/ProductClient.js`
- `src/app/product/[id]/layout.js`
- `src/app/product/[id]/page.js`
- `src/app/search/page.js`
- `src/app/sitemap.js`
- `src/app/stock-laptops/page.js`
- `src/components/accessories/AccessoryDetail.js`
- `src/components/admin/products/AdminProductConfigurator.js`
- `src/components/laptop/LaptopModelUnits.js`
- `src/lib/indexnow.js`
- `src/lib/laptopSeoDomain.js`
- `src/lib/productCartDomain.js`
- `src/lib/productCartService.js`
- `src/lib/publicAccessories.js`
- `src/lib/publicCatalog.js`
- `src/lib/publicLaptopSeo.js`
- `src/lib/publicSeoData.js`
- `tests/catalogSearchSeoFoundation.test.mjs`
- `tests/laptopComplete.test.mjs`
- `tests/seoGrowthFoundation.test.mjs`
- `src/components/product/SimilarProducts.js`
- `src/components/product/SimilarProducts.module.css`
- `src/lib/publicRecommendations.js`
- `src/lib/similarRecommendations.js`
- `tests/outOfStockPages.test.mjs`
