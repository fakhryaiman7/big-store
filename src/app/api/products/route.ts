import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { PUBLIC_PRODUCT_SELECT, PUBLIC_VARIANT_SELECT } from "@/lib/public-selects";
import type { Prisma } from "@prisma/client";

export async function GET(req: Request) {
  const { searchParams } = new URL(req.url);
  const categorySlug = searchParams.get("category") || undefined;
  const q = searchParams.get("q")?.trim() || undefined;
  const size = searchParams.get("size")?.trim() || undefined;
  const color = searchParams.get("color")?.trim() || undefined;
  const offersOnly = searchParams.get("offersOnly") === "true";
  const sort = searchParams.get("sort") || "featured";
  const minPrice = Number(searchParams.get("minPrice") || 0);
  const maxPrice = Number(searchParams.get("maxPrice") || 0);

  const where: Prisma.ProductWhereInput = {
    isActive: true,
    category: {
      isVisible: true,
      isComingSoon: false,
      ...(categorySlug ? { slug: categorySlug } : {}),
    },
  };

  if (offersOnly) {
    where.OR = [{ isOnOffer: true }, { compareAtPriceMinor: { not: null } }];
  }

  if (q) {
    const searchOr: Prisma.ProductWhereInput[] = [
      { titleAr: { contains: q, mode: "insensitive" } },
      { titleEn: { contains: q, mode: "insensitive" } },
      { descriptionAr: { contains: q, mode: "insensitive" } },
      { descriptionEn: { contains: q, mode: "insensitive" } },
    ];
    where.AND = [...(Array.isArray(where.AND) ? where.AND : []), { OR: searchOr }];
  }

  if (minPrice > 0) {
    where.priceMinor = { ...(where.priceMinor as object), gte: Math.round(minPrice * 100) };
  }
  if (maxPrice > 0) {
    where.priceMinor = { ...(where.priceMinor as object), lte: Math.round(maxPrice * 100) };
  }

  if (size || color) {
    where.variants = {
      some: {
        ...(size ? { size } : {}),
        ...(color ? { colorNameAr: color } : {}),
      },
    };
  }

  let orderBy: Prisma.ProductOrderByWithRelationInput[] = [
    { isFeatured: "desc" },
    { sortOrder: "asc" },
    { createdAt: "desc" },
  ];
  if (sort === "price_asc") orderBy = [{ priceMinor: "asc" }];
  if (sort === "price_desc") orderBy = [{ priceMinor: "desc" }];
  if (sort === "newest") orderBy = [{ createdAt: "desc" }];

  const products = await prisma.product.findMany({
    where,
    orderBy,
    select: {
      ...PUBLIC_PRODUCT_SELECT,
      category: { select: { id: true, slug: true, nameAr: true, nameEn: true } },
      images: { orderBy: [{ isPrimary: "desc" }, { sortOrder: "asc" }] },
      variants: { orderBy: { sku: "asc" }, select: PUBLIC_VARIANT_SELECT },
      packTiers: { where: { isActive: true }, orderBy: { minQuantity: "asc" } },
    },
  });

  if (sort === "discount") {
    products.sort((a, b) => {
      const da = a.compareAtPriceMinor ? (a.compareAtPriceMinor - a.priceMinor) / a.compareAtPriceMinor : 0;
      const db = b.compareAtPriceMinor ? (b.compareAtPriceMinor - b.priceMinor) / b.compareAtPriceMinor : 0;
      return db - da;
    });
  }

  return NextResponse.json({ products });
}
