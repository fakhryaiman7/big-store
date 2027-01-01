-- AlterTable
ALTER TABLE "Product" ADD COLUMN "costPriceMinor" INTEGER NOT NULL DEFAULT 0;

-- AlterTable
ALTER TABLE "OrderItem" ADD COLUMN "unitCostMinor" INTEGER NOT NULL DEFAULT 0;
