import { Suspense } from "react";
import { prisma } from "@/lib/prisma";
import { getLocale } from "@/lib/i18n";
import { mergeOrderedSizes } from "@/lib/format";
import { PUBLIC_PRODUCT_SELECT, PUBLIC_VARIANT_SELECT } from "@/lib/public-selects";
import CatalogClient from "@/components/storefront/CatalogClient";
import type { Prisma } from "@prisma/client";

export const dynamic = "force-dynamic";

export default async function OffersPage({
  searchParams,
}: {
  searchParams: Promise<{ category?: string; size?: string; sort?: string }>;
}) {
  const sp = await searchParams;
  const locale = await getLocale();

  const where: Prisma.ProductWhereInput = {
    isActive: true,
    category: {
      isVisible: true,
      isComingSoon: false,
      ...(sp.category ? { slug: sp.category } : {}),
    },
    OR: [{ isOnOffer: true }, { compareAtPriceMinor: { not: null } }],
  };

  if (sp.size) {
    where.variants = { some: { size: sp.size } };
  }

  const [products, categories, variants] = await Promise.all([
    prisma.product.findMany({
      where,
      orderBy: [{ isFeatured: "desc" }, { sortOrder: "asc" }],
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

  return (
    <Suspense fallback={<div className="py-20 text-center text-[#6B6560]">جاري التحميل…</div>}>
      <CatalogClient
        products={products}
        categories={categories}
        sizes={mergeOrderedSizes(variants.map((v) => v.size))}
        locale={locale}
        offersOnlyPage
      />
    </Suspense>
  );
}
