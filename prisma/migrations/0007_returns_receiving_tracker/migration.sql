ALTER TABLE "Order"
  ADD COLUMN "returnReceivedByMerchant" BOOLEAN NOT NULL DEFAULT false,
  ADD COLUMN "returnReceivedAt" TIMESTAMP(3),
  ADD COLUMN "returnReceiptNote" TEXT,
  ADD COLUMN "returnRestockedAt" TIMESTAMP(3);

CREATE INDEX "Order_shipmentStatus_returnReceivedByMerchant_idx"
  ON "Order"("shipmentStatus", "returnReceivedByMerchant");
