-- CreateEnum
CREATE TYPE "OrderSource" AS ENUM ('WEBSITE', 'MESSENGER', 'FACEBOOK', 'PHONE');

-- CreateEnum
CREATE TYPE "AdPlatform" AS ENUM ('FACEBOOK_ADS', 'INSTAGRAM_ADS', 'TIKTOK_ADS', 'OTHER');

-- DropForeignKey
ALTER TABLE "Order" DROP CONSTRAINT "Order_userId_fkey";

-- AlterTable
ALTER TABLE "Order" ALTER COLUMN "userId" DROP NOT NULL,
ADD COLUMN "orderSource" "OrderSource" NOT NULL DEFAULT 'WEBSITE';

-- CreateTable
CREATE TABLE "AdSpend" (
    "id" TEXT NOT NULL,
    "spendDate" TIMESTAMP(3) NOT NULL,
    "platform" "AdPlatform" NOT NULL DEFAULT 'FACEBOOK_ADS',
    "campaignName" TEXT,
    "amountMinor" INTEGER NOT NULL,
    "notes" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "AdSpend_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "Order_orderSource_idx" ON "Order"("orderSource");

-- CreateIndex
CREATE INDEX "AdSpend_spendDate_idx" ON "AdSpend"("spendDate");

-- CreateIndex
CREATE INDEX "AdSpend_platform_idx" ON "AdSpend"("platform");

-- AddForeignKey
ALTER TABLE "Order" ADD CONSTRAINT "Order_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE SET NULL ON UPDATE CASCADE;
