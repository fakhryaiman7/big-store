import { Suspense } from "react";
import { prisma } from "@/lib/prisma";
import { getLocale } from "@/lib/i18n";
import { mergeOrderedSizes } from "@/lib/format";
import { PUBLIC_PRODUCT_SELECT, PUBLIC_VARIANT_SELECT } from "@/lib/public-selects";
import CatalogClient from "@/components/storefront/CatalogClient";
import type { Prisma } from "@prisma/client";

export const dynamic = "force-dynamic";

export default async function ShopPage({
  searchParams,
}: {
  searchParams: Promise<{ category?: string; size?: string; sort?: string; offersOnly?: string; q?: string }>;
}) {
  const sp = await searchParams;
  const locale = await getLocale();

  if (sp.category) {
    const requestedCat = await prisma.category.findUnique({
      where: { slug: sp.category },
      select: { nameAr: true, nameEn: true, isComingSoon: true, comingSoonBadgeAr: true, comingSoonBadgeEn: true },
    });
    if (requestedCat?.isComingSoon) {
      return (
        <div className="max-w-3xl mx-auto px-4 sm:px-6 py-20 text-center">
          <span className="inline-block px-3.5 py-1 rounded-full bg-[#FDF4F1] text-[#B86B77] text-xs font-bold mb-3">
            {locale === "ar" ? requestedCat.comingSoonBadgeAr : requestedCat.comingSoonBadgeEn}
          </span>
          <h1 className="text-3xl font-extrabold text-[#1C1917] mb-2">
            {locale === "ar" ? requestedCat.nameAr : requestedCat.nameEn}
          </h1>
          <p className="text-sm sm:text-base text-[#6B6560]">
            {locale === "ar"
              ? "نجهز لكم تشكيلة مميزة في هذا القسم قريباً جداً بسعر الجملة."
              : "We are preparing a curated collection in this category at wholesale prices, launching soon."}
          </p>
        </div>
      );
    }
  }

  const where: Prisma.ProductWhereInput = {
    isActive: true,
    category: {
      isVisible: true,
      isComingSoon: false,
      ...(sp.category ? { slug: sp.category } : {}),
    },
  };

  if (sp.offersOnly === "true") {
    where.OR = [{ isOnOffer: true }, { compareAtPriceMinor: { not: null } }];
  }
  if (sp.q) {
    where.AND = [
      {
        OR: [
          { titleAr: { contains: sp.q, mode: "insensitive" } },
          { titleEn: { contains: sp.q, mode: "insensitive" } },
        ],
      },
    ];
  }
  if (sp.size) {
    where.variants = { some: { size: sp.size } };
  }

  let orderBy: Prisma.ProductOrderByWithRelationInput[] = [
    { isFeatured: "desc" },
    { sortOrder: "asc" },
  ];
  if (sp.sort === "price_asc") orderBy = [{ priceMinor: "asc" }];
  if (sp.sort === "price_desc") orderBy = [{ priceMinor: "desc" }];
  if (sp.sort === "newest") orderBy = [{ createdAt: "desc" }];

  const [products, categories, variants] = await Promise.all([
    prisma.product.findMany({
      where,
      orderBy,
      select: {
        ...PUBLIC_PRODUCT_SELECT,
        images: { orderBy: [{ isPrimary: "desc" }, { sortOrder: "asc" }] },
        variants: { orderBy: { sku: "asc" }, select: PUBLIC_VARIANT_SELECT },
        packTiers: { where: { isActive: true }, orderBy: { minQuantity: "asc" } },
      },
    }),
    prisma.category.findMany({
      where: { isVisible: true, isComingSoon: false },
      orderBy: { sortOrder: "asc" },
      select: { slug: true, nameAr: true, nameEn: true },
    }),
    prisma.productVariant.findMany({ select: { size: true }, distinct: ["size"] }),
  ]);

  if (sp.sort === "discount") {
    products.sort((a, b) => {
      const da = a.compareAtPriceMinor ? (a.compareAtPriceMinor - a.priceMinor) / a.compareAtPriceMinor : 0;
      const db = b.compareAtPriceMinor ? (b.compareAtPriceMinor - b.priceMinor) / b.compareAtPriceMinor : 0;
      return db - da;
    });
  }

  return (
    <Suspense fallback={<div className="py-20 text-center text-[#6B6560]">جاري التحميل…</div>}>
      <CatalogClient
        products={products}
        categories={categories}
        sizes={mergeOrderedSizes(variants.map((v) => v.size))}
        locale={locale}
      />
    </Suspense>
  );
}
