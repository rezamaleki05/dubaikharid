# Out-of-stock pages — implementation and QA progress

Date: 2026-12-14 (Asia/Dubai). Branch: `codex/out-of-stock-seo-pages-v1`.
Status: Preview implementation and QA complete; awaiting owner review. NOT deployed to Production.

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

## Completed Preview QA

Preview: https://dubaikharid-2johoac5p-rezamaleki05s-projects.vercel.app

Deployment **dpl_6hYUTvoJ6FFHtMQ2F1utiK9Xzkjc**, **READY**, source **e0685b1c5b75c089d12d16e04520e7e55e3d82e4**. The later test/documentation commit does not alter the tested application code. Preview protection remains enabled; use the owner's Vercel sign-in to open it.

Demo pages (synthetic QA records in Preview ONLY):

- `/laptops/qa-stock-precision-qa5530` — all sold/reserved/inactive; retained 200, no purchase, five available alternatives.
- `/laptops/qa-stock-precision-qa7510` — one available and one sold; AggregateOffer count one, price from available device only.
- `/product/qa-stock-20261214-zero` — stock zero, retained 200, cart/direct payment disabled.
- `/product/qa-stock-20261214-manual` — needs_update retained and unbuyable.
- `/product/qa-stock-20261214-variant-inactive` — no active Variant; retained page and OutOfStock without invented price.
- `/laptop-accessories/battery/qa-stock-20261214-acc-zero` — unavailable; only explicitly compatible alternative recommended.
- `/product/qa-stock-20261214-hidden` and `/laptops/qa-stock-precision-qaarchive` — 404, not a Homepage redirect.

The existing isolated branch was unarchived naturally by querying it. Its endpoint was verified before each fixture/configuration script; the tools' unrelated Neon project scope was not used. Ten labeled Laptop and nine Product QA fixtures were added only to this Preview branch. Existing Preview records/settings were not rewritten. Test restock transitions were restored, and the concurrency test reservation was released; its labeled inventory audit trail and Preview fixtures remain for owner review. No Order/Customer/TelegramPublication/LaptopTelegramPublication rows were created by HTTP QA. Migration count stayed 31.

Before the first Git push, only this feature branch's automatic deployment was temporarily blocked in vercel.json. Seven branch-scoped Preview variables were then configured: isolated DATABASE_URL/DIRECT_URL with read-only runtime, independent session secrets, Telegram send OFF and no bot/IndexNow key. The temporary Git deployment rule was removed; final vercel.json equals the recovered Production baseline. No Production variables, authentication protection or main policy changed.

### Test results

- **741 tests: 733 pass, zero failures, eight environment-specific skips.** This includes real HTTP tests against the isolated Preview DB and the existing inventory reservation service with two concurrent attempts for the last unit: exactly one succeeded. The reservation was released and QA stock restored.
- Cart/Order API rejects unavailable Laptop, ordinary Product and accessory before creating any customer/order rows. Successful paid checkout/payment was intentionally not submitted. Existing positive checkout/idempotency/domain coverage passes.
- Prisma Validate/Generate, TypeScript and production webpack build: PASS. No schema/migration edits, migrations, db push or seeds. Initial restricted-network font fetch failed; authorized network retry passed without changing fonts/code.
- ESLint: zero errors, 48 existing warnings. `git diff --check`: PASS.
- Cloud Preview: health/readiness and public/test pages 200; removed pages 404; protected Admin Product API 401. Expected Preview noindex/robots blocking/empty Sitemap and analytics exclusion remain intact. Public-production-policy Sitemap and indexability were separately tested in the local production build backed by the same Preview DB.
- Visual inspection on the local production build backed by the same isolated Preview DB: desktop1440, tablet768 and mobile390, RTL, unavailable labels, disabled controls, linked model/Product pages and recommendations. No page overflow observed. Legacy accessory images now remain in the gallery, metadata and schema when no newer gallery exists.

Real QA found and fixed two additional cases within this feature: unavailable Laptop checkout previously resolved the customer before checking device stock (the old transaction rolled back, but a read-only test exposed an attempted INSERT); validation now precedes writes. Empty/invalid-price variant sets now emit OutOfStock without a fabricated price.

### Lighthouse (lab, isolated Preview data)

| Page | Mobile Performance | Desktop Performance | Mobile CLS | Desktop CLS | Mobile LCP | Desktop LCP |
|---|---:|---:|---:|---:|---:|---:|
| Unavailable Laptop model | 71 | 94 | 0 | 0 | 7.88s | 1.60s |
| Unavailable Product | 74 | 98 | 0 | 0 | 7.36s | 0.72s |
| Unavailable Accessory | 91 | 99 | 0 | 0 | 3.30s | 0.66s |

All six runs: SEO100 and CLS0. These ran on localhost with the production build, synthetic Preview fixtures/placeholders and a remote Neon connection. Mobile LCP is **not good** in these local samples; document response was approximately 3.11s/2.33s/1.75s. Do not infer a Production CWV improvement or regression from these results or treat them as field data. A region-matched cloud/real-image performance comparison remains advisable before a separate Production decision. No arbitrary CLS spacer or fabricated content was introduced.

### Production safety

Production remains **11209782a2161434237d2fa14badafc9f349fed3**, deployment **dpl_AYW5Cwt9ED6sW9cK2LrY1vxRB2yE**, READY. Production health/readiness remain ok/ready. Production DB was inspected only with TLS and BEGIN READ ONLY: 31 applied migrations; existing public model slugs remain unchanged under the retention policy. No Production code deployment, data write, migration/seed, env change, business activity or Telegram request was performed. No origin/main change or force push. Homepage content/Title/H1 and general robots policy remain untouched.

Production rollout requires a separate explicit owner approval after Preview acceptance. Detailed test logs/raw private connection/source-recovery material are retained locally; only sanitized summaries are committed here.

## Changed feature files

- `docs/commerce/OUT-OF-STOCK-PAGES.md`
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
- `src/components/product/SimilarProducts.js`
- `src/components/product/SimilarProducts.module.css`
- `src/lib/indexnow.js`
- `src/lib/laptopSeoDomain.js`
- `src/lib/productCartDomain.js`
- `src/lib/productCartService.js`
- `src/lib/publicAccessories.js`
- `src/lib/publicCatalog.js`
- `src/lib/publicLaptopSeo.js`
- `src/lib/publicOrders.js`
- `src/lib/publicRecommendations.js`
- `src/lib/publicSeoData.js`
- `src/lib/similarRecommendations.js`
- `tests/catalogSearchSeoFoundation.test.mjs`
- `tests/laptopComplete.test.mjs`
- `tests/outOfStockPages.test.mjs`
- `tests/outOfStockPreview.test.mjs`
- `tests/seoGrowthFoundation.test.mjs`
