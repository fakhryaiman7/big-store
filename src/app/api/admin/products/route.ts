import { NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { requireAdminApi } from "@/lib/auth";
import { revalidateStorefront } from "@/lib/cms";
import { safeSlugify } from "@/lib/format";

const imageSchema = z.object({
  url: z.string().min(1),
  altAr: z.string().optional().default(""),
  altEn: z.string().optional().default(""),
  isPrimary: z.boolean().optional().default(false),
});

const variantSchema = z.object({
  sku: z.string().trim().min(1),
  size: z.string().trim().min(1),
  colorNameAr: z.string().trim().min(1),
  colorNameEn: z.string().trim().optional().default(""),
  colorHex: z.string().trim().optional().default("#18181B"),
  stock: z.number().int().min(0),
  priceMinor: z.number().int().min(100).optional().nullable(),
  costPriceMinor: z.number().int().min(0).optional().nullable(),
});

const packTierSchema = z.object({
  minQuantity: z.number().int().min(2),
  packPriceMinor: z.number().int().min(100),
  labelAr: z.string().trim().min(1),
  labelEn: z.string().trim().optional().default(""),
  isActive: z.boolean().optional().default(true),
});

const sizeGuideRowSchema = z.object({
  size: z.string().trim().min(1),
  weightAr: z.string().trim().min(1),
  weightEn: z.string().trim().optional().default(""),
});

const productCreateSchema = z.object({
  titleAr: z.string().trim().min(2),
  titleEn: z.string().trim().optional().default(""),
  slug: z.string().trim().optional(),
  categoryId: z.string().min(1),
  descriptionAr: z.string().optional().default(""),
  descriptionEn: z.string().optional().default(""),
  fabricCareAr: z.string().optional().nullable(),
  fabricCareEn: z.string().optional().nullable(),
  priceMinor: z.number().int().min(100),
  compareAtPriceMinor: z.number().int().min(0).optional().nullable(),
  costPriceMinor: z.number().int().min(0).optional().default(0),
  sizeGuideJson: z.array(sizeGuideRowSchema).optional().nullable(),
  isFeatured: z.boolean().optional().default(false),
  isOnOffer: z.boolean().optional().default(false),
  isActive: z.boolean().optional().default(true),
  images: z.array(imageSchema).optional().default([]),
  variants: z.array(variantSchema).optional().default([]),
  packTiers: z.array(packTierSchema).optional().default([]),
});

export async function GET(req: Request) {
  const { error } = await requireAdminApi();
  if (error) return error;

  const { searchParams } = new URL(req.url);
  const q = searchParams.get("q")?.trim();
  const categoryId = searchParams.get("categoryId") || undefined;

  const products = await prisma.product.findMany({
    where: {
      ...(categoryId ? { categoryId } : {}),
      ...(q
        ? {
            OR: [
              { titleAr: { contains: q, mode: "insensitive" } },
              { titleEn: { contains: q, mode: "insensitive" } },
              { slug: { contains: q, mode: "insensitive" } },
            ],
          }
        : {}),
    },
    include: {
      category: { select: { id: true, nameAr: true, nameEn: true } },
      images: { orderBy: [{ isPrimary: "desc" }, { sortOrder: "asc" }] },
      variants: { orderBy: { sku: "asc" } },
      packTiers: { orderBy: { minQuantity: "asc" } },
    },
    orderBy: [{ sortOrder: "asc" }, { createdAt: "desc" }],
  });

  return NextResponse.json({ products });
}

export async function POST(req: Request) {
  const { error } = await requireAdminApi();
  if (error) return error;

  let body: unknown;
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: "طلب غير صالح" }, { status: 400 });
  }
  const parsed = productCreateSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message || "بيانات المنتج غير مكتملة" },
      { status: 400 }
    );
  }
  const d = parsed.data;
  const baseSlug = safeSlugify(d.slug || d.titleEn || d.titleAr) || `product-${Date.now()}`;
  const existing = await prisma.product.findUnique({ where: { slug: baseSlug } });
  const slug = existing ? `${baseSlug}-${Date.now().toString().slice(-4)}` : baseSlug;

  // Validate no duplicate (size, colorNameAr) pair
  const seenPairs = new Set<string>();
  for (const v of d.variants) {
    const key = `${v.size.trim().toLowerCase()}::${v.colorNameAr.trim().toLowerCase()}`;
    if (seenPairs.has(key)) {
      return NextResponse.json(
        { error: `لا يمكن تكرار نفس اللون (${v.colorNameAr}) داخل نفس المقاس (${v.size})` },
        { status: 400 }
      );
    }
    seenPairs.add(key);
  }

  const hasPrimary = d.images.some((i) => i.isPrimary);

  try {
    const product = await prisma.product.create({
      data: {
        slug,
        titleAr: d.titleAr,
        titleEn: d.titleEn || d.titleAr,
        categoryId: d.categoryId,
        descriptionAr: d.descriptionAr,
        descriptionEn: d.descriptionEn || d.descriptionAr,
        fabricCareAr: d.fabricCareAr || null,
        fabricCareEn: d.fabricCareEn || null,
        priceMinor: d.priceMinor,
        compareAtPriceMinor: d.compareAtPriceMinor && d.compareAtPriceMinor > 0 ? d.compareAtPriceMinor : null,
        costPriceMinor: d.costPriceMinor,
        ...(d.sizeGuideJson && d.sizeGuideJson.length > 0 ? { sizeGuideJson: d.sizeGuideJson } : {}),
        isFeatured: d.isFeatured,
        isOnOffer: d.isOnOffer,
        isActive: d.isActive,
        images: {
          create: d.images.map((img, idx) => ({
            url: img.url,
            altAr: img.altAr || d.titleAr,
            altEn: img.altEn || d.titleEn || d.titleAr,
            isPrimary: hasPrimary ? img.isPrimary : idx === 0,
            sortOrder: idx,
          })),
        },
        variants: {
          create: d.variants.map((v) => ({
            sku: v.sku,
            size: v.size,
            colorNameAr: v.colorNameAr,
            colorNameEn: v.colorNameEn || v.colorNameAr,
            colorHex: v.colorHex || "#18181B",
            stock: v.stock,
            priceMinor: v.priceMinor ?? null,
            costPriceMinor: v.costPriceMinor ?? null,
          })),
        },
        packTiers: {
          create: d.packTiers.map((t) => ({
            minQuantity: t.minQuantity,
            packPriceMinor: t.packPriceMinor,
            labelAr: t.labelAr,
            labelEn: t.labelEn || t.labelAr,
            isActive: t.isActive,
          })),
        },
      },
      include: { images: true, variants: true, packTiers: true, category: true },
    });

    revalidateStorefront();
    return NextResponse.json({ product }, { status: 201 });
  } catch (e) {
    console.error("Create product error:", e);
    return NextResponse.json({ error: "تعذر حفظ المنتج (تأكد من عدم تكرار كود SKU)" }, { status: 400 });
  }
}
