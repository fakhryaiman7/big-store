# Stage 1 — Architecture, Database Schema, Seed Data & Auth Foundation

> **Prerequisite**: Read `00-START-HERE.md`, `specs/DESIGN-AND-CATALOG-SPEC.md`, and `specs/PAYMENT-RECORDS-AND-INVOICE-SPEC.md` first.
> **MCP Requirement**: Use **Context7 MCP** to verify the latest syntax for the installed Next.js and Prisma versions before scaffolding.

---

## 1. Phase 0 — Brief Planning Gate (Fast & Actionable)

Before scaffolding files, output a concise **1-page technical plan** covering:
- Detected Node/Next.js/Prisma versions & database connection mode (Docker `postgres:17` locally + Supabase/Neon for Vercel).
- Confirmation of all database models listed below.
- Confirmation of the 12-image seed budget.
If the workspace is empty and no blocker exists, proceed immediately to scaffold Stage 1 after printing the concise plan.

---

## 2. Tech Stack

- **Framework**: Next.js (App Router, TypeScript strict mode, Tailwind CSS).
- **Database**: PostgreSQL + Prisma ORM.
- **Auth & Security**:
  - Unified `User` model (`role: CUSTOMER | ADMIN`).
  - Password hashing via Node `crypto.scrypt` or `bcryptjs` (never plaintext).
  - Signed HTTP-only session cookie (`SameSite=Lax`, `Secure` in production).
  - `RateLimitBucket` table for login, register, and order creation throttling.
- **File Uploads (Product Images, CMS Banners, Transfer Receipts)**:
  - Build a clean `/api/admin/upload` endpoint supporting real image uploads (`jpg`, `jpeg`, `png`, `webp`, max 5MB, MIME + magic-byte validation).
  - Persist uploaded files via Vercel Blob / Supabase Storage when env keys are configured, with automatic fallback to `public/uploads/` in local dev (or base64/DB-backed `MediaAsset` table so uploads work seamlessly on serverless Vercel without losing files!). **Recommended for zero-config Vercel reliability**: Store uploaded images in a `MediaAsset` table or Vercel Blob/Supabase Storage served via `/api/media/[id]` with proper `Cache-Control: public, max-age=31536000, immutable` headers.

---

## 3. Complete Prisma Schema (Required Models)

Implement every model below cleanly with proper indexes and relations:

1. **`User`**: `id`, `name`, `email` (unique), `phone`, `passwordHash`, `role` (`CUSTOMER | ADMIN`), `createdAt`, `updatedAt`.
2. **`Session`**: `id`, `tokenHash` (unique), `userId`, `expiresAt`, `createdAt`.
3. **`Address`**: `id`, `userId`, `label`, `governorateId`, `city`, `street`, `building`, `notes`, `isDefault`.
4. **`Category`**: `id`, `slug` (unique), `nameAr`, `nameEn`, `imageUrl`, `sortOrder`, `isVisible` (Boolean, default true), `isComingSoon` (Boolean, default false), `comingSoonBadgeAr` (default `"قريباً"`), `comingSoonBadgeEn` (default `"Coming Soon"`).
5. **`Product`**:
   - `id`, `slug` (unique), `categoryId`, `titleAr`, `titleEn`, `descriptionAr`, `descriptionEn`, `fabricCareAr`, `fabricCareEn`.
   - `priceMinor` (Int — current selling price in piasters), `compareAtPriceMinor` (Int? — "before" price in piasters).
   - `isFeatured` (Boolean), `isOnOffer` (Boolean), `isActive` (Boolean, default true), `sortOrder`.
   - Relations: `images: ProductImage[]`, `variants: ProductVariant[]`, `packTiers: ProductPackTier[]`.
6. **`ProductImage`**: `id`, `productId`, `url`, `altAr`, `altEn`, `isPrimary` (Boolean), `sortOrder`.
7. **`ProductVariant`**: `id`, `productId`, `sku` (unique), `size` (e.g., `M`, `L`, `XL`, `XXL`, `3XL`, `4XL`, `5XL`, `ONE_SIZE`), `colorNameAr`, `colorNameEn`, `colorHex`, `stock` (Int, default 0).
8. **`ProductPackTier`** (Wholesale multi-pack deals like Monaliza: 1 pc = 250, 3 pcs = 700, 4 pcs = 900):
   - `id`, `productId`, `minQuantity` (Int, e.g. 3, 4), `packPriceMinor` (Int, total price for that bundle quantity), `labelAr`, `labelEn`, `isActive`.
9. **`ShippingGovernorate`** (All 27 Egyptian Governorates + Cairo/Giza Outskirts):
   - `id`, `code` (unique), `nameAr`, `nameEn`, `shippingFeeMinor` (Int), `estimatedDaysAr` (e.g. `"2-3 أيام"`), `estimatedDaysEn`, `isActive` (Boolean, default true), `sortOrder`.
10. **`Coupon`**:
    - `id`, `code` (unique, uppercase), `discountType` (`PERCENT | FIXED`), `discountValue` (Int — percent 1..100 or fixed minor units), `minOrderMinor` (Int?), `maxUses` (Int?), `usedCount` (Int, default 0), `expiresAt` (DateTime?), `isActive` (Boolean, default true).
11. **`Order` (Full Shipment & Waybill Fields for Settlements & PDF Invoice)**:
    - `id`, `orderNumber` (unique, e.g., `BS-1001`), `userId` (FK to `User`), `merchantCode` (String?, optional `كود التاجر`), `waybillNumber` (String?, `رقم البوليصة`), `pickupReceiptNumber` (String?, `رقم سند بيك اب`).
    - Recipient snapshot: `recipientName`, `recipientPhone`, `recipientPhoneAlt` (String?), `governorateId`, `governorateNameAr`, `areaCity`, `addressLine`.
    - Shipping & Status:
      - `shippingPayer` (`RECIPIENT | SENDER` → `"على المستلم"` / `"على الراسل"`).
      - `shipmentStatus` (`PENDING | CONFIRMED | SHIPPED | DELIVERED | PARTIAL_RETURN | RETURNED | RETURNED_TO_SENDER | CANCELLED` mapped cleanly to the exact Arabic labels in `specs/PAYMENT-RECORDS-AND-INVOICE-SPEC.md`).
    - Financials (all integer minor units):
      - `subtotalMinor`, `discountMinor`, `couponCode`, `entryTotalMinor` (`إجمالي الشحنة عند الإدخال`), `collectedTotalMinor` (`الإجمالي` actually collected), `shippingFeeMinor` (`قيمة الشحن`).
    - `paymentMethod` (default `COD`), `customerNotes`, `adminNotes` (`ملاحظات` printed on invoice).
    - `paymentRecordId` (FK to `PaymentRecord?` — links order to its settlement batch).
    - Relations: `items: OrderItem[]`.
12. **`OrderItem`**: `id`, `orderId`, `productId`, `variantId`, `titleAr`, `titleEn`, `size`, `colorNameAr`, `quantity`, `unitPriceMinor`, `lineTotalMinor`, `imageUrl`.
13. **`PaymentRecord` (`سجلات السداد`)**:
    - `id`, `code` (unique Int or String, e.g., `4494`), `recordDate` (DateTime), `paidFrom` (String, default `"من الشركة"`), `paidTo` (String, default `"للعميل"`), `amountMinor` (Int — net settlement total), `notes` (String, e.g. `"تم - 18"`), `transferImageUrl` (String? — `صورة التحويل`), `paymentMethodLabel` (String — `طريقة السداد`, e.g. `"إنستا باي — هاني عشم الله"`), `clientDisplayName` (String — e.g. `"هاني عشم الله ( BIG STORE )"`), `createdAt`, `updatedAt`.
    - Relations: `orders: Order[]`.
14. **`SiteSetting` (Total CMS Control)**:
    - `key` (String, `@id`), `group` (`BRAND | HERO | ANNOUNCEMENT | PROMO_BANNER | TRUST_BAR | CONTACT | INVOICE | FOOTER`), `valueJson` (Json), `updatedAt`.
15. **`MediaAsset`**: `id`, `filename`, `mimeType`, `data` (Bytes), `createdAt` (enables reliable serverless image upload without external S3 setup).
16. **`RateLimitBucket`**: `key` (`@id`), `count`, `resetAt`.

---

## 4. Seed Data (`prisma/seed.ts`)

Seed realistic, immediately testable **BIG STORE** data:
- **Admin User**: `admin@bigstore.eg` / `Admin123!` (`role: ADMIN`).
- **Demo Customer**: `customer@bigstore.eg` / `Customer123!` (`role: CUSTOMER`) with 1 saved Egyptian address.
- **4 Categories**: `دفايات رجالي`, `دفايات حريمي`, `ملابس شتوي`, `مستحضرات التجميل` (`isComingSoon: true`).
- **8–10 Real BIG STORE Products** from `specs/DESIGN-AND-CATALOG-SPEC.md` (including Monaliza men's warmer with 1/3/4-piece pack tiers, bunny fleece women's hoodie 370 EGP before 450 EGP, 5XL velvet pants, winter hoodie & sweatpants sets) using at most **12 unique WebP images** total.
- **All 27 Egyptian Governorates + Cairo/Giza Outskirts** pre-seeded with the exact rates from `specs/DESIGN-AND-CATALOG-SPEC.md`.
- **2 Coupons**: `BIG10` (10% off), `SAVE50` (50 EGP off orders ≥ 500 EGP).
- **2 Sample Payment Records (`سجلات السداد`)**: Including Record `#4494` (`30/12/2026`, `8,365.00 EGP`, `تم - 18`) with realistic linked sample orders covering `تم التسليم`, `مرتجع`, `مرتجع جزئي`, and `تم التسليم المرتجع للراسل` so the 13-column invoice can be previewed and printed immediately!
- **Full `SiteSetting` CMS defaults** for Hero, Announcement Bar, Promo Banner, Trust Bar, WhatsApp/Facebook, and Invoice Header.

---

## 5. Stage 1 Verification Gate

Run `npx prisma migrate dev` (or `db push`), `npx prisma db seed`, and `npx tsc --noEmit`. Verify zero errors before moving to Stage 2.
