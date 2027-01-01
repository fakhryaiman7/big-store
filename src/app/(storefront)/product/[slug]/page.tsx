import { notFound } from "next/navigation";
import { prisma } from "@/lib/prisma";
import { getLocale } from "@/lib/i18n";
import { getSiteSettings } from "@/lib/cms";
import { PUBLIC_PRODUCT_SELECT } from "@/lib/public-selects";
import ProductDetailClient from "@/components/storefront/ProductDetailClient";

export const dynamic = "force-dynamic";

export default async function ProductDetailPage({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params;
  const [locale, settings, product] = await Promise.all([
    getLocale(),
    getSiteSettings(),
    prisma.product.findUnique({
      where: { slug, isActive: true },
      select: {
        ...PUBLIC_PRODUCT_SELECT,
        category: { select: { slug: true, nameAr: true, nameEn: true } },
        images: { orderBy: [{ isPrimary: "desc" }, { sortOrder: "asc" }] },
        variants: { orderBy: { sku: "asc" } },
        packTiers: { where: { isActive: true }, orderBy: { minQuantity: "asc" } },
      },
    }),
  ]);

  if (!product) notFound();

  return (
    <ProductDetailClient
      product={product}
      locale={locale}
      messengerUrl={settings.contact.messengerUrl}
    />
  );
}
