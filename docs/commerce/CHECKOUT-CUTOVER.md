# Checkout cutover and rollback

The baseline 4f267e79 ignores EXACT and scheduled policies and omits expectedTotalToman. Migration 32 only adds nullable JSON columns and shape checks. Never serve the baseline against populated new policies. A stale browser is safe only when requests reach the new server.

1. Verify live SHA, direct Neon endpoint and ledger (31 successful, no failures), active offers, stock, four receipt IDs and old amounts. Back up and verify a restored clone. Record current aliases, order/payment identifiers and transaction boundary. Stop on drift.
2. Using a trusted operator on the verified direct endpoint, install `scripts/checkout-cutover.sql` once with psql ON_ERROR_STOP=1. This separate SQL bootstrap is required before using this build on **every** database, including fresh dev databases. It starts paused. Test on the restored clone first. The app role must be able to lock the control row. Keep control access out of HTTP and Settings. Never grant end users SQL access. Use the default public application schema. Verify all seven triggers are enabled and attached before continuing.
3. Installation takes transactional DDL locks. Stop on timeout and verify state before retry. Once installed, pause again as needed using the transaction below. Existing writers holding shared locks finish before pause commits. Verify paused from a fresh connection. Recheck active orders, price and stock fingerprints after draining. Abort on drift. Avoid scheduled discount boundaries during the window. A pause freezes writes, not the clock.
4. Run only migration 20261222000000_unified_discount_policies. Verify ledger 32, no failures and null new columns. Build the reviewed commit with Production settings. Never promote Preview credentials. Switch all production aliases while paused. Verify health, readiness, version, existing payment access and 503 responses. An older server may return a generic error until replaced. Its INSERT is blocked even after reopening because it lacks the transaction-local marker. Retire old admin writers and stop stale workers before reopening.
5. In one SERIALIZABLE transaction on a single connection use the pricing protocol below. Recheck variant IDs, retail, old final (each exactly 1,000,000 below new), absent costs, stock and visibility. Save before-images. Use fixed Toman, separate shipping 415,000 each, no extra fees or rate edit. Apply the four reviewed EXACT policies and cost records only. Confirm retail, inventory, visibility, margin and historical snapshots unchanged except intended fields. After commit invalidate catalog caches. Verify public prices, availability, schema, checkout maintenance, payment continuity, order and payment deltas. No real test orders, sends or payments. Reopen only after verification. Verify stale totals return 409 and require explicit review.

| Variant | Purchase Toman | Final Toman |
|---|---:|---:|
| cmuucn88l000a04ldnsluetvu | 72,608,400 | 78,922,000 |
| cmuudp9zt000e04l3uqh4b2ab | 26,294,400 | 36,745,000 |
| cmvdz3xxm000a07le8vfxh9h9 | 12,367,000 | 13,800,000 |
| cmwjqkhrq000c07i4ua3kc5mp | 7,387,000 | 9,120,000 |

## Operator controls

```sql
BEGIN;
SET LOCAL lock_timeout='10s';
UPDATE dk_cutover.control SET paused=true WHERE singleton AND pricing_xid IS NULL RETURNING *;
-- Require exactly one row. For reopening only, substitute paused=false above.
COMMIT;
SELECT * FROM dk_cutover.control;
```

```sql
BEGIN ISOLATION LEVEL SERIALIZABLE;
SET LOCAL lock_timeout='10s';
UPDATE dk_cutover.control SET pricing_xid=txid_current()
 WHERE singleton AND paused AND pricing_xid IS NULL RETURNING *;
-- Require exactly one row. Recheck and apply reviewed pricing DML here.
-- This transaction still cannot insert orders. Require exactly one row below.
UPDATE dk_cutover.control SET pricing_xid=NULL
 WHERE singleton AND paused AND pricing_xid=txid_current() RETURNING *;
-- COMMIT only after successful verification, otherwise ROLLBACK.
ROLLBACK;
```

A disconnected uncommitted transaction rolls back. On uncertain commit inspect control and before-images first. No automatic reopening. The marker is internal to order transactions and never taken from a client. Existing orders, receipt verification and status updates remain outside new-order admission. During a pause catalog and variant writes are conservatively frozen, including non-price fields. New clients receive 503 with retry guidance. Retry after refreshing totals using the original idempotency key. Account requests with an order reuse that order. There is no live online gateway callback implementation in this build.

## Recovery

Pause and drain again. Reconcile subsequent orders, reservations, payments and snapshots. Prefer a forward fix retaining the gate. Restore only unchanged rollout-owned prices and cost settings from before-images under the same pricing lock. Keep additive columns. Never restore the full DB over newer transactions. If any EXACT, scheduled, inherited or other new policies remain, stay on compatible code. To abandon the rollout entirely, only after restoring legacy compatibility, routing back to the verified baseline and checking all new writes, remove the seven named triggers in a single locked transaction before resuming legacy checkout. Drop dk_new_order on Order and dk_price on Product, ProductVariant, Laptop, WarehouseItem, Setting and PurchaseRequest. Keep the control schema for investigation. Do not simply set paused=false on legacy code. It cannot set the marker.

## Preview rehearsal

Use the isolated branch only. Run `node scripts/qa-checkout-cutover.mjs` with its verified DIRECT_URL while open, outside the regression suite. The probe toggles admission, verifies PostgreSQL blocking PIDs, rolls back business DML and restores the initial open state. If interrupted check the actual control row before retrying.

## QA boundaries

The isolated integration suite uses synthetic records only. Replay returns an already committed order after identity checks, without a new reservation. New submissions require canonical positive integer Toman totals. A mismatch returns PRICE_CHANGED with a server amount for explicit confirmation. The old UI must reload.

The 13 optional checks require dedicated fixtures or separate HTTP targets. They cover accessory outbox/constraints and catalog replay (2), laptop 5530/7510 metadata, redirects and unknown-model noindex (4), laptop publication persistence (1), out-of-stock storefront and inventory concurrency (2), admin source round trip (1), and landing, shoe and guide SSR (3). Related coverage in the isolated pricing suite does not replace these checks. No migration replay on shared production data, live gateway payment or Telegram send belongs to this QA.
