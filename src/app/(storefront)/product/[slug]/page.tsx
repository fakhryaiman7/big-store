import { notFound } from "next/navigation";
import { prisma } from "@/lib/prisma";
import { getLocale } from "@/lib/i18n";
import { getSiteSettings, type SizeGuideRow } from "@/lib/cms";
import { getCurrentSession } from "@/lib/auth";
import { PUBLIC_PRODUCT_SELECT, PUBLIC_VARIANT_SELECT } from "@/lib/public-selects";
import ProductDetailClient from "@/components/storefront/ProductDetailClient";
import ProductReviewsSection from "@/components/storefront/ProductReviewsSection";

export const dynamic = "force-dynamic";

export default async function ProductDetailPage({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params;
  let decodedSlug = slug;
  try {
    decodedSlug = decodeURIComponent(slug);
  } catch {
    decodedSlug = slug;
  }
  const [locale, settings, session, product] = await Promise.all([
    getLocale(),
    getSiteSettings(),
    getCurrentSession(),
    prisma.product.findUnique({
      where: { slug: decodedSlug, isActive: true },
      select: {
        ...PUBLIC_PRODUCT_SELECT,
        category: { select: { slug: true, nameAr: true, nameEn: true } },
        images: { orderBy: [{ isPrimary: "desc" }, { sortOrder: "asc" }] },
        variants: { orderBy: { sku: "asc" }, select: PUBLIC_VARIANT_SELECT },
        packTiers: { where: { isActive: true }, orderBy: { minQuantity: "asc" } },
      },
    }),
  ]);

  if (!product) notFound();

  const [approvedReviews, deliveredOrder, existingReview] = await Promise.all([
    prisma.review.findMany({
      where: { productId: product.id, isApproved: true },
      orderBy: { createdAt: "desc" },
      select: {
        id: true,
        customerName: true,
        rating: true,
        comment: true,
        screenshotUrl: true,
        createdAt: true,
      },
    }),
    session
      ? prisma.order.findFirst({
          where: {
            userId: session.userId,
            shipmentStatus: "DELIVERED",
            items: { some: { productId: product.id } },
          },
          select: { id: true },
        })
      : Promise.resolve(null),
    session
      ? prisma.review.findFirst({
          where: { userId: session.userId, productId: product.id },
          select: { id: true },
        })
      : Promise.resolve(null),
  ]);

  const customRows = Array.isArray(product.sizeGuideJson)
    ? (product.sizeGuideJson as unknown as SizeGuideRow[]).filter(
        (r) => r && typeof r.size === "string" && typeof r.weightAr === "string"
      )
    : [];
  const sizeGuideRows = customRows.length > 0 ? customRows : settings.sizeGuide.rows;

  return (
    <>
      <ProductDetailClient
        product={product}
        locale={locale}
        messengerUrl={settings.contact.messengerUrl}
        sizeGuideRows={sizeGuideRows}
      />
      <ProductReviewsSection
        productId={product.id}
        initialReviews={approvedReviews.map((r) => ({
          ...r,
          createdAt: r.createdAt.toISOString(),
        }))}
        canSubmit={Boolean(session && deliveredOrder && !existingReview)}
        locale={locale}
      />
    </>
  );
}
