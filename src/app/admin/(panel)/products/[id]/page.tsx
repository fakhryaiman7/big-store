import { notFound } from "next/navigation";
import { prisma } from "@/lib/prisma";
import ProductEditorClient from "@/components/admin/ProductEditorClient";

export const dynamic = "force-dynamic";

export default async function EditProductPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  const [product, categories] = await Promise.all([
    prisma.product.findUnique({
      where: { id },
      include: {
        images: { orderBy: [{ isPrimary: "desc" }, { sortOrder: "asc" }] },
        variants: { orderBy: { sku: "asc" } },
        packTiers: { orderBy: { minQuantity: "asc" } },
      },
    }),
    prisma.category.findMany({ orderBy: { sortOrder: "asc" }, select: { id: true, nameAr: true } }),
  ]);

  if (!product) notFound();

  return (
    <ProductEditorClient
      categories={categories}
      initial={{
        id: product.id,
        titleAr: product.titleAr,
        titleEn: product.titleEn,
        slug: product.slug,
        categoryId: product.categoryId,
        descriptionAr: product.descriptionAr,
        descriptionEn: product.descriptionEn,
        fabricCareAr: product.fabricCareAr ?? "",
        fabricCareEn: product.fabricCareEn ?? "",
        priceEgp: String(product.priceMinor / 100),
        compareAtEgp: product.compareAtPriceMinor ? String(product.compareAtPriceMinor / 100) : "",
        costPriceEgp: String(product.costPriceMinor / 100),
        sizeGuideRows: Array.isArray(product.sizeGuideJson)
          ? (product.sizeGuideJson as Array<{ size: string; weightAr: string; weightEn?: string }>).map((r) => ({
              size: r.size,
              weightAr: r.weightAr,
              weightEn: r.weightEn || r.weightAr,
            }))
          : [],
        isFeatured: product.isFeatured,
        isOnOffer: product.isOnOffer,
        isActive: product.isActive,
        images: product.images.map((i) => ({ url: i.url, altAr: i.altAr, altEn: i.altEn, isPrimary: i.isPrimary })),
        variants: product.variants.map((v) => ({
          id: v.id,
          sku: v.sku,
          size: v.size,
          colorNameAr: v.colorNameAr,
          colorNameEn: v.colorNameEn,
          colorHex: v.colorHex,
          stock: v.stock,
          priceEgp: v.priceMinor !== null ? String(v.priceMinor / 100) : "",
          costPriceEgp: v.costPriceMinor !== null ? String(v.costPriceMinor / 100) : "",
        })),
        packTiers: product.packTiers.map((t) => ({
          minQuantity: t.minQuantity,
          packPriceEgp: String(t.packPriceMinor / 100),
          labelAr: t.labelAr,
          labelEn: t.labelEn,
        })),
      }}
    />
  );
}
