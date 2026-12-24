-- Additive only. No backfill or reinterpretation of historical prices/orders.
ALTER TABLE "Product" ADD COLUMN "discountPolicy" JSONB;
ALTER TABLE "ProductVariant" ADD COLUMN "discountPolicy" JSONB;
ALTER TABLE "Laptop" ADD COLUMN "discountPolicy" JSONB;
ALTER TABLE "OrderItem" ADD COLUMN "pricingSnapshot" JSONB;
ALTER TABLE "Product" ADD CONSTRAINT "Product_discountPolicy_object" CHECK ("discountPolicy" IS NULL OR jsonb_typeof("discountPolicy") IN ('object', 'null'));
ALTER TABLE "ProductVariant" ADD CONSTRAINT "ProductVariant_discountPolicy_object" CHECK ("discountPolicy" IS NULL OR jsonb_typeof("discountPolicy") IN ('object', 'null'));
ALTER TABLE "Laptop" ADD CONSTRAINT "Laptop_discountPolicy_object" CHECK ("discountPolicy" IS NULL OR jsonb_typeof("discountPolicy") IN ('object', 'null'));
