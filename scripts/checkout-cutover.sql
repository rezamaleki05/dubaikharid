-- Operator bootstrap, compatible with both ledger 31 and 32. Install once.
BEGIN;
SET LOCAL lock_timeout = '5s';
CREATE SCHEMA dk_cutover;
REVOKE ALL ON SCHEMA dk_cutover FROM PUBLIC;
CREATE TABLE dk_cutover.control (
  singleton boolean PRIMARY KEY DEFAULT true CHECK (singleton),
  paused boolean NOT NULL DEFAULT true,
  pricing_xid bigint
);
INSERT INTO dk_cutover.control DEFAULT VALUES;

CREATE FUNCTION dk_cutover.guard() RETURNS trigger LANGUAGE plpgsql AS $$
DECLARE
  gate dk_cutover.control%ROWTYPE;
  before_row jsonb := to_jsonb(OLD);
  after_row jsonb := to_jsonb(NEW);
BEGIN
  IF TG_TABLE_NAME = 'Setting' AND NOT EXISTS (
    SELECT FROM unnest(ARRAY[before_row->>'key', after_row->>'key']) k
    WHERE k IN ('aed_toman_rate','commissionPercent','shipping_cost_per_kg','minWeightClass','roundingMethod','shippingBaseRate','shippingPerKg','freeShippingThreshold','minOrderAed')
       OR k LIKE 'profit:%' OR k LIKE 'cost:%'
  ) THEN
    RETURN COALESCE(NEW, OLD);
  END IF;
  IF TG_TABLE_NAME IN ('Laptop','WarehouseItem','PurchaseRequest') AND TG_OP = 'UPDATE'
     AND NOT EXISTS (
       SELECT FROM unnest(ARRAY['priceToman','discountPolicy','purchasePriceAed','extraCostsAed',
         'price','discountPercent','weightKg','finalToman','priceAed','weight','quantity']) k
       WHERE before_row->k IS DISTINCT FROM after_row->k
     ) THEN
    RETURN NEW;
  END IF;
  IF TG_TABLE_NAME = 'PurchaseRequest' AND TG_OP = 'INSERT' AND (after_row->>'finalToman') IS NULL THEN
    RETURN NEW;
  END IF;
  SELECT * INTO STRICT gate FROM dk_cutover.control WHERE singleton FOR SHARE;
  IF TG_TABLE_NAME = 'Order' THEN
    IF gate.paused OR current_setting('dk_cutover.order_v2',true) IS DISTINCT FROM 'on' THEN
      RAISE EXCEPTION 'CHECKOUT_MAINTENANCE';
    END IF;
  ELSIF gate.paused AND gate.pricing_xid IS DISTINCT FROM txid_current() THEN
    RAISE EXCEPTION 'PRICING_MAINTENANCE';
  END IF;
  RETURN COALESCE(NEW, OLD);
END;
$$;
CREATE TRIGGER dk_new_order BEFORE INSERT ON public."Order"
FOR EACH ROW EXECUTE FUNCTION dk_cutover.guard();
DO $$
DECLARE t text;
BEGIN
  FOREACH t IN ARRAY ARRAY['Product','ProductVariant','Laptop','WarehouseItem','Setting','PurchaseRequest'] LOOP
    EXECUTE format('CREATE TRIGGER dk_price BEFORE INSERT OR UPDATE OR DELETE ON public.%I FOR EACH ROW EXECUTE FUNCTION dk_cutover.guard()', t);
  END LOOP;
END;
$$;
COMMIT;
